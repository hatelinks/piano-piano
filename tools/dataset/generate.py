"""Синтетический набор для настройки и проверки распознавания.

Каждый фрагмент: WAV и JSON со списком событий {t, expected, played, kind, notes}.
Обучение и проверка используют РАЗНЫЕ инструменты.

  python3 tools/dataset/generate.py --out /home/claude/data/synth --sal /path/SalamanderGrandPiano
Нужны: fluidsynth, espeak-ng, пакеты звуков из Debian (см. SF ниже), numpy, scipy, mido, soundfile.
"""
import argparse, functools, glob, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np, mido, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt, resample_poly

SF = {
    'fluid': '/usr/share/sounds/sf2/FluidR3_GM.sf2',
    'muse': '/usr/share/sounds/sf3/MuseScore_General_Full.sf3',
    'opl3': '/usr/share/sounds/sf2/OPL-3_FM_128M.sf2',
    'gmbank': '/usr/share/sounds/sf2/sf_GMbank.sf2',
    'tim': '/usr/share/sounds/sf2/TimGM6mb.sf2',
}
SPLIT = {
    'train': [(s, p) for s in ('fluid', 'muse', 'opl3') for p in (0, 1, 2, 4, 5)],
    'dev': [('gmbank', p) for p in (0, 1, 2, 4)],
    'test': [('tim', p) for p in (0, 1, 2, 4, 5)] + [('salamander', 0)] * 3,
}
CLIPS = {'train': 20, 'dev': 10, 'test': 14}
PHRASES = ['Подожди, я сейчас подойду, поставь чайник', 'Какая это нота, до или ре? Давай ещё раз сначала',
           'Он сказал, что приедет завтра вечером', 'Раз, два, три, четыре, и раз, и два']


def make_events(rng, mode):
    """Последовательность: что ждали, что сыграли на самом деле."""
    events, t = [], 1.2
    slow = rng.random() < 0.4
    prev, beat = None, 0
    while t < 38:
        wide = rng.random() < 0.35
        lo, hi = (36, 84) if wide else (55, 79)
        chord = rng.random() < 0.35
        beat += 1
        held = []
        if mode == 'big':
            size = int(rng.integers(4, 6)); root = int(rng.integers(40, 66))
            shape = [[0, 4, 7, 12, 16], [0, 3, 7, 12, 15], [0, 4, 7, 10, 12], [0, 7, 12, 16, 19], [0, 5, 9, 12, 17]][int(rng.integers(5))]
            expected = sorted(root + s for s in shape[:size]); lo, hi = 40, 84
        elif mode == 'hands':
            lo, hi = 40, 84
            expected = [int(rng.integers(62, 82))]
            if rng.random() < 0.2: expected.append(expected[0] + int(rng.choice([3, 4, 5, 7])))
            if beat % 3 == 0:
                root = int(rng.integers(40, 54))
                left = [root + s for s in [[0], [0, 7], [0, 4, 7], [0, 3, 7], [0, 5, 9], [0, 12]][int(rng.integers(6))]]
                held = [m for m in left if m not in expected]; expected = sorted(expected + held)
        elif chord:
            size = int(rng.integers(2, 4))
            root = int(rng.integers(lo, hi - 11))
            shape = [[0, 4, 7], [0, 3, 7], [0, 5, 9], [0, 4, 9], [0, 7, 12], [0, 3, 8], [0, 5, 7], [0, 12, 4]][int(rng.integers(8))]
            expected = sorted(root + s for s in rng.choice(shape, size, replace=False).tolist())
        else:
            expected = [prev[0]] if prev and len(prev) == 1 and rng.random() < 0.2 else [int(rng.integers(lo, hi + 1))]
        played, kind = list(expected), 'correct'
        r = rng.random()
        if r < 0.3:
            i = int(rng.integers(len(played)))
            q = rng.random()
            if len(played) > 1 and q < 0.3:
                played.pop(i); kind = 'missing'
            elif q < 0.42:
                extra = played[i] + int(rng.choice([-2, -1, 1, 2, 5]))
                if extra not in played: played.append(extra); kind = 'extra'
            else:
                if q < 0.62: d, k = int(rng.choice([-12, 12])), 'octave'
                elif q < 0.88: d, k = int(rng.choice([-2, -1, 1, 2])), 'neighbour'
                else: d, k = int(rng.choice([-7, -5, -4, -3, 3, 4, 5, 7])), 'other'
                if played[i] + d not in played and 33 <= played[i] + d <= 88:
                    played[i] += d; kind = k
        vel = int(np.clip(rng.normal(74, 20), 28, 118))
        spread = 0.0 if rng.random() < 0.5 else rng.uniform(0.01, 0.06)
        ioi = rng.uniform(0.5, 1.1) if slow else rng.uniform(0.26, 0.7)
        dur = ioi * rng.uniform(0.5, 1.02)
        notes = []
        for m in played:
            hold = 2.6 if m in held else 1.0
            on = t + (rng.uniform(0, spread) if len(played) > 1 else 0)
            notes.append(dict(midi=int(m), on=round(on, 4), off=round(on + max(0.1, dur * hold), 4), vel=int(np.clip(vel + rng.integers(-8, 9), 24, 122))))
        events.append(dict(t=round(t, 4), expected=[int(e) for e in expected], played=[int(p) for p in played], kind=kind, notes=notes))
        prev = expected
        t += ioi
    return events


def calibration_events():
    out, t = [], 1.0
    for m in (48, 52, 55, 60, 64, 67, 72, 76):
        out.append(dict(t=t, expected=[m], played=[m], kind='correct', notes=[dict(midi=m, on=t, off=t + 0.7, vel=80)]))
        t += 1.0
    return out


def render_sf(bank, prog, events, pedal, rate, fx, tmp):
    mid = mido.MidiFile(ticks_per_beat=1000); tr = mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=1_000_000, time=0))  # 1 тик = 1 мс
    msgs = [(0.0, 0, mido.Message('program_change', program=prog))]
    for e in events:
        for n in e['notes']:
            msgs += [(n['on'], 2, mido.Message('note_on', note=n['midi'], velocity=n['vel'])), (n['off'], 1, mido.Message('note_off', note=n['midi']))]
    for a, b in pedal:
        msgs += [(a, 1, mido.Message('control_change', control=64, value=127)), (b, 1, mido.Message('control_change', control=64, value=0))]
    last = 0
    for t, _, m in sorted(msgs, key=lambda x: (x[0], x[1])):
        k = round(t * 1000); tr.append(m.copy(time=k - last)); last = k
    mid.save(f'{tmp}/a.mid')
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.5', '-r', str(rate), '-R', str(int(fx)), '-C', '0', '-F', f'{tmp}/a.wav', SF[bank], f'{tmp}/a.mid'],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    x, _ = sf.read(f'{tmp}/a.wav'); return x.mean(axis=1)


NOTE = {'C': 0, 'D#': 3, 'F#': 6, 'A': 9}
@functools.lru_cache(maxsize=80)
def sal_sample(root, layer, folder):
    name = [k for k, v in NOTE.items() if v == root % 12][0]
    hits = [f for f in glob.glob(f'{folder}/Samples/*') if re.fullmatch(rf'{re.escape(name)}{root // 12 - 1}v{layer}\.\w+', os.path.basename(f))]
    x, sr = sf.read(hits[0], frames=48000 * 7); x = x.mean(axis=1)
    on = np.argmax(np.abs(x) > 0.02 * np.abs(x).max()); return x[max(0, on - 24):], sr


def render_sal(events, pedal, rate, folder):
    out = np.zeros(int(42 * rate))
    for e in events:
        for n in e['notes']:
            root = 21 + 3 * round((n['midi'] - 21) / 3)
            s, sr = sal_sample(root, int(np.clip(round(n['vel'] / 8), 1, 16)), folder)
            ratio = 2 ** ((n['midi'] - root) / 12) * sr / rate
            idx = np.arange(0, len(s) - 2, ratio); y = np.interp(idx, np.arange(len(s)), s)
            off = n['off']
            for a, b in pedal:
                if a <= off <= b: off = b
            k = int((off - n['on']) * rate); env = np.ones(len(y))
            if k < len(y): env[k:] = np.exp(-np.arange(len(y) - k) / (0.07 * rate))
            y = y * env; i = int(n['on'] * rate); y = y[:len(out) - i]; out[i:i + len(y)] += y
    return out


def microphone(rng, x, rate, kind, tmp):
    """Комната, динамик синтезатора, микрофон телефона, шум."""
    rt = rng.uniform(0.15, 0.55); n = int(rt * rate)
    ir = rng.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n); ir[:int(0.004 * rate)] = 0
    ir *= rng.uniform(0.1, 0.6) / np.sqrt((ir ** 2).sum()); ir[0] = 1
    x = fftconvolve(x, ir)[:len(x)]
    x = sosfilt(butter(2, rng.uniform(60, 190), 'high', fs=rate, output='sos'), x)
    if rng.random() < 0.6: x = sosfilt(butter(1, rng.uniform(3500, 9000), 'low', fs=rate, output='sos'), x)
    x = x / (np.sqrt(np.mean(x[np.abs(x) > 1e-4] ** 2)) + 1e-9)
    snr = {'quiet': rng.uniform(38, 55), 'noise': rng.uniform(18, 30), 'speech': 45}[kind]
    noise = np.cumsum(rng.standard_normal(len(x))); noise = sosfilt(butter(1, 60, 'high', fs=rate, output='sos'), noise)
    noise = noise / noise.std() * 0.7 + rng.standard_normal(len(x)) * 0.4
    x = x + noise * 10 ** (-snr / 20)
    if kind == 'speech':
        sp = np.zeros(len(x)); p = int(0.5 * rate)
        while p < len(x) - rate:
            subprocess.run(['espeak-ng', '-v', 'ru', '-p', str(int(rng.integers(20, 80))), '-w', f'{tmp}/s.wav', PHRASES[int(rng.integers(len(PHRASES)))]], check=True, stderr=subprocess.DEVNULL)
            s, r = sf.read(f'{tmp}/s.wav'); s = resample_poly(s, rate, r)[:len(x) - p]
            sp[p:p + len(s)] += s; p += len(s) + int(rng.uniform(0.5, 3) * rate)
        x = x + sp / (sp[np.abs(sp) > 1e-3].std() + 1e-9) * 10 ** (-rng.uniform(12, 22) / 20)
    return x * 10 ** (rng.uniform(-38, -20) / 20)


def build(job):
    split, i, (bank, prog), clip, out, sal = job
    rng = np.random.default_rng([{'train': 1, 'dev': 2, 'test': 3}[split], i, clip + 1])
    rate = 48000 if rng.random() < 0.7 else 44100
    calib = clip == -1
    kind = 'quiet' if calib else ['quiet', 'quiet', 'noise', 'quiet', 'speech'][clip % 5] if split != 'test' else ['quiet', 'quiet', 'quiet', 'quiet', 'quiet', 'noise', 'speech', 'quiet'][clip % 8]
    # Последние фрагменты каждого инструмента: большие аккорды и две руки, считаются отдельно.
    extra = clip - (CLIPS[split] - 6 if split != 'dev' else CLIPS[split] - 4)
    mode = 'basic' if extra < 0 else ('big', 'hands')[extra % 2]
    events = calibration_events() if calib else make_events(rng, mode)
    pedal = []
    if not calib and clip % 3 == 1:
        t = 1.0
        while t < 38: d = rng.uniform(1.0, 2.6); pedal.append((t, t + d)); t += d + 0.12
    with tempfile.TemporaryDirectory() as tmp:
        x = render_sal(events, pedal, rate, sal) if bank == 'salamander' else render_sf(bank, prog, events, pedal, rate, rng.random() < 0.5, tmp)
        cents = 0.0
        if not calib or True:
            cents = float(np.random.default_rng([9, i]).uniform(-18, 18))  # строй один на инструмент
            r = 2 ** (cents / 1200); x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
            for e in events:
                e['t'] /= r
                for n in e['notes']: n['on'] /= r; n['off'] /= r
        x = microphone(rng, x, rate, kind, tmp)
    name = f'{split}-{i:02d}-{bank}{prog}-' + ('calib' if calib else f'{clip:02d}')
    sf.write(f'{out}/{name}.wav', np.clip(x, -1, 1), rate, subtype='PCM_16')
    json.dump(dict(name=name, split=split, instrument=f'{i:02d}-{bank}{prog}', condition=kind, mode='calib' if calib else mode, pedal=bool(pedal), a4=440 * 2 ** (cents / 1200), calibration=calib, events=events), open(f'{out}/{name}.json', 'w'))
    return name


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('--out', required=True); a.add_argument('--sal', required=True); a = a.parse_args()
    os.makedirs(a.out, exist_ok=True)
    jobs = [(s, i, inst, c, a.out, a.sal) for s, L in SPLIT.items() for i, inst in enumerate(L) for c in range(-1, CLIPS[s])]
    with ProcessPoolExecutor(4) as ex: print(len(list(ex.map(build, jobs))), 'фрагментов')

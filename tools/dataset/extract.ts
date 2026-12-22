/** Признаки для обучения сети теми же функциями, что работают в приложении. npx tsx tools/dataset/extract.ts <набор> <куда> [часть] [частей] */
import { createWriteStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SampleRing } from '../../src/core/dsp/ring';
import { FEATURE_COUNT, LogSpectra } from '../../src/core/recognition/features';
import { HIGH_MIDI, LOW_MIDI } from '../../src/core/recognition/nmf';
import { OnsetDetector } from '../../src/core/recognition/onset';
import { CHECKPOINTS, SpectrumAnalyser } from '../../src/core/recognition/spectra';
import { listClips, readWav } from './clips';

const [dir, out, part = '0', parts = '1'] = process.argv.slice(2) as string[] as [string, string, string?, string?];
mkdirSync(out, { recursive: true });
let seed = 7 + Number(part);
const random = (): number => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

for (const split of ['train', 'dev']) {
  const files = CHECKPOINTS.map((_, i) => ({ x: createWriteStream(join(out, `${split}-${i}.${part}.f32`)), y: createWriteStream(join(out, `${split}-${i}.${part}.u8`)) }));
  let hits = 0, truth = 0, onsets = 0, idle = 0, lag = 0;
  for (const clip of listClips(dir, (c) => c.split === split && !c.calibration).filter((_, i) => i % Number(parts) === Number(part))) {
    const { samples, sampleRate } = readWav(join(dir, `${clip.name}.wav`));
    const ring = new SampleRing(samples.length);
    ring.push(samples);
    const spectra = new SpectrumAnalyser(sampleRate);
    const found = new OnsetDetector(sampleRate).push(samples);
    const notes = clip.events.flatMap((e) => e.notes);
    for (const e of clip.events) {
      truth++;
      const first = Math.min(...e.notes.map((n) => n.on));
      const hit = found.find((o) => Math.abs(o.sample / sampleRate - first) < 0.05);
      if (hit) { hits++; lag += hit.sample / sampleRate - first; }
    }
    for (const o of found) {
      onsets++;
      const t = o.sample / sampleRate;
      const struck = notes.filter((n) => n.on > t - 0.03 && n.on < t + 0.035).map((n) => n.midi);
      if (!struck.length) idle++;
      const sounding = notes.filter((n) => n.on <= t - 0.03 && n.off > t - 0.3).map((n) => n.midi);
      const near = new Set<number>(struck);
      for (const s of [...struck, ...sounding]) for (const d of [0, -1, 1, -2, 2, -12, 12, -7, 7, 5, -5, 19, -19, 24, -24, 4, 3]) if (random() < (Math.abs(d) === 12 || d === 0 || Math.abs(d) === 1 ? 1 : 0.4)) near.add(s + d);
      for (let i = 0; i < 6; i++) near.add(LOW_MIDI + Math.floor(random() * (HIGH_MIDI - LOW_MIDI + 1)));
      const a4 = clip.a4 * 2 ** (((random() - 0.5) * 12) / 1200);
      CHECKPOINTS.forEach((d, c) => {
        const vague = new Set(notes.filter((n) => (n.on >= t + 0.035 && n.on < t + d) || (n.on > t - 0.1 && n.on <= t - 0.03)).map((n) => n.midi));
        const log = new LogSpectra(spectra.analyse(ring, o.sample, c), a4);
        const list = [...near].filter((m) => m >= LOW_MIDI && m <= HIGH_MIDI && !vague.has(m));
        const x = new Float32Array(FEATURE_COUNT * list.length);
        list.forEach((m, i) => log.features(m, x, i * FEATURE_COUNT));
        files[c]!.x.write(Buffer.from(x.buffer));
        files[c]!.y.write(Buffer.from(list.map((m) => (struck.includes(m) ? 1 : 0))));
      });
    }
    await new Promise((r) => setImmediate(r));
  }
  for (const f of files) { f.x.end(); f.y.end(); }
  console.log(`${split}: событий ${truth}, найдено атак ${((100 * hits) / truth).toFixed(1)}%, сдвиг ${((1000 * lag) / hits).toFixed(1)} мс, всего атак ${onsets}, без новой ноты ${idle}`);
}

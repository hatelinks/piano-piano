import { describe, expect, it } from 'vitest';
import { SongClock } from '../src/core/game/clock';
import { summarize } from '../src/core/game/result';
import { TempoSession, type TempoOptions } from '../src/core/game/tempoSession';
import type { Feedback } from '../src/core/game/types';
import { explain } from '../src/core/grading/stepJudge';
import type { NoteEvent } from '../src/core/input/types';
import { odeToJoy } from '../src/core/score/odeToJoy';
import type { Hand, ScoreNote, Song } from '../src/core/score/types';

let id = 0;
const on = (midi: number, confidence = 1): NoteEvent => ({ id: ++id, midi, on: 0, off: null, velocity: 0.6, confidence, source: 'midi' });
const off = (e: NoteEvent): NoteEvent => ({ ...e, off: 1 });

/** Запись «нота:длина», четверть по умолчанию. Темп 120: четверть 0,5 с, такт 2 с. */
const hand = (h: Hand, text: string): ScoreNote[] => {
  let beat = 0;
  return text.split(/\s+/).filter(Boolean).flatMap((token, i) => {
    const [midi = '', beats = '1'] = token.split(':');
    const start = beat;
    beat += Number(beats);
    return midi === '-' ? [] : midi.split('+').map((m): ScoreNote => ({ id: `${h}-${i}-${m}`, hand: h, finger: 1, midi: Number(m), beat: start, beats: Number(beats) }));
  });
};
const songOf = (right: string, left = ''): Song => {
  const notes = [...hand('right', right), ...hand('left', left)].sort((a, b) => a.beat - b.beat || a.midi - b.midi);
  const beats = Math.max(...notes.map((n) => n.beat + n.beats));
  return { id: 't', title: '', author: '', source: '', bpm: 120, beatsPerBar: 4, bars: Math.ceil(beats / 4), notes, backing: [] };
};
const game = (song: Song, options: Partial<TempoOptions> = {}, speed = 100) => {
  const clock = new SongClock(song.bpm);
  clock.setSpeed(speed, 0);
  clock.start(0, 0);
  const session = new TempoSession(song, clock, { hands: 'both', strictness: 'normal', range: null, ...options });
  return { clock, session, press: (midi: number, time: number) => session.play(on(midi), time) };
};
const timing = (f: Feedback | null) => (f?.type === 'hit' ? f.timing : f?.type ?? null);

describe('«В темпе»: ритм', () => {
  it('вовремя, рано и поздно: всё это верные ноты', () => {
    const { session, press } = game(songOf('60 62 64 65'));
    expect(timing(press(60, 0.1))).toBe('onTime');
    expect(timing(press(62, 0.5 - 0.15))).toBe('onTime');
    expect(timing(press(64, 1 - 0.3))).toBe('early');
    expect(timing(press(65, 1.5 + 0.3))).toBe('late');
    expect(session.states.map((s) => [s.status, s.offsetMs])).toEqual([['hit', 100], ['hit', -150], ['hit', -300], ['hit', 300]]);
    expect(session.finished).toBe(true);
  });
  it('строгость меняет окно «вовремя»', () => {
    const at = (strictness: TempoOptions['strictness']) => timing(game(songOf('60'), { strictness }).press(60, 0.12));
    expect([at('soft'), at('normal'), at('strict')]).toEqual(['onTime', 'onTime', 'late']);
  });
  it('несыгранная нота становится пропуском, когда её время ушло', () => {
    const { session } = game(songOf('60 62'));
    expect(session.advance(0.4)).toEqual([]);
    const [missed] = session.advance(0.41);
    expect(missed).toMatchObject({ type: 'missed', notes: [{ note: { midi: 60 }, status: 'missed' }] });
    expect(session.target.map((s) => s.note.midi)).toEqual([62]);
  });
  it('аккорд: ноты оцениваются по одной, пропуск приходит одной группой', () => {
    const { session, press } = game(songOf('60+64+67 62+65'));
    expect(session.target).toHaveLength(3);
    press(64, 0);
    expect(session.advance(2)).toMatchObject([{ notes: [{ note: { midi: 60 } }, { note: { midi: 67 } }] }, { notes: [{}, {}] }]);
    expect(session.finished).toBe(true);
  });
  it('одинаковые ноты подряд не забирают нажатия друг друга', () => {
    const { session, press } = game(songOf('64 64 64'));
    press(64, 0.02);
    // Повторное нажатие рядом с уже сыгранной нотой: не ошибка и не следующая нота.
    expect(press(64, 0.2)).toBeNull();
    expect(timing(press(64, 0.52))).toBe('onTime');
    expect(session.states.map((s) => s.status)).toEqual(['hit', 'hit', 'pending']);
  });
  it('первая из одинаковых пропущена: нажатие достаётся той, что ближе', () => {
    const { session, press } = game(songOf('64 64'));
    expect(timing(press(64, 0.45))).toBe('onTime');
    expect(session.states.map((s) => s.status)).toEqual(['pending', 'hit']);
  });
  it('ровная спешка больше чем на полдоли не теряет одинаковые ноты', () => {
    const { session, press } = game(songOf('64 64 64'));
    session.states.forEach((_, i) => expect(timing(press(64, i * 0.5 - 0.3))).toBe('early'));
  });
  it('ровное опоздание на всех нотах не превращается в ошибки', () => {
    const { session, press } = game(songOf('64 64 64 64 62 62 62 62'));
    session.states.forEach((s, i) => expect(timing(press(s.note.midi, i * 0.5 + 0.2))).toBe('late'));
    expect(summarize(session.states, 'tempo', songOf('64')).percent).toBe(100);
  });
});

describe('«В темпе»: не та нота', () => {
  it('«Нужна Фа (F), ты нажал Соль (G)», а верная нота после этого засчитана', () => {
    const { session, press } = game(songOf('65 60'));
    const wrong = press(67, 0);
    expect(wrong).toMatchObject({ type: 'wrong', mistake: { played: 67, needed: 65, kind: 'neighbour' }, note: { note: { midi: 65 } } });
    expect(wrong?.type === 'wrong' && explain(wrong.mistake)).toBe('Нужна Фа (F), ты нажал Соль (G)');
    expect(timing(press(65, 0.1))).toBe('onTime');
    expect(session.states[0]).toMatchObject({ status: 'hit', mistakes: [{ played: 67 }] });
  });
  it('в аккорде подсказка называет самую похожую ноту', () => {
    const { press } = game(songOf('60+64+67'));
    expect(press(72, 0)).toMatchObject({ mistake: { needed: 60, kind: 'octave' } });
    expect(press(66, 0)).toMatchObject({ mistake: { needed: 67, kind: 'neighbour' } });
  });
  it('лишняя нота в паузе записывается в ближайшую по времени ноту', () => {
    const { session, press } = game(songOf('60 -:2 62'));
    press(60, 0);
    expect(press(61, 0.6)).toMatchObject({ type: 'wrong', note: { note: { midi: 60 } } });
    expect(session.states[0]!.mistakes).toHaveLength(1);
  });
  it('верная клавиша слишком рано: не «не та нота», ждём дальше', () => {
    const { session, press } = game(songOf('-:2 60'));
    expect(press(60, 0.2)).toBeNull();
    expect(session.states[0]).toMatchObject({ status: 'pending', mistakes: [] });
  });
  it('неуверенно расслышанная чужая нота ошибкой не считается', () => {
    const { session } = game(songOf('60'));
    expect(session.play(on(61, 0.3), 0)).toBeNull();
    expect(session.play(on(60, 0.3), 0)?.type).toBe('hit');
  });
});

describe('«В темпе»: рука, такты, скорость', () => {
  const song = songOf('60 62 64 65 67 65 64 62', '48:4 43:4');
  it('оценивается только выбранная рука, партия другой руки не ошибка', () => {
    const { session, press } = game(song, { hands: 'right' });
    expect(session.states).toHaveLength(8);
    expect(press(48, 0.05)).toBeNull();
    // Той же клавиши у другой руки в этот миг нет: это уже ошибка.
    expect(press(43, 0.5)?.type).toBe('wrong');
  });
  it('обе руки: ноты обеих рук в одном проходе', () => {
    expect(game(song).session.states).toHaveLength(10);
    expect(game(song, { hands: 'left' }).session.states.map((s) => s.note.midi)).toEqual([48, 43]);
  });
  it('цикл тактов: в проход входят только выбранные такты', () => {
    const { session } = game(song, { hands: 'right', range: { from: 2, to: 2 } });
    expect(session.states.map((s) => s.note.midi)).toEqual([67, 65, 64, 62]);
  });
  it('на скорости 50% ноты вдвое реже, а допуск в миллисекундах тот же', () => {
    const { session, press } = game(songOf('60 62'), {}, 50);
    expect(timing(press(60, 0.14))).toBe('onTime');
    expect(timing(press(62, 1 + 0.16))).toBe('late');
    expect(session.states[1]!.offsetMs).toBe(160);
  });
  it('на паузе ничего не оценивается, после неё время нот сдвигается', () => {
    const { clock, session, press } = game(songOf('60 62'));
    press(60, 0);
    clock.pause(0.25);
    expect(press(62, 5)).toBeNull();
    expect(session.advance(60)).toEqual([]);
    clock.start(clock.beatAt(60), 60);
    expect(timing(press(62, 60.25))).toBe('onTime');
  });
  it('отсчёт такта: нажатие перед стартом относится к первой ноте', () => {
    const song1 = songOf('60');
    const clock = new SongClock(song1.bpm);
    clock.start(0, 2);
    const session = new TempoSession(song1, clock, { hands: 'both', strictness: 'normal', range: null });
    expect(session.advance(1)).toEqual([]);
    expect(timing(session.play(on(60), 1.9))).toBe('onTime');
  });
});

describe('«В темпе»: удержание', () => {
  // Половинная на 120: 1 с. При обычной строгости держать 0,7 с, отпустить можно на 0,08 с раньше.
  const hold = (pressAt: number, releaseAt: number, notes = '60:2') => {
    const { session } = game(songOf(notes));
    const e = on(60);
    session.play(e, pressAt);
    expect(session.play(off(e), releaseAt)).toBeNull();
    return session.states[0]!.held;
  };
  it('длинная нота додержана или отпущена рано', () => {
    expect(hold(0, 0.65)).toBe(true);
    expect(hold(0, 0.4)).toBe(false);
  });
  it('нажал раньше и держал нужное время: додержано', () => {
    expect(hold(-0.2, 0.45)).toBe(true);
  });
  it('короткие ноты на удержание не проверяются', () => {
    expect(hold(0, 0.05, '60')).toBeNull();
  });
  it('клавишу держат дольше нужного: засчитано без отпускания, проход заканчивается', () => {
    const { session, press } = game(songOf('60:2'));
    press(60, 0);
    expect(session.finished).toBe(false);
    session.advance(0.7);
    expect([session.states[0]!.held, session.finished]).toEqual([true, true]);
  });
});

describe('итог', () => {
  it('28 из 30 чисто: 93% и две звезды; удержание и ритм на процент не влияют', () => {
    const song = songOf(Array.from({ length: 30 }, (_, i) => (i === 29 ? '60:2' : '60')).join(' '));
    const { session } = game(song);
    session.states.forEach((_, i) => {
      const t = i * 0.5;
      if (i === 5) session.play(on(61), t);
      if (i === 9) return void session.advance(t + 0.41);
      const e = on(60);
      session.play(e, t + (i === 2 ? 0.2 : i === 3 ? -0.2 : 0));
      if (i === 29) session.play(off(e), t + 0.1);
    });
    expect(summarize(session.states, 'tempo', song)).toEqual({
      mode: 'tempo', total: 30, clean: 28, percent: 93, stars: 2,
      rhythm: { early: 1, onTime: 27, late: 1 },
      held: { ok: 0, total: 1 },
      hardBars: [
        { bar: 2, missed: [], mistakes: [{ played: 61, needed: 60, kind: 'neighbour' }] },
        { bar: 3, missed: [session.states[9]!.note], mistakes: [] },
      ],
    });
  });
  it('звёзды: от 95% три, от 80% две, иначе одна', () => {
    const stars = (clean: number) => {
      const song = songOf(Array.from({ length: 20 }, () => '60').join(' '));
      const { session } = game(song);
      session.states.forEach((_, i) => (i < clean ? session.play(on(60), i * 0.5) : null));
      session.advance(99);
      return summarize(session.states, 'tempo', song).stars;
    };
    expect([stars(20), stars(19), stars(18), stars(16), stars(15), stars(0)]).toEqual([3, 3, 2, 2, 1, 1]);
  });
  it('трудные такты: от худшего, при равенстве по порядку', () => {
    const song = songOf('60 60 60 60 62 62 62 62 64 64 64 64');
    const { session } = game(song);
    session.play(on(61), 0);
    session.play(on(66), 4.1);
    session.advance(99);
    const result = summarize(session.states, 'tempo', song);
    expect(result.hardBars.map((b) => [b.bar, b.missed.length, b.mistakes.length])).toEqual([[1, 4, 1], [3, 4, 1], [2, 4, 0]]);
    expect(result.percent).toBe(0);
  });
  it('«Жду тебя»: ритма в итоге нет', () => {
    expect(summarize([], 'wait', odeToJoy)).toMatchObject({ rhythm: null, held: null, total: 0, stars: 1 });
  });
  it('«Ода к радости» правой рукой, сыгранная ровно: 100% и три звезды', () => {
    const { session } = game(odeToJoy, { hands: 'right' }, 80);
    const beat = 60 / odeToJoy.bpm / 0.8;
    for (const s of session.states) {
      const e = on(s.note.midi);
      const t = s.note.beat * beat;
      expect(session.advance(t)).toEqual([]);
      session.play(e, t + 0.03);
      session.play(off(e), t + s.note.beats * beat * 0.9);
    }
    session.advance(999);
    expect(session.finished).toBe(true);
    expect(summarize(session.states, 'tempo', odeToJoy)).toMatchObject({ percent: 100, stars: 3, held: { ok: 4, total: 4 }, hardBars: [] });
  });
});

describe('«В темпе»: быстрее и медленнее обычного', () => {
  const variants = [50, 80, 100, 125, 150].flatMap((speed) => (['soft', 'normal', 'strict'] as const).flatMap((strictness) => (['right', 'left', 'both'] as const).map((hands) => ({ speed, strictness, hands }))));

  it.each(variants)('верная игра без ошибок: $speed%, $strictness, $hands', ({ speed, strictness, hands }) => {
    // Ровно, чуть раньше и чуть позже, в пределах «вовремя».
    for (const shift of [0, -0.08, 0.08]) {
      const { session } = game(odeToJoy, { hands, strictness }, speed);
      const beat = 60 / (odeToJoy.bpm * speed / 100);
      const presses = session.states.flatMap(({ note }) => {
        const e = on(note.midi);
        const t = note.beat * beat + shift;
        return [{ e, t }, { e: off(e), t: t + note.beats * beat * 0.95 }];
      }).sort((a, b) => a.t - b.t);
      for (const { e, t } of presses) {
        expect(session.advance(t)).toEqual([]);
        expect(session.play(e, t)?.type).not.toBe('wrong');
      }
      session.advance(999);
      const result = summarize(session.states, 'tempo', odeToJoy);
      expect(result).toMatchObject({ percent: 100, hardBars: [], rhythm: { early: 0, late: 0 } });
      expect(result.held!.ok).toBe(result.held!.total);
    }
  });

  it('на 150% пропуск одной ноты не портит соседние', () => {
    const { session } = game(odeToJoy, { hands: 'right' }, 150);
    session.states.forEach(({ note }, i) => {
      session.advance(note.beat * 0.4);
      if (i % 5 !== 1) session.play(on(note.midi), note.beat * 0.4);
    });
    session.advance(999);
    expect(session.states.map((s) => s.status === 'missed')).toEqual(session.states.map((_, i) => i % 5 === 1));
    expect(session.states.every((s) => s.mistakes.length === 0)).toBe(true);
  });
});

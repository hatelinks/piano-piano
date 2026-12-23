import { beforeEach, describe, expect, test } from 'vitest';
import { SongClock } from '../src/core/game/clock';
import type { Song } from '../src/core/score/types';
import { Playback, type Player } from '../src/core/sound/playback';

/** Две доли в секунду: доля 0,5 с. */
const song: Song = {
  id: 't', title: '', author: '', source: '', bpm: 120, beatsPerBar: 4, bars: 4,
  notes: [
    { id: 'r0', hand: 'right', midi: 60, finger: 1, beat: 0, beats: 1 },
    { id: 'l0', hand: 'left', midi: 48, finger: 5, beat: 0, beats: 4 },
    { id: 'r1', hand: 'right', midi: 62, finger: 2, beat: 1, beats: 1 },
    { id: 'r2', hand: 'right', midi: 64, finger: 3, beat: 2, beats: 2 },
    { id: 'r4', hand: 'right', midi: 65, finger: 4, beat: 4, beats: 4 },
  ],
  backing: [0, 1, 2, 3, 4].map((beat) => ({ midi: 36 + beat, beat, beats: 1, velocity: 0.3 })),
};

/** Записывает, что в итоге прозвучало бы: снятое до начала не звучит. */
class Tape implements Player {
  now = 0;
  notes = new Map<number, { midi: number; at: number; end: number | null }>();
  clicks: { at: number; accent: boolean; countIn: boolean }[] = [];
  start(id: number, midi: number, _velocity: number, at: number): void {
    this.notes.set(id, { midi, at: Math.max(at, this.now), end: null });
  }
  stop(id: number, at = this.now): void {
    const n = this.notes.get(id)!;
    if (n.at > this.now && at <= this.now) this.notes.delete(id);
    else n.end = at;
  }
  click(at: number, accent: boolean, countIn: boolean): void {
    this.clicks.push({ at, accent, countIn });
  }
  cancelClicks(): void {
    this.clicks = this.clicks.filter((c) => c.at <= this.now);
  }
  get heard(): [number, number][] {
    return [...this.notes.values()].filter((n) => n.at <= this.now).map((n): [number, number] => [n.midi, n.at]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  }
}

let tape: Tape;
let clock: SongClock;
let playback: Playback;
/** Проигрывает время шагами, как таймер в браузере. */
function run(to: number, step = 0.025): void {
  for (let t = tape.now; t < to + 1e-9; t += step) {
    tape.now = t;
    playback.tick(t);
  }
  tape.now = to;
}
beforeEach(() => {
  tape = new Tape();
  clock = new SongClock(song.bpm);
  playback = new Playback(song, clock, tape);
});

describe('какие партии играют', () => {
  test('сопровождение и другая рука звучат вовремя, партия ученика молчит', () => {
    playback.set({ parts: ['left', 'backing'] });
    clock.start(0, 0);
    run(2.1);
    expect(tape.heard).toEqual([[36, 0], [48, 0], [37, 0.5], [38, 1], [39, 1.5], [40, 2]]);
  });

  test('прослушивание одной партии', () => {
    playback.set({ parts: ['right'] });
    clock.start(0, 0);
    run(2.1);
    expect(tape.heard).toEqual([[60, 0], [62, 0.5], [64, 1], [65, 2]]);
  });

  test('нота отпускается в свой срок', () => {
    playback.set({ parts: ['right'] });
    clock.start(0, 0);
    run(2);
    expect([...tape.notes.values()].slice(0, 3).map((n) => n.end)).toEqual([0.5, 1, 2]);
  });

  test('смена партий на ходу глушит лишнюю и не повторяет сыгранное', () => {
    playback.set({ parts: ['left', 'backing'] });
    clock.start(0, 0);
    run(0.7);
    playback.set({ parts: ['backing'] });
    run(2.1);
    expect(tape.heard.map((n) => n[0])).toEqual([36, 48, 37, 38, 39, 40]);
    expect([...tape.notes.values()].find((n) => n.midi === 48)!.end).toBeCloseTo(0.7, 1);
  });
});

describe('скачки часов', () => {
  beforeEach(() => playback.set({ parts: ['backing'] }));

  test('пауза снимает запланированное и глушит звучащее, потом песня идёт дальше без повтора', () => {
    clock.start(0, 0);
    run(0.6);
    clock.pause(0.6);
    run(5);
    expect(tape.heard).toEqual([[36, 0], [37, 0.5]]);
    expect([...tape.notes.values()].every((n) => n.end !== null && n.end < 0.7)).toBe(true);
    clock.start(1.2, 5);
    run(5.5);
    expect(tape.heard.slice(2)).toEqual([[38, 5.4]]);
  });

  test('новая скорость сдвигает будущие ноты, каждая звучит один раз', () => {
    clock.start(0, 0);
    run(0.75);
    clock.setSpeed(50, 0.75);
    run(4);
    expect(tape.heard.map((n) => n[0])).toEqual([36, 37, 38, 39, 40]);
    expect(tape.heard[2]![1]).toBeCloseTo(1.25);
  });

  test('«Жду тебя»: перед нотой ученика песня ждёт, последний звук тянется, а не обрывается', () => {
    clock.start(0, 0, 1);
    run(5);
    expect(tape.heard).toEqual([[36, 0]]);
    expect(tape.notes.values().next().value!.end).toBeNull();
    clock.start(1, 5.01, 2);
    run(9);
    expect(tape.heard).toEqual([[36, 0], [37, 5.01]]);
    expect(tape.notes.values().next().value!.end).not.toBeNull();
  });

  test('нажатие ученика узнаём с опозданием: сопровождение звучит сразу, а не пропадает', () => {
    clock.start(0, 0, 1);
    run(5);
    clock.start(1, 4.8, 2);
    run(5.1);
    expect(tape.heard).toEqual([[36, 0], [37, 5]]);
  });

  test('новый круг, начатый с опозданием, не теряет первую ноту', () => {
    playback.set({ parts: ['backing'], range: { start: 1, end: 3 } });
    clock.start(1, 0);
    run(1);
    clock.start(1, 0.95);
    run(1.2);
    expect(tape.heard.at(-1)).toEqual([37, 1]);
  });

  test('повтор фрагмента играет его заново и не выходит за границы', () => {
    playback.set({ parts: ['backing'], range: { start: 1, end: 3 } });
    clock.start(1, 0);
    run(0.9);
    clock.start(1, 1);
    run(3);
    expect(tape.heard).toEqual([[37, 0], [38, 0.5], [37, 1], [38, 1.5]]);
  });

  test('редкий таймер неактивной вкладки не рвёт песню', () => {
    clock.start(0, 0);
    run(2.1, 1);
    expect(tape.heard).toEqual([[36, 0], [37, 0.5], [38, 1], [39, 1.5], [40, 2]]);
  });
});

describe('метроном и отсчёт', () => {
  test('отсчёт такта перед стартом, ноты начинаются после него', () => {
    playback.set({ parts: ['backing'] });
    clock.start(0, 2);
    run(2.1);
    expect(tape.clicks).toEqual([0, 0.5, 1, 1.5].map((at, i) => ({ at, accent: i === 0, countIn: true })));
    expect(tape.heard).toEqual([[36, 2]]);
  });

  test('небольшой запас перед стартом не добавляет лишний щелчок', () => {
    playback.set({ parts: [] });
    clock.start(0, 2.1);
    run(2.1);
    expect(tape.clicks.map((c) => +c.at.toFixed(3))).toEqual([0.1, 0.6, 1.1, 1.6]);
    clock.start(0, 2.2);
    run(2.2);
    expect(tape.clicks).toHaveLength(4);
  });

  test('отсчёт перед продолжением не играет уже пройденные ноты', () => {
    playback.set({ parts: ['backing'] });
    clock.start(2, 2);
    run(2.1);
    expect(tape.heard).toEqual([[38, 2]]);
    expect(tape.clicks).toHaveLength(4);
  });

  test('повторный отсчёт снова звучит целиком', () => {
    playback.set({ parts: ['backing'] });
    clock.start(0, 2);
    run(1);
    clock.start(0, 3);
    run(3);
    expect(tape.clicks.filter((c) => c.at >= 1.001).map((c) => c.at)).toEqual([1.5, 2, 2.5]);
  });

  test('метроном щёлкает каждую долю, первая в такте сильнее, фрагмент не перешагивает', () => {
    playback.set({ parts: [], metronome: true, range: { start: 0, end: 6 } });
    clock.start(0, 0);
    run(5);
    expect(tape.clicks.map((c) => c.at)).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
    expect(tape.clicks.map((c) => c.accent)).toEqual([true, false, false, false, true, false]);
    expect(tape.clicks.some((c) => c.countIn)).toBe(false);
  });

  test('после паузы щелчки не звучат', () => {
    playback.set({ parts: [], metronome: true });
    clock.start(0, 0);
    run(0.6);
    clock.pause(0.6);
    run(3);
    expect(tape.clicks.map((c) => c.at)).toEqual([0, 0.5]);
  });
});

describe.each([50, 125, 150])('темп %i%% от обычного', (speed) => {
  const beat = 0.5 / (speed / 100);
  test('отсчёт, метроном и сопровождение идут ровно и вместе', () => {
    playback.set({ parts: ['backing'], metronome: true });
    clock.setSpeed(speed, 0);
    clock.start(0, 4 * beat);
    run(9 * beat, 0.02);
    const counted = tape.clicks.filter((c) => c.countIn && c.at <= tape.now);
    const ticks = tape.clicks.filter((c) => !c.countIn && c.at <= tape.now);
    expect(counted.map((c) => c.accent)).toEqual([true, false, false, false]);
    counted.forEach((c, i) => expect(c.at).toBeCloseTo(i * beat, 6));
    ticks.slice(0, 5).forEach((c, i) => expect(c.at).toBeCloseTo((4 + i) * beat, 6));
    expect(tape.heard.map((n) => n[0])).toEqual([36, 37, 38, 39, 40]);
    tape.heard.forEach(([, at], i) => expect(at).toBeCloseTo((4 + i) * beat, 6));
  });
});

test('ускорение на ходу: каждая нота звучит один раз и в новом темпе', () => {
  playback.set({ parts: ['backing'] });
  clock.start(0, 0);
  run(0.75);
  clock.setSpeed(150, 0.75);
  run(3);
  expect(tape.heard.map((n) => n[0])).toEqual([36, 37, 38, 39, 40]);
  // От доли 1,5 до доли 2 полдоли по 1/3 с.
  expect(tape.heard[2]![1]).toBeCloseTo(0.75 + 0.5 / 3);
});

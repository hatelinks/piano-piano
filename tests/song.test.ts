import { describe, expect, it } from 'vitest';
import { SongClock } from '../src/core/game/clock';
import { odeToJoy as song } from '../src/core/score/odeToJoy';
import { barOf, rangeBeats } from '../src/core/score/types';

describe('«Ода к радости»', () => {
  const total = song.bars * song.beatsPerBar;
  it.each(['right', 'left'] as const)('партия %s заполняет такты без дыр и не пересекает тактовую черту', (hand) => {
    let beat = 0;
    for (const n of song.notes.filter((x) => x.hand === hand)) {
      expect(n.beat).toBe(beat);
      expect(barOf(song, n.beat)).toBe(barOf(song, n.beat + n.beats - 0.01));
      beat += n.beats;
    }
    expect(beat).toBe(total);
  });
  it('помещается на 37 клавиш, id не повторяются', () => {
    expect(song.notes.every((n) => n.midi >= 48 && n.midi <= 84)).toBe(true);
    expect(new Set(song.notes.map((n) => n.id)).size).toBe(song.notes.length);
  });
  it('сопровождение не выходит за конец песни', () => {
    expect(song.backing.every((n) => n.beat >= 0 && n.beat + n.beats <= total)).toBe(true);
  });
  it('такты считаются с первого', () => {
    expect([barOf(song, 0), barOf(song, 3.99), barOf(song, 4)]).toEqual([1, 1, 2]);
    expect(rangeBeats(song, { from: 3, to: 4 })).toEqual({ start: 8, end: 16 });
  });
});

describe('часы песни', () => {
  const clock = () => new SongClock(120); // четверть 0,5 с
  it('до назначенного старта стоят, потом идут', () => {
    const c = clock();
    c.start(4, 10);
    expect([c.beatAt(8), c.beatAt(10), c.beatAt(11)]).toEqual([4, 4, 6]);
    expect(c.timeOf(6)).toBe(11);
  });
  it('скорость меняется без скачка', () => {
    const c = clock();
    c.start(0, 0);
    c.setSpeed(50, 1);
    expect([c.beatAt(1), c.beatAt(2)]).toEqual([2, 3]);
    expect(c.timeOf(3)).toBe(2);
  });
  it('смена скорости во время отсчёта не сдвигает старт', () => {
    const c = clock();
    c.start(0, 4);
    c.setSpeed(50, 1);
    expect([c.beatAt(4), c.beatAt(5)]).toEqual([0, 1]);
  });
  it('пауза держит место, доли без времени', () => {
    const c = clock();
    c.start(0, 0);
    c.pause(1);
    expect([c.beatAt(9), c.timeOf(3)]).toEqual([2, null]);
    c.start(c.beatAt(9), 10);
    expect(c.beatAt(10.5)).toBe(3);
  });
  it('«Жду тебя»: песня встаёт на нужной доле, её звук не планируется', () => {
    const c = clock();
    c.start(0, 0, 2);
    expect([c.beatAt(0.5), c.beatAt(60)]).toEqual([1, 2]);
    expect([c.timeOf(1.5), c.timeOf(2)]).toEqual([0.75, null]);
  });
  it('каждый скачок виден звуку', () => {
    const c = clock();
    const seen = [c.epoch];
    c.start(0, 0); seen.push(c.epoch);
    c.setSpeed(80, 1); seen.push(c.epoch);
    c.setSpeed(80, 1); seen.push(c.epoch);
    c.pause(2); seen.push(c.epoch);
    expect(seen).toEqual([0, 1, 2, 2, 3]);
  });
});

import { describe, expect, it } from 'vitest';
import { EventClock } from '../src/core/input/eventClock';

describe('часы нажатий', () => {
  it('исправные метки используются как есть', () => {
    const c = new EventClock();
    expect([c.time(100, 103), c.time(100, 104), c.time(180, 190)]).toEqual([100, 100, 180]);
    expect(c.reliable).toBe(true);
  });
  it('метки SMK-37 по Bluetooth, отставшие на 15–35 секунд, заменяются временем прихода', () => {
    const c = new EventClock();
    expect(c.time(25_000, 40_000)).toBe(40_000);
    expect(c.time(5_000, 40_120)).toBe(40_120);
    expect(c.reliable).toBe(false);
  });
  it('после одной плохой метки хорошим с того же порта больше не верим', () => {
    const c = new EventClock();
    c.time(0, 5_000);
    expect(c.time(5_090, 5_100)).toBe(5_100);
  });
  it.each([['назад', 90], ['из будущего', 900], ['не число', NaN]])('метка %s не ломает порядок', (_, bad) => {
    const c = new EventClock();
    c.time(100, 101);
    expect(c.time(bad, 200)).toBe(200);
    expect(c.time(300, 301)).toBeGreaterThanOrEqual(200);
  });
});

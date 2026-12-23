import { describe, expect, test } from 'vitest';
import { loadOrder, onsetOf, pickSample, type SampleKey } from '../src/core/sound/samples';

const all = (): boolean => true;
const db = (x: number): number => 20 * Math.log10(x);

describe('выбор записи рояля', () => {
  test('записанная нота звучит без изменения высоты', () => {
    expect(pickSample(60, 0.5, all)).toMatchObject({ note: 60, rate: 1 });
  });

  test('соседняя нота берётся из ближайшей записи со сдвигом на полтона', () => {
    const up = pickSample(61, 0.5, all)!;
    expect(up.note).toBe(60);
    expect(up.rate).toBeCloseTo(2 ** (1 / 12));
    const down = pickSample(62, 0.5, all)!;
    expect(down.note).toBe(63);
    expect(down.rate).toBeCloseTo(2 ** (-1 / 12));
  });

  test('чем сильнее нажатие, тем ярче запись', () => {
    expect([0.2, 0.5, 0.95].map((v) => pickSample(60, v, all)!.layer)).toEqual([4, 8, 12]);
  });

  test('громкость растёт ровно, без скачка на границе записей', () => {
    // Насколько сама запись тише самой громкой, дБ: измерено по файлам.
    const own = { 4: -7, 8: -3.5, 12: 0 };
    const loud = Array.from({ length: 127 }, (_, i) => {
      const s = pickSample(60, (i + 1) / 127, all)!;
      return db(s.gain) + own[s.layer];
    });
    for (let i = 1; i < loud.length; i++) expect(loud[i]!).toBeGreaterThan(loud[i - 1]!);
    for (let i = 20; i < loud.length; i++) expect(loud[i]! - loud[i - 1]!).toBeLessThan(1);
  });

  test('пока загружено не всё, играет ближайшее из загруженного', () => {
    const ready: SampleKey[] = [{ layer: 8, note: 60 }, { layer: 8, note: 72 }];
    const has = (k: SampleKey): boolean => ready.some((r) => r.layer === k.layer && r.note === k.note);
    expect(pickSample(64, 0.95, has)).toMatchObject({ layer: 8, note: 60 });
    expect(pickSample(60, 0.5, () => false)).toBeNull();
  });
});

test('первыми загружаются редкие ноты среднего слоя, каждая запись ровно один раз', () => {
  const order = loadOrder();
  expect(order).toHaveLength(66);
  expect(new Set(order.map((k) => `${k.layer}/${k.note}`)).size).toBe(66);
  const first = order.slice(0, 6);
  expect(first.every((k) => k.layer === 8)).toBe(true);
  for (let m = 48; m <= 84; m++) expect(Math.min(...first.map((k) => Math.abs(k.note - m)))).toBeLessThanOrEqual(6);
});

test('тишина в начале записи пропускается, сам удар остаётся целиком', () => {
  const data = new Float32Array(44100);
  for (let i = 1105; i < data.length; i++) data[i] = 0.5;
  const at = onsetOf([data], 44100);
  expect(at).toBeLessThan(1105 / 44100);
  expect(at).toBeGreaterThan(1105 / 44100 - 0.002);
  for (let i = 600; i < 1105; i++) data[i] = 0.01; // стук клавиши до удара молоточка
  expect(onsetOf([data], 44100)).toBe(at);
  expect(onsetOf([new Float32Array(100)], 44100)).toBe(0);
});

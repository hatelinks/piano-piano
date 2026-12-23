import { expect, test } from 'vitest';
import { heardTime } from '../src/core/sound/heardTime';

const base = { currentTime: 10, outputLatency: 0.02, nowMs: 5000 };

test('берём отметку браузера: что звучало и когда', () => {
  expect(heardTime(4990, { ...base, stamp: { contextTime: 9.97, performanceTime: 4995 } })).toBeCloseTo(9.965);
});

test('без отметки вычитаем задержку вывода', () => {
  expect(heardTime(4990, { ...base, stamp: { contextTime: 0, performanceTime: 0 } })).toBeCloseTo(9.97);
  expect(heardTime(4990, { ...base, stamp: null })).toBeCloseTo(9.97);
});

test('неправдоподобной отметке не верим', () => {
  expect(heardTime(4990, { ...base, stamp: { contextTime: 3, performanceTime: 4995 } })).toBeCloseTo(9.97);
});

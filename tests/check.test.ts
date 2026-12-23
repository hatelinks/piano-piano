import { describe, expect, it } from 'vitest';
import { countDoubles, latencyOf, reportText } from '../src/core/check/report';
import { buildTasks } from '../src/core/check/tasks';

describe('задания проверки', () => {
  it.each([[48, 84], [36, 72], [53, 89], [41, 77], [21, 108], [48, 72]])('диапазон %i–%i: все ноты есть на клавиатуре, заданий хватает', (low, high) => {
    for (const t of buildTasks(low, high)) {
      expect(t.steps.length, t.id).toBeGreaterThan(0);
      for (const s of t.steps) {
        for (const m of [...s.play, ...(s.written ?? [])]) expect(m >= low && m <= high).toBe(true);
        expect(new Set(s.play).size).toBe(s.play.length);
        if (s.written) expect(s.written).not.toEqual(s.play);
      }
    }
    expect(buildTasks(low, high)[0]!.steps).toHaveLength(high - low + 1);
  });
});

describe('отчёт', () => {
  it('задержка: медиана, 95% и худшее', () => {
    expect(latencyOf([])).toBeNull();
    expect(latencyOf([5, 1, 3])).toEqual({ count: 3, median: 3, p95: 5, max: 5 });
  });
  it('двойные срабатывания отличает от быстрого повтора', () => {
    expect(countDoubles([{ midi: 60, on: 0 }, { midi: 60, on: 10 }, { midi: 64, on: 12 }, { midi: 60, on: 120 }])).toBe(1);
  });
  it('показывает, что просили и что пришло', () => {
    const text = reportText({
      device: 'SMK-37 Pro', browser: 'тест', low: 48, high: 84, latency: null, reliableClock: true, doubles: 0,
      tasks: [{ task: 'all', title: 'Все клавиши', skipped: false, steps: [{ step: { play: [60] }, pressed: [{ midi: 62, velocity: 0.5 }, { midi: 60, velocity: 0.5 }], ok: false }] }],
    });
    expect(text).toContain('Все клавиши: 0 из 1');
    expect(text).toContain('просили C4, пришло D4 C4');
  });
});

it('нажатия не по порядку времени не считаются двойными', () => {
  expect(countDoubles([{ midi: 60, on: 5000 }, { midi: 60, on: 1000 }])).toBe(0);
  expect(countDoubles([{ midi: 60, on: 1000 }, { midi: 60, on: 1010 }])).toBe(1);
});

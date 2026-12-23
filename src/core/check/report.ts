import { nameShort } from '../pitch';
import type { CheckStep, CheckTask } from './tasks';

export interface StepResult {
  step: CheckStep;
  /** Все нажатия за шаг: нота и сила. */
  pressed: { midi: number; velocity: number }[];
  /** Для обычного шага: верно с первого раза. Для «ошибки нарочно»: ошибка замечена. */
  ok: boolean;
}
export interface TaskResult { task: CheckTask['id']; title: string; skipped: boolean; steps: StepResult[] }

export interface Latency { count: number; median: number; p95: number; max: number }

export function latencyOf(values: readonly number[]): Latency | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const at = (q: number): number => s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
  return { count: s.length, median: at(0.5), p95: at(0.95), max: s[s.length - 1]! };
}

/** Клавиатура прислала одну ноту дважды: такое бывает при износе или двойном подключении. */
export function countDoubles(presses: readonly { midi: number; on: number }[], withinMs = 25): number {
  const last = new Map<number, number>();
  let n = 0;
  for (const p of presses) {
    const before = last.get(p.midi);
    if (before !== undefined && p.on >= before && p.on - before < withinMs) n++;
    last.set(p.midi, p.on);
  }
  return n;
}

export interface Report {
  device: string; browser: string; low: number; high: number;
  /** Метки времени инструмента верны. */
  reliableClock: boolean;
  latency: Latency | null; doubles: number; tasks: TaskResult[];
}

export function reportText(r: Report): string {
  const lines = [
    'Проверка MIDI, Piano Piano',
    `Инструмент: ${r.device}`,
    `Диапазон: ${nameShort(r.low)}–${nameShort(r.high)}, клавиш: ${r.high - r.low + 1}`,
    r.latency ? `От прихода нажатия до экрана: обычно ${r.latency.median.toFixed(0)} мс, 95% быстрее ${r.latency.p95.toFixed(0)} мс, худшее ${r.latency.max.toFixed(0)} мс (${r.latency.count} нажатий)` : 'Задержка не измерена',
    `Время нажатий: ${r.reliableClock ? 'по меткам клавиатуры' : 'по приходу, метки клавиатуры неверны'}`,
    `Двойных срабатываний: ${r.doubles}`,
    '',
  ];
  for (const t of r.tasks) {
    const ok = t.steps.filter((s) => s.ok).length;
    lines.push(`${t.title}: ${t.skipped ? `пропущено, сделано ${t.steps.length}` : `${ok} из ${t.steps.length}`}`);
    if (t.task === 'dynamics' && t.steps.length) lines.push(`  сила: ${t.steps.map((s) => Math.round((s.pressed.at(-1)?.velocity ?? 0) * 127)).join(', ')}`);
    for (const s of t.steps.filter((x) => !x.ok)) lines.push(`  просили ${s.step.play.map(nameShort).join('+')}, пришло ${s.pressed.map((p) => nameShort(p.midi)).join(' ') || 'ничего'}`);
  }
  return [...lines, '', `Браузер: ${r.browser}`].join('\n');
}

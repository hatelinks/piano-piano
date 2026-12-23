import { barOf, type Song } from '../score/types';
import type { BarMistakes, GameResult, Mode, NoteState } from './types';

/** Доля чистых нот, с которой дают три и две звезды. */
export const STARS = { three: 0.95, two: 0.8 };

/**
 * Итог прохода для обоих режимов.
 * Процент: доля нот, сыгранных с первого раза, без пропуска и без чужой клавиши.
 * «Рано» и «поздно» это верные ноты: ритм показан отдельно. Удержание тоже отдельно.
 */
export function summarize(states: readonly NoteState[], mode: Mode, song: Song): GameResult {
  const total = states.length;
  const hit = states.filter((s) => s.status === 'hit');
  const clean = hit.filter((s) => !s.mistakes.length).length;
  const share = total ? clean / total : 0;

  const count = (timing: NoteState['timing']) => hit.filter((s) => s.timing === timing).length;
  const long = states.filter((s) => s.held !== null);

  const bars = new Map<number, BarMistakes>();
  for (const s of states) {
    if (s.status !== 'missed' && !s.mistakes.length) continue;
    const bar = barOf(song, s.note.beat);
    const entry = bars.get(bar) ?? { bar, missed: [], mistakes: [] };
    if (s.status === 'missed') entry.missed.push(s.note);
    entry.mistakes.push(...s.mistakes);
    bars.set(bar, entry);
  }
  const weight = (b: BarMistakes) => b.missed.length + b.mistakes.length;

  return {
    mode,
    total,
    clean,
    // Вниз: 100% только без единой ошибки.
    percent: Math.floor(share * 100),
    stars: share >= STARS.three ? 3 : share >= STARS.two ? 2 : 1,
    rhythm: mode === 'tempo' ? { early: count('early'), onTime: count('onTime'), late: count('late') } : null,
    held: long.length ? { ok: long.filter((s) => s.held).length, total: long.length } : null,
    hardBars: [...bars.values()].sort((a, b) => weight(b) - weight(a) || a.bar - b.bar),
  };
}

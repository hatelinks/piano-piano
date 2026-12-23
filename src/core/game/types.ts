import type { NoteEvent } from '../input/types';
import type { Mistake } from '../grading/stepJudge';
import type { BarRange, Hand, ScoreNote } from '../score/types';

export type Mode = 'wait' | 'tempo';
export type Hands = Hand | 'both';
export type View = 'staff' | 'falling';
export type Strictness = 'soft' | 'normal' | 'strict';

/** Общие для всех песен или свои для одной. */
export interface PlaySettings {
  mode: Mode;
  view: View;
  hands: Hands;
  /** Проценты от темпа песни, 50…150. На экране удары в минуту, см. bpmOf. */
  speed: number;
  strictness: Strictness;
  /** Подписывать ноты. */
  names: boolean;
}

/** Всегда общие, 0…1. */
export interface Volumes { song: number; keys: number; metronome: number }

/** null: вся песня. Иначе такты повторяются по кругу. */
export type Loop = BarRange | null;

export const DEFAULT_SETTINGS: PlaySettings = { mode: 'wait', view: 'staff', hands: 'right', speed: 80, strictness: 'soft', names: true };
export const DEFAULT_VOLUMES: Volumes = { song: 0.6, keys: 0.9, metronome: 0.4 };

export type Timing = 'early' | 'onTime' | 'late';

/** Что стало с нотой ученика. Объект меняется по ходу игры. */
export interface NoteState {
  readonly note: ScoreNote;
  status: 'pending' | 'hit' | 'missed';
  /** null: ритм не оценивается («Жду тебя») или нота ещё не сыграна. */
  timing: Timing | null;
  /** Позже нуля: опоздал. */
  offsetMs: number | null;
  /** Ошибочные нажатия вместо этой ноты. */
  mistakes: Mistake[];
  /** Длинная нота додержана. null: не оценивалась. На процент и звёзды не влияет. */
  held: boolean | null;
}

export type Feedback =
  | { type: 'hit'; notes: NoteState[]; timing: Timing | null }
  | { type: 'wrong'; mistake: Mistake; note: NoteState }
  | { type: 'missed'; notes: NoteState[] };

/**
 * Один проход песни или фрагмента. Две реализации: «Жду тебя» и «В темпе».
 * Время в секундах AudioContext, уже за вычетом задержки вывода: то, что ученик слышит в этот миг.
 */
export interface GameSession {
  /** Все ноты ученика в проходе, по времени. */
  readonly states: readonly NoteState[];
  /** Что сыграть сейчас: ближайший несыгранный шаг. Пусто: всё сыграно. */
  readonly target: readonly NoteState[];
  readonly finished: boolean;
  /** Нажатие и отпускание. null: на экране ничего не меняется. */
  play(event: NoteEvent, time: number): Feedback | null;
  /** Каждый кадр: пропуски и конец прохода. */
  advance(time: number): Feedback[];
}

export interface BarMistakes { bar: number; missed: ScoreNote[]; mistakes: Mistake[] }

export interface GameResult {
  mode: Mode;
  /** Нот всего и сыгранных с первого раза. */
  total: number;
  clean: number;
  /** 0…100, целое. */
  percent: number;
  stars: 1 | 2 | 3;
  /** null в режиме «Жду тебя». */
  rhythm: { early: number; onTime: number; late: number } | null;
  /** Длинные ноты. null: их не было. */
  held: { ok: number; total: number } | null;
  /** Только такты с ошибками, от худшего. */
  hardBars: BarMistakes[];
}

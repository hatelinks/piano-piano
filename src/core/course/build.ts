import type { Hands, Mode } from '../game/types';
import { merge, part, pitch } from '../score/notation';
import type { Hand, Song } from '../score/types';
import type { Finger, LessonAnimation } from './animations';
import type { Exercise, ExerciseStep, ExplainStep, TaughtNote } from './types';

/**
 * Позиция первого курса, руки не сдвигаются: большой палец правой на До (C) первой октавы,
 * большой палец левой на соседней Си (B). На мини-клавишах двум большим пальцам на одной клавише тесно.
 * Чёрная клавиша берётся тем же пальцем, что и белая слева от неё.
 */
export const RIGHT: Readonly<Record<string, Finger>> = { C4: 1, D4: 2, 'D#4': 2, E4: 3, F4: 4, 'F#4': 4, G4: 5 };
export const LEFT: Readonly<Record<string, Finger>> = { B3: 1, A3: 2, G3: 3 };
const FINGERS = { right: RIGHT, left: LEFT };

/** «C4 D4» правой руки: ноты с пальцами позиции курса. */
export const taught = (hand: Hand, names: string): TaughtNote[] => names.split(/\s+/).filter(Boolean).map((name) => {
  const finger = FINGERS[hand][name];
  if (finger === undefined) throw new Error(`Нет пальца для ноты ${name}`);
  return { hand, midi: pitch(name), finger };
});

export const explain = (title: string, text: readonly string[], animation?: LessonAnimation): ExplainStep => (
  animation ? { type: 'explain', title, text, animation } : { type: 'explain', title, text }
);

interface Sketch {
  /** Уникален во всём приложении: по нему хранятся настройки упражнения. */
  id: string;
  title: string;
  /** Четвертей в минуту. */
  bpm: number;
  /** Запись партии, см. `part`. Если рук две, партии одной длины. */
  right?: string;
  left?: string;
  mode?: Mode;
  beatsPerBar?: number;
}

/** Упражнение из записи нот. Рука берётся по тому, чьи партии есть. Начинаем с «Жду тебя». */
export function exercise({ id, title, bpm, right, left, mode = 'wait', beatsPerBar = 4 }: Sketch): Exercise {
  const lengths = [right, left].filter((t) => t !== undefined).map(beatsIn);
  const total = lengths[0];
  if (total === undefined || lengths.some((l) => l !== total) || total % beatsPerBar !== 0) throw new Error(`Упражнение ${id}: партии должны быть одной длины и заполнять такты`);
  const hands: Hands = right !== undefined && left !== undefined ? 'both' : right !== undefined ? 'right' : 'left';
  const notes = merge(right === undefined ? [] : part('right', right, RIGHT), left === undefined ? [] : part('left', left, LEFT));
  return {
    hands,
    mode,
    song: { id, title, author: '', source: 'Упражнение Piano Piano', bpm, beatsPerBar, bars: total / beatsPerBar, notes, backing: [] },
  };
}

export const play = (title: string, text: readonly string[], sketch: Omit<Sketch, 'title'>): ExerciseStep => (
  { type: 'exercise', title, text, exercise: exercise({ ...sketch, title }) }
);

const beatsIn = (text: string): number => text.split(/[\s|]+/).filter(Boolean).reduce((sum, token) => sum + Number(token.split(':')[1] ?? 1), 0);

/** Кусок песни как отдельное упражнение: ноты от доли `from` до доли `to`, такты целые. */
export function excerpt(song: Song, id: string, title: string, from: number, to: number): Exercise {
  const first = Math.floor(from / song.beatsPerBar);
  const shift = first * song.beatsPerBar;
  const inside = <T extends { beat: number }>(notes: readonly T[]): T[] => notes.filter((n) => n.beat >= from && n.beat < to).map((n) => ({ ...n, beat: n.beat - shift }));
  return {
    hands: 'both',
    mode: 'wait',
    song: { ...song, id, title, bars: Math.ceil(to / song.beatsPerBar) - first, notes: inside(song.notes), backing: inside(song.backing) },
  };
}

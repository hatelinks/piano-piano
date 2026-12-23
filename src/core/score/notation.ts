import type { Hand, ScoreNote } from './types';

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** «C4» это 60, «F#4» это 66, «Bb3» это 58. */
export function pitch(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Неизвестная нота ${name}`);
  return STEP[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

/**
 * Партия одной руки из записи «нота:длина». Без длины четверть, «_» пауза, черта | только для чтения.
 * Палец берётся по имени ноты: у руки, которая не сдвигается, он всегда один. Другой палец пишется «C4@2».
 */
export function part(hand: Hand, text: string, fingers: Readonly<Record<string, number>>): ScoreNote[] {
  let beat = 0;
  const notes: ScoreNote[] = [];
  for (const token of text.split(/[\s|]+/).filter(Boolean)) {
    const [key = '', length = '1'] = token.split(':');
    const [name = '', own] = key.split('@');
    const beats = Number(length);
    if (!(beats > 0)) throw new Error(`Неверная длина ${token}`);
    if (name !== '_') {
      const finger = own === undefined ? fingers[name] : Number(own);
      if (finger === undefined || !(finger >= 1 && finger <= 5)) throw new Error(`Нет пальца для ноты ${token}`);
      notes.push({ id: `${hand}-${notes.length}`, hand, midi: pitch(name), finger, beat, beats });
    }
    beat += beats;
  }
  return notes;
}

/** Ноты двух рук в порядке песни: по времени, при равном времени снизу вверх. */
export const merge = (...parts: ScoreNote[][]): ScoreNote[] => parts.flat().sort((a, b) => a.beat - b.beat || a.midi - b.midi);

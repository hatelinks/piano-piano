import type { ScoreNote, Song } from '../score/types';
import { lessonsOf, type Course, type Skill, type TaughtNote } from './types';

const LENGTHS: Record<number, Skill> = { 0.5: 'eighth', 1: 'quarter', 1.5: 'dotted-quarter', 2: 'half', 3: 'dotted-half', 4: 'whole' };
/** Длины кратны восьмой, но считаем с запасом. */
const EPS = 1e-6;

export interface Learned {
  notes: readonly TaughtNote[];
  skills: readonly Skill[];
}

/** Всё, что дают уроки курса до урока `before`. Без него: весь курс. */
export function learnedBefore(course: Course, before?: string): Learned {
  const all = lessonsOf(course);
  const end = before === undefined ? all.length : all.findIndex((l) => l.id === before);
  if (end < 0) throw new Error(`Нет урока ${before}`);
  const lessons = all.slice(0, end);
  return { notes: lessons.flatMap((l) => l.teaches.notes), skills: [...new Set(lessons.flatMap((l) => l.teaches.skills))] };
}

/** Приёмы, которые видно в нотах песни. Длина, которой нет среди приёмов, попадает в `lengths`. */
export function usedIn(song: Song): { skills: Skill[]; lengths: number[] } {
  const skills = new Set<Skill>();
  const lengths = new Set<number>();
  for (const n of song.notes) {
    const skill = LENGTHS[n.beats];
    if (skill) skills.add(skill);
    else lengths.add(n.beats);
  }
  if (new Set(song.notes.map((n) => n.hand)).size > 1) skills.add('turns');
  // Пауза: никто не играет до первой ноты или между нотами. Тишина после последней ноты не в счёт.
  let silentFrom = 0;
  const byTime = [...song.notes].sort((a, b) => a.beat - b.beat);
  byTime.forEach((n, i) => {
    if (n.beat > silentFrom + EPS) skills.add('rest');
    silentFrom = Math.max(silentFrom, n.beat + n.beats);
    for (const other of byTime.slice(i + 1)) {
      if (other.beat >= n.beat + n.beats - EPS) break;
      skills.add(other.hand === n.hand ? 'chord' : 'together');
    }
  });
  return { skills: [...skills], lengths: [...lengths] };
}

export interface NotLearned {
  /** Ноты, которых в пройденном нет: другая клавиша, другая рука или другой палец. */
  notes: ScoreNote[];
  skills: Skill[];
  lengths: number[];
}

/** Чего из песни ученик ещё не проходил. Всё пусто: песня целиком из пройденного. */
export function notLearned(song: Song, learned: Learned): NotLearned {
  const known = new Set(learned.notes.map((n) => `${n.hand}:${n.midi}:${n.finger}`));
  const used = usedIn(song);
  return {
    notes: song.notes.filter((n) => !known.has(`${n.hand}:${n.midi}:${n.finger}`)),
    skills: used.skills.filter((s) => !learned.skills.includes(s)),
    lengths: used.lengths,
  };
}

export const allLearned = (r: NotLearned): boolean => r.notes.length + r.skills.length + r.lengths.length === 0;

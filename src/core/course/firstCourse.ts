import { taught } from './build';
import { threeNotes } from './lessons/threeNotes';
import type { Course, Lesson } from './types';

/** Урок, шаги которого ещё пишутся: что он даёт, известно уже сейчас. */
const draft = (id: string, title: string, kind: Lesson['kind'], minutes: number, teaches: Lesson['teaches'] = { notes: [], skills: [] }): Lesson => (
  { id, title, kind, minutes, teaches, steps: [] }
);

/**
 * Курс ведёт к «Симфонии №40»: её мелодию руки играют по очереди, не сдвигаясь.
 * Большие пальцы обеих рук у До (C) первой октавы, правая играет вверх от неё, левая вниз.
 */
export const firstCourse: Course = {
  id: 'first',
  title: 'Первый курс',
  sections: [
    { id: 'start', title: 'Знакомство', lessons: [
      draft('first-posture', 'Посадка и руки', 'intro', 4),
      draft('first-keyboard', 'Клавиши и пальцы', 'intro', 5),
    ] },
    { id: 'right', title: 'Правая рука', lessons: [
      threeNotes,
      draft('first-fa-sol', 'Фа и Соль', 'notes', 6, { notes: taught('right', 'F4 G4'), skills: ['rest'] }),
      draft('first-right-practice', 'Правая рука: восьмые', 'practice', 6, { notes: [], skills: ['eighth'] }),
      draft('first-sharps', 'Чёрные клавиши', 'notes', 5, { notes: taught('right', 'D#4 F#4'), skills: [] }),
    ] },
    { id: 'left', title: 'Левая рука', lessons: [
      draft('first-left-notes', 'Ноты левой руки', 'notes', 6, { notes: taught('left', 'C4 B3 A3 G3'), skills: [] }),
      draft('first-left-practice', 'Левая рука: практика', 'practice', 6),
    ] },
    { id: 'both', title: 'Две руки', lessons: [
      draft('first-turns', 'Руки по очереди', 'practice', 6, { notes: [], skills: ['turns'] }),
      draft('first-symphony-40', 'Симфония №40', 'song', 7),
    ] },
  ],
};

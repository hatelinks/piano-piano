import type { Course } from './types';

/** Каркас первого курса. Содержание уроков появится на этапе 4, тогда названия можно уточнить. */
export const firstCourse: Course = {
  id: 'first',
  title: 'Первый курс',
  sections: [
    { id: 'start', title: 'Знакомство', lessons: [
      { id: 'first-posture', title: 'Посадка и руки', kind: 'intro' },
      { id: 'first-keyboard', title: 'Клавиши и пальцы', kind: 'intro' },
    ] },
    { id: 'right', title: 'Правая рука', lessons: [
      { id: 'first-three-notes', title: 'Первые три ноты', kind: 'notes' },
      { id: 'first-fa-sol', title: 'Фа и Соль', kind: 'notes' },
      { id: 'first-right-practice', title: 'Правая рука: практика', kind: 'practice' },
    ] },
    { id: 'left', title: 'Левая рука', lessons: [
      { id: 'first-left-notes', title: 'Ноты левой руки', kind: 'notes' },
      { id: 'first-left-practice', title: 'Левая рука: практика', kind: 'practice' },
    ] },
    { id: 'both', title: 'Две руки', lessons: [
      { id: 'first-turns', title: 'Руки по очереди', kind: 'practice' },
      { id: 'first-together', title: 'Руки вместе', kind: 'practice' },
      { id: 'first-symphony-40', title: 'Симфония №40', kind: 'song' },
    ] },
  ],
};

import { symphony, turns } from './lessons/both';
import { keyboard, posture } from './lessons/intro';
import { leftNotes, leftPractice } from './lessons/left';
import { eighths, faSol, sharps } from './lessons/right';
import { threeNotes } from './lessons/threeNotes';
import type { Course } from './types';

/**
 * Курс ведёт к «Симфонии №40»: её мелодию руки играют по очереди, не сдвигаясь.
 * Правая рука играет от До (C) первой октавы вверх, левая от соседней Си (B) вниз.
 */
export const firstCourse: Course = {
  id: 'first',
  title: 'Первый курс',
  sections: [
    { id: 'start', title: 'Знакомство', lessons: [posture, keyboard] },
    { id: 'right', title: 'Правая рука', lessons: [threeNotes, faSol, eighths, sharps] },
    { id: 'left', title: 'Левая рука', lessons: [leftNotes, leftPractice] },
    { id: 'both', title: 'Две руки', lessons: [turns, symphony] },
  ],
};

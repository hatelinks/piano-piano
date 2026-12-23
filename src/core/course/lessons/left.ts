import { exercise, explain, play, taught } from '../build';
import type { Lesson } from '../types';

const notes = taught('left', 'B3 A3 G3');

export const leftNotes: Lesson = {
  id: 'first-left-notes',
  title: 'Ноты левой руки',
  kind: 'notes',
  minutes: 6,
  teaches: { notes, skills: [] },
  steps: [
    explain('Левая рука идёт вниз', [
      'Левая рука зеркальна правой. Её большой палец тоже палец 1, но ноты под пальцами идут влево, вниз.',
      'Поставь палец 1 левой руки на Си (B): это белая клавиша сразу слева от До (C) первой октавы.',
      'Дальше влево Ля (A) под пальцем 2 и Соль (G) под пальцем 3. Правую руку пока убери с клавиш.',
    ], { id: 'finger-keys', hand: 'left', notes }),
    play('Си (B)', ['Четвертные и половинная, как в первом уроке правой руки.'], {
      id: 'first-left-notes-si', bpm: 90, left: 'B3 B3 B3:2 | B3 B3 B3:2',
    }),
    explain('Нижний стан', [
      'Ноты левой руки пишут на нижнем стане, в басовом ключе.',
      'Наши три ноты стоят у самого его верха: Ля (A) на верхней линейке, Си (B) над ней, Соль (G) под ней.',
    ]),
    play('Вниз и вверх', ['Три ноты подряд вниз и обратно. Рука стоит на месте.'], {
      id: 'first-left-notes-steps', bpm: 90, left: 'B3 A3 G3 A3 | B3 A3 G3:2 | G3 A3 B3 A3 | G3 A3 B3:2',
    }),
    play('С паузами', ['Песня идёт сама. В паузе сними палец и считай.'], {
      id: 'first-left-notes-rests', bpm: 90, mode: 'tempo', left: 'B3 A3 G3 _ | G3 A3 B3 _ | B3 _ G3 _ | A3 A3 G3:2',
    }),
  ],
  test: {
    passPercent: 80,
    exercise: exercise({
      id: 'first-left-notes-test', title: 'Три ноты левой руки', bpm: 75, mode: 'tempo',
      left: 'B3 A3 G3 A3 | B3 B3 B3:2 | A3 A3 A3:2 | B3 A3 G3:2 | G3 A3 B3 A3 | G3 G3 A3 A3 | B3 A3 A3 G3 | G3:2 G3:2',
    }),
  },
};

export const leftPractice: Lesson = {
  id: 'first-left-practice',
  title: 'Левая рука: практика',
  kind: 'practice',
  minutes: 5,
  teaches: { notes: [], skills: [] },
  steps: [
    explain('Левая догоняет правую', [
      'Левой рукой обычно труднее, это нормально.',
      'Сейчас она повторит то, что уже умеет правая: восьмые и паузу перед ними.',
    ], { id: 'rhythm', pattern: [{ beats: 1 }, { beats: 1 }, { beats: 1, rest: true }, { beats: 0.5 }, { beats: 0.5 }] }),
    play('Раз-и левой', ['Две быстрые ноты и одна обычная. Считай «раз-и, два».'], {
      id: 'first-left-practice-count', bpm: 75, left: 'B3:0.5 B3:0.5 B3 A3:0.5 A3:0.5 A3 | G3:0.5 G3:0.5 G3 A3:0.5 A3:0.5 A3 | B3:0.5 B3:0.5 B3 A3:0.5 A3:0.5 A3 | G3 A3 B3:2',
    }),
    play('Две быстрые, одна обычная', ['Так начинается вторая фраза «Симфонии №40».'], {
      id: 'first-left-practice-motif', bpm: 75, left: 'B3:0.5 A3:0.5 A3 B3:0.5 A3:0.5 A3 | B3:0.5 A3:0.5 A3 G3:2 | B3:0.5 A3:0.5 A3 B3:0.5 A3:0.5 A3 | B3:0.5 A3:0.5 G3 G3:2',
    }),
    play('С паузой перед восьмыми', ['Песня идёт сама. Вступай после паузы ровно в свой счёт.'], {
      id: 'first-left-practice-rest', bpm: 75, mode: 'tempo', left: 'A3 A3 _ B3:0.5 A3:0.5 | A3 B3:0.5 A3:0.5 A3 _ | A3 A3 _ B3:0.5 A3:0.5 | G3 G3 G3:2',
    }),
  ],
  test: {
    passPercent: 80,
    exercise: exercise({
      id: 'first-left-practice-test', title: 'Шаги левой руки', bpm: 90, mode: 'tempo',
      left: 'B3:0.5 A3:0.5 G3 B3:0.5 A3:0.5 G3 | G3:0.5 A3:0.5 B3:0.5 A3:0.5 G3:2 | A3:0.5 B3:0.5 A3 A3:0.5 G3:0.5 A3 | B3:0.5 A3:0.5 G3:0.5 A3:0.5 B3:2',
    }),
  },
};

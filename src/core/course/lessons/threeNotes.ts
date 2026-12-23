import { exercise, explain, play, taught } from '../build';
import type { Lesson } from '../types';

const notes = taught('right', 'C4 D4 E4');

export const threeNotes: Lesson = {
  id: 'first-three-notes',
  title: 'Первые три ноты',
  kind: 'notes',
  minutes: 6,
  teaches: { notes, skills: ['quarter', 'half'] },
  steps: [
    explain('Где До (C)', [
      'Чёрные клавиши идут то по две, то по три. Слева от каждой пары стоит До (C).',
      'Нам нужна вторая До (C) слева. Это До (C) первой октавы, с неё начинают все.',
      'Поставь на неё большой палец правой руки. Это палец 1.',
    ], { id: 'finger-keys', hand: 'right', notes: notes.slice(0, 1) }),
    play('Четыре раза До (C)', ['Нажимай ровно и не спеши. Приложение подождёт каждую ноту.'], {
      id: 'first-three-notes-do', bpm: 90, right: 'C4 C4 C4 C4',
    }),
    explain('Ре (D) и Ми (E)', [
      'Следующие две белые клавиши справа: Ре (D) и Ми (E).',
      'На Ре (D) ложится палец 2, на Ми (E) палец 3. Рука стоит на месте, двигаются только пальцы.',
    ], { id: 'finger-keys', hand: 'right', notes }),
    play('Вверх и вниз', ['Три ноты подряд вверх и обратно. Один палец нажимает, остальные лежат на своих клавишах.'], {
      id: 'first-three-notes-steps', bpm: 90, right: 'C4 D4 E4 D4 | C4 D4 E4 D4 | E4 D4 C4 D4 | E4 D4 C4 C4',
    }),
    explain('Короткие и длинные ноты', [
      'Музыку считают ровными шагами: раз, два, три, четыре.',
      'Закрашенная нота с палочкой это четверть: один шаг.',
      'Пустая нота с палочкой это половинная: два шага. Нажми и держи клавишу, пока считаешь «раз, два».',
    ], { id: 'rhythm', pattern: [{ beats: 1 }, { beats: 1 }, { beats: 2 }] }),
    play('Держи длинную', ['Половинную ноту держи два счёта, потом отпускай.'], {
      id: 'first-three-notes-long', bpm: 90, right: 'C4 C4 C4:2 | D4 D4 D4:2 | E4 E4 E4:2 | E4 D4 C4:2',
    }),
    play('Теперь в темпе', ['Песня идёт сама, а ты успевай за ней. Сначала будет отсчёт: четыре щелчка.'], {
      id: 'first-three-notes-tempo', bpm: 90, mode: 'tempo', right: 'E4 D4 C4:2 | E4 D4 C4:2 | C4 C4 D4 D4 | E4 D4 C4:2',
    }),
  ],
  test: {
    passPercent: 80,
    exercise: exercise({
      id: 'first-three-notes-test', title: 'У Мэри был барашек', bpm: 100, mode: 'tempo',
      right: 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 E4 E4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:2 C4:2',
    }),
  },
};

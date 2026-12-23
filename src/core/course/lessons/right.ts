import { exercise, explain, play, taught } from '../build';
import type { Lesson } from '../types';

const five = taught('right', 'C4 D4 E4 F4 G4');

export const faSol: Lesson = {
  id: 'first-fa-sol',
  title: 'Фа и Соль',
  kind: 'notes',
  minutes: 6,
  teaches: { notes: five.slice(3), skills: ['rest'] },
  steps: [
    explain('Фа (F) и Соль (G)', [
      'Ещё две белые клавиши справа от Ми (E): Фа (F) под пальцем 4 и Соль (G) под мизинцем, пальцем 5.',
      'Теперь у каждого пальца своя клавиша. Рука по-прежнему стоит на месте.',
    ], { id: 'finger-keys', hand: 'right', notes: five }),
    play('Пять нот вверх и вниз', ['Играй подряд, палец за пальцем. Смотри в ноты, а не на руку: пальцы уже знают свои клавиши.'], {
      id: 'first-fa-sol-five', bpm: 90, right: 'C4 D4 E4 F4 | G4 F4 E4 D4 | C4 D4 E4 F4 | G4:2 C4:2',
    }),
    play('Пальцы 4 и 5', ['Безымянный и мизинец слабее остальных. Нажимай ими так же ровно, не прижимая остальные пальцы.'], {
      id: 'first-fa-sol-weak', bpm: 90, right: 'E4 F4 G4 F4 | E4 F4 G4:2 | G4 F4 E4 F4 | G4 F4 E4:2',
    }),
    explain('Пауза', [
      'Пауза это тишина, и у неё тоже есть длина. Четвертная пауза похожа на маленькую молнию: один счёт никто не играет.',
      'Подними палец и просчитай паузу про себя. Следующая нота начнётся ровно в свой счёт.',
      'В упражнениях знак паузы пока не рисуется: пауза там выглядит как пустое место между нотами.',
    ], { id: 'rhythm', pattern: [{ beats: 1 }, { beats: 1 }, { beats: 1 }, { beats: 1, rest: true }] }),
    play('С паузами', ['В паузе сними палец с клавиши. Песня идёт сама, вступай после отсчёта.'], {
      id: 'first-fa-sol-rests', bpm: 90, mode: 'tempo', right: 'C4 D4 E4 _ | E4 F4 G4 _ | G4 _ E4 _ | C4 _ C4:2',
    }),
  ],
  test: {
    passPercent: 80,
    exercise: exercise({
      id: 'first-fa-sol-test', title: 'Ода к радости, начало', bpm: 100, mode: 'tempo',
      right: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:2 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:2 C4:2',
    }),
  },
};

export const eighths: Lesson = {
  id: 'first-right-practice',
  title: 'Правая рука: восьмые',
  kind: 'practice',
  minutes: 6,
  teaches: { notes: [], skills: ['eighth'] },
  steps: [
    explain('Восьмые', [
      'Восьмая вдвое короче четверти: на один счёт помещаются две. Считай «раз-и, два-и».',
      'У восьмой палочка с хвостиком. Две восьмые подряд соединены перекладиной.',
    ], { id: 'rhythm', pattern: [{ beats: 0.5 }, { beats: 0.5 }, { beats: 1 }, { beats: 0.5 }, { beats: 0.5 }, { beats: 1 }] }),
    play('Раз-и', ['Две быстрые ноты и одна обычная. Восьмые играй ровно, вторая не короче первой.'], {
      id: 'first-right-practice-count', bpm: 75, right: 'C4:0.5 C4:0.5 C4 C4:0.5 C4:0.5 C4 | D4:0.5 D4:0.5 D4 D4:0.5 D4:0.5 D4 | E4:0.5 E4:0.5 E4 E4:0.5 E4:0.5 E4 | D4:0.5 D4:0.5 D4 C4:2',
    }),
    play('Две быстрые, одна обычная', ['Тот же ритм, но ноты разные. Он пригодится в «Симфонии №40».'], {
      id: 'first-right-practice-steps', bpm: 75, right: 'G4:0.5 F4:0.5 E4 E4:0.5 D4:0.5 C4 | C4:0.5 D4:0.5 E4 E4:0.5 F4:0.5 G4 | G4:0.5 F4:0.5 E4 E4:0.5 D4:0.5 C4 | C4 E4 C4:2',
    }),
    play('С паузой перед восьмыми', ['После длинной ноты пауза, потом сразу две быстрые. Просчитай паузу, не торопись.'], {
      id: 'first-right-practice-rest', bpm: 75, mode: 'tempo', right: 'E4 G4 _ G4:0.5 F4:0.5 | E4 E4:0.5 D4:0.5 C4 _ | E4 G4 _ G4:0.5 F4:0.5 | E4 D4 C4:2',
    }),
  ],
  test: {
    passPercent: 80,
    exercise: exercise({
      id: 'first-right-practice-test', title: 'Быстрый танец', bpm: 90, mode: 'tempo',
      right: 'E4:0.5 F4:0.5 G4 E4:0.5 F4:0.5 G4 | G4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:2 | D4:0.5 E4:0.5 F4 D4:0.5 E4:0.5 F4 | F4:0.5 E4:0.5 D4:0.5 E4:0.5 C4:2',
    }),
  },
};

const black = taught('right', 'D#4 F#4');

export const sharps: Lesson = {
  id: 'first-sharps',
  title: 'Чёрные клавиши',
  kind: 'notes',
  minutes: 5,
  teaches: { notes: black, skills: [] },
  steps: [
    explain('Диез', [
      'Чёрная клавиша справа от белой носит её имя со словом «диез». Справа от Фа (F) стоит Фа♯ (F♯).',
      'В нотах перед такой нотой стоит знак ♯.',
      'Палец тот же, что на белой соседке: Фа♯ (F♯) берёт палец 4. Он чуть вытягивается вперёд, рука не сдвигается.',
    ], { id: 'finger-keys', hand: 'right', notes: black.slice(1) }),
    play('Фа♯ (F♯)', ['Палец 4 теперь играет на чёрной клавише. Соль (G) и Ми (E) остались на своих местах.'], {
      id: 'first-sharps-fa', bpm: 90, right: 'G4 F#4 E4:2 | G4 F#4 E4:2 | E4 F#4 G4 F#4 | E4:2 E4:2',
    }),
    explain('Ре♯ (D♯)', [
      'Справа от Ре (D) стоит Ре♯ (D♯). Её берёт палец 2, тот же, что играет Ре (D).',
      'Смотри на знак ♯ перед нотой: со знаком чёрная клавиша, без знака белая.',
    ], { id: 'finger-keys', hand: 'right', notes: black.slice(0, 1) }),
    play('Ре♯ (D♯)', ['Палец 2 играет только на чёрной клавише.'], {
      id: 'first-sharps-re', bpm: 90, right: 'E4 D#4 E4:2 | E4 D#4 C4:2 | C4 D#4 E4 D#4 | C4:2 E4:2',
    }),
    play('Белая или чёрная', ['В первой половине Ре (D) белая, во второй Ре♯ (D♯) чёрная. Палец один и тот же.'], {
      id: 'first-sharps-mix', bpm: 75, right: 'G4:0.5 F#4:0.5 E4 E4:0.5 D4:0.5 C4 | C4 E4 C4:2 | F#4:0.5 E4:0.5 D#4 D#4:0.5 E4:0.5 C4 | C4 D#4 E4:2',
    }),
  ],
};

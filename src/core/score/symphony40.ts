import { merge, part, pitch } from './notation';
import type { BackingNote, Song } from './types';

/** Позиция первого курса: руки не сдвигаются, правая от До (C) вверх, левая от Си (B) вниз. */
const RIGHT = { C4: 1, D4: 2, 'D#4': 2, E4: 3, 'F#4': 4, G4: 5 };
const LEFT = { B3: 1, A3: 2, G3: 3 };

/**
 * Главная тема первой части в ми миноре, на терцию ниже оригинала: так она помещается под десять пальцев.
 * Мелодия одна, руки играют её по очереди. Последние три такта: окончание на тонике вместо продолжения темы.
 * Запись партий по тактам, см. `part`; e это восьмая.
 */
const e = ':0.5';
const bars: [right: string, left: string][] = [
  [`_:3 C4${e} _${e}`, `_:3.5 B3${e}`],
  [`_ C4${e} _:1.5 C4${e} _${e}`, `B3 _${e} B3${e} B3 _${e} B3${e}`],
  [`_ G4 _ G4${e} F#4${e}`, 'B3 _:3'],
  [`E4 E4${e} D4${e} C4 C4${e} _${e}`, `_:3.5 B3${e}`],
  ['_:4', `A3 A3 _ B3${e} A3${e}`],
  ['_:4', `A3 B3${e} A3${e} A3 B3${e} A3${e}`],
  [`_ F#4 _ F#4${e} E4${e}`, 'A3 _:3'],
  [`D#4 D#4${e} C4${e} _:2`, `_:2 B3 B3${e} A3${e}`],
  [`_:3 C4${e} _${e}`, `G3 G3 _:1.5 B3${e}`],
  [`_ C4${e} _:1.5 C4${e} _${e}`, `B3 _${e} B3${e} B3 _${e} B3${e}`],
  ['_ E4:2 _', 'B3 _:3'],
];

/** Гармония по тактам: бас и два голоса аккорда. */
const EM = ['E2', 'E3', 'G3'];
const AM = ['A2', 'C3', 'E3'];
const B7 = ['B2', 'D#3', 'F#3'];
const HARMONY = [EM, EM, EM, AM, AM, B7, B7, B7, EM, EM, EM];

/** Как в «Оде к радости»: бас на долях 1 и 3, тихий аккорд на 2 и 4. В последнем такте один аккорд. */
const backing = HARMONY.flatMap(([bass, ...chord], bar): BackingNote[] => (bar === HARMONY.length - 1
  ? [{ midi: pitch(bass!), beat: bar * 4, beats: 3, velocity: 0.45 }, ...chord.map((c) => ({ midi: pitch(c), beat: bar * 4 + 1, beats: 2, velocity: 0.3 }))]
  : [0, 1, 2, 3].flatMap((i) => (i % 2 === 0
    ? [{ midi: pitch(bass!), beat: bar * 4 + i, beats: 1, velocity: 0.45 }]
    : chord.map((c) => ({ midi: pitch(c), beat: bar * 4 + i, beats: 1, velocity: 0.3 })))))); 

export const symphony40: Song = {
  id: 'symphony-40',
  title: 'Симфония №40',
  author: 'Вольфганг Амадей Моцарт',
  source: 'Тема первой части Симфонии №40, общественное достояние. Упрощённая аранжировка Piano Piano',
  bpm: 80,
  beatsPerBar: 4,
  bars: bars.length,
  notes: merge(part('right', bars.map(([r]) => r).join(' | '), RIGHT), part('left', bars.map(([, l]) => l).join(' | '), LEFT)),
  backing,
};

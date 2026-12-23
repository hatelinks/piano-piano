import { merge, part, pitch } from './notation';
import type { BackingNote, Song } from './types';

/** Руки не сдвигаются: у каждой ноты всегда один палец. */
const RIGHT = { C4: 1, D4: 2, E4: 3, F4: 4, G4: 5 };
const LEFT = { C3: 5, G3: 1 };

const right = part('right', `
  E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:0.5 D4:2 |
  E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2 |
  D4 D4 E4 C4 | D4 E4:0.5 F4:0.5 E4 C4 | D4 E4:0.5 F4:0.5 E4 D4 | C4 D4 G4:2 |
  E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2`, RIGHT);

const left = part('left', `
  C3:4 | G3:4 | C3:4 | G3:4 |
  C3:4 | G3:4 | C3:4 | G3:2 C3:2 |
  G3:4 | G3:4 | G3:4 | C3:2 G3:2 |
  C3:4 | G3:4 | C3:4 | G3:2 C3:2`, LEFT);

/** Бас на долях 1 и 3, тихий аккорд на 2 и 4, по гармонии левой руки. */
const backing = left.flatMap((n): BackingNote[] => {
  const tonic = n.midi === pitch('C3');
  const chord = tonic ? ['E3', 'G3'] : ['F3', 'B3'];
  return Array.from({ length: n.beats }, (_, i) => i).flatMap((i) => (i % 2 === 0
    ? [{ midi: pitch(tonic ? 'C2' : 'G2'), beat: n.beat + i, beats: 1, velocity: 0.45 }]
    : chord.map((c) => ({ midi: pitch(c), beat: n.beat + i, beats: 1, velocity: 0.3 }))));
});

export const odeToJoy: Song = {
  id: 'ode-to-joy',
  title: 'Ода к радости',
  author: 'Людвиг ван Бетховен',
  source: 'Тема из Симфонии №9, общественное достояние. Упрощённая аранжировка Piano Piano',
  bpm: 100,
  beatsPerBar: 4,
  bars: 16,
  notes: merge(right, left),
  backing,
};

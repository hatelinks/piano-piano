import type { BackingNote, Hand, ScoreNote, Song } from './types';

const PITCH: Record<string, number> = { C2: 36, G2: 43, C3: 48, E3: 52, F3: 53, G3: 55, B3: 59, C4: 60, D4: 62, E4: 64, F4: 65, G4: 67 };
/** Руки не сдвигаются: у каждой ноты всегда один палец. */
const FINGER: Record<Hand, Record<string, number>> = {
  right: { C4: 1, D4: 2, E4: 3, F4: 4, G4: 5 },
  left: { C3: 5, G3: 1 },
};

/** Запись «нота:длина», без длины четверть. Черта | только для чтения. */
function part(hand: Hand, text: string): ScoreNote[] {
  let beat = 0;
  return text.split(/[\s|]+/).filter(Boolean).map((token, i) => {
    const [name = '', length = '1'] = token.split(':');
    const midi = PITCH[name];
    const finger = FINGER[hand][name];
    if (midi === undefined || finger === undefined) throw new Error(`Неизвестная нота ${token}`);
    const note: ScoreNote = { id: `${hand}-${i}`, hand, midi, finger, beat, beats: Number(length) };
    beat += note.beats;
    return note;
  });
}

const right = part('right', `
  E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:0.5 D4:2 |
  E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2 |
  D4 D4 E4 C4 | D4 E4:0.5 F4:0.5 E4 C4 | D4 E4:0.5 F4:0.5 E4 D4 | C4 D4 G4:2 |
  E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2`);

const left = part('left', `
  C3:4 | G3:4 | C3:4 | G3:4 |
  C3:4 | G3:4 | C3:4 | G3:2 C3:2 |
  G3:4 | G3:4 | G3:4 | C3:2 G3:2 |
  C3:4 | G3:4 | C3:4 | G3:2 C3:2`);

/** Бас на долях 1 и 3, тихий аккорд на 2 и 4, по гармонии левой руки. */
const backing = left.flatMap((n): BackingNote[] => {
  const tonic = n.midi === PITCH.C3;
  const chord = tonic ? ['E3', 'G3'] : ['F3', 'B3'];
  return Array.from({ length: n.beats }, (_, i) => i).flatMap((i) => (i % 2 === 0
    ? [{ midi: PITCH[tonic ? 'C2' : 'G2']!, beat: n.beat + i, beats: 1, velocity: 0.45 }]
    : chord.map((c) => ({ midi: PITCH[c]!, beat: n.beat + i, beats: 1, velocity: 0.3 }))));
});

export const odeToJoy: Song = {
  id: 'ode-to-joy',
  title: 'Ода к радости',
  author: 'Людвиг ван Бетховен',
  source: 'Тема из Симфонии №9, общественное достояние. Упрощённая аранжировка Piano Piano',
  bpm: 100,
  beatsPerBar: 4,
  bars: 16,
  notes: [...right, ...left].sort((a, b) => a.beat - b.beat || a.midi - b.midi),
  backing,
};

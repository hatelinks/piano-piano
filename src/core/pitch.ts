const RU = ['До', 'До♯', 'Ре', 'Ре♯', 'Ми', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Ля♯', 'Си'];
const EN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const OCTAVES = [
  'субконтроктава', 'контроктава', 'большая октава', 'малая октава', 'первая октава',
  'вторая октава', 'третья октава', 'четвёртая октава', 'пятая октава',
];

export const isBlack = (midi: number): boolean => [1, 3, 6, 8, 10].includes(midi % 12);
export const nameRu = (midi: number): string => RU[midi % 12]!;
export const nameEn = (midi: number): string => EN[midi % 12]!;
/** «До (C)» */
export const nameBoth = (midi: number): string => `${RU[midi % 12]} (${EN[midi % 12]})`;
/** «C4» */
export const nameShort = (midi: number): string => `${EN[midi % 12]}${Math.floor(midi / 12) - 1}`;
/** До первой октавы: midi 60. */
export const octaveName = (midi: number): string => OCTAVES[Math.floor(midi / 12) - 1] ?? '';
export const midiToHz = (midi: number, a4 = 440): number => a4 * 2 ** ((midi - 69) / 12);
export const hzToMidi = (hz: number, a4 = 440): number => 69 + 12 * Math.log2(hz / a4);

import { isBlack } from '../../core/pitch';
import type { ScoreNote, Song } from '../../core/score/types';

/** Все размеры в единицах рисунка. Промежуток стана 20, шаг соседних нот 10. */
export const HEIGHT = 350;
export const BEAT_W = 118;
/** Ключи и размер стоят на месте, ноты уходят под них. */
export const HEAD_W = 210;
export const TREBLE_TOP = 80;
export const BASS_TOP = 230;
/** Тактовая черта стоит перед первой нотой такта: между ней и последней восьмой прошлого такта, до которой 59. */
export const BAR_GAP = 35;
/** Линия «сейчас»: слева видно две сыгранные доли, справа всё место для следующих. */
export const nowX = (width: number): number => Math.max(HEAD_W + 60, Math.min(520, width * 0.4));

/** Ноты, у которых соседняя нота той же руки ближе четверти: их подписи мельче, иначе слипнутся. */
export function tightNotes({ notes }: Song): ReadonlySet<string> {
  const tight = new Set<string>();
  for (const hand of ['right', 'left'] as const) {
    const mine = notes.filter((n) => n.hand === hand);
    mine.forEach((n, i) => {
      const next = mine[i + 1];
      if (next && next.beat > n.beat && next.beat - n.beat < 1) tight.add(n.id).add(next.id);
    });
  }
  return tight;
}

const STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const diatonic = (midi: number): number => Math.floor(midi / 12) * 7 + STEP[midi % 12]!;

export interface NotePlace {
  /** Центр головки. */
  y: number;
  /** Добавочные линии. */
  ledgers: number[];
  stemUp: boolean;
  /** Знаки при ключе и случайные знаки появятся вместе с песнями, где они нужны. */
  sharp: boolean;
}

export function placeNote({ midi, hand }: Pick<ScoreNote, 'midi' | 'hand'>): NotePlace {
  const top = hand === 'right' ? TREBLE_TOP : BASS_TOP;
  // Верхняя линия: Фа второй октавы в скрипичном ключе, Ля малой в басовом.
  const y = top + (diatonic(hand === 'right' ? 77 : 57) - diatonic(midi)) * 10;
  const ledgers: number[] = [];
  for (let l = top + 100; l <= y; l += 20) ledgers.push(l);
  for (let l = top - 20; l >= y; l -= 20) ledgers.push(l);
  return { y, ledgers, stemUp: y > top + 40, sharp: isBlack(midi) };
}

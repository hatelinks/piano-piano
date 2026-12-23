import type { Hand } from '../score/types';

export type Finger = 1 | 2 | 3 | 4 | 5;

/**
 * Анимация вместо видео. Подписи к шагам внутри анимации есть в ней самой, в уроке их не повторяем.
 * - posture: посадка за инструментом
 * - hand-shape: кисть сбоку, округлые пальцы, запястье, нажатие
 * - finger-numbers: номера пальцев
 * - finger-keys: вся клавиатура C3–C6 и где на ней первая нота, потом рука ставит названные пальцы
 *   на названные клавиши по очереди, рядом нота на стане
 */
export type LessonAnimation =
  | { id: 'posture' }
  | { id: 'hand-shape' }
  | { id: 'finger-numbers'; hand: Hand | 'both' }
  | { id: 'finger-keys'; hand: Hand; notes: readonly { midi: number; finger: Finger }[] };

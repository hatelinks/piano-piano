import type { Hand } from '../score/types';

export type Finger = 1 | 2 | 3 | 4 | 5;

export interface FingerKey {
  midi: number;
  finger: Finger;
}

export interface RhythmNote {
  /** Длина в четвертях. */
  beats: number;
  rest?: boolean;
}

/** Какую анимацию показать в уроке. Это данные: рисует их `src/ui/lesson/animations`. */
export type LessonAnimation =
  /** Как сесть за инструмент. */
  | { id: 'posture' }
  /** Форма кисти, запястье, нажатие. */
  | { id: 'hand-shape' }
  | { id: 'finger-numbers'; hand: Hand | 'both' }
  /** Где первая нота на клавиатуре и какой палец на какой клавише, по очереди. */
  | { id: 'finger-keys'; hand: Hand; notes: readonly FingerKey[] }
  /** Чёрные клавиши по две и по три, где среди них До. */
  | { id: 'key-groups' }
  /** Сколько длится каждая нота и пауза, со счётом вслух. */
  | { id: 'rhythm'; pattern: readonly RhythmNote[] }
  /** Мелодия переходит из руки в руку, вторая рука ждёт на клавишах. */
  | { id: 'hands-turns' };

export const FINGER_NAMES: Record<Finger, string> = {
  1: 'большой', 2: 'указательный', 3: 'средний', 4: 'безымянный', 5: 'мизинец',
};

import type { ReactNode } from 'react';

export interface SceneStep {
  text: string;
  /** «Так» и «Так не надо» в углу рисунка. */
  verdict?: 'right' | 'wrong';
  /** Сколько положений в шаге. Последнее понятно и без движения. */
  frames: number;
  /** Сколько держится положение, если не FRAME_MS. */
  frameMs?: number;
}

export interface Scene {
  /** Что нарисовано: для чтения вслух. */
  label: string;
  steps: readonly SceneStep[];
  draw(step: number, frame: number): ReactNode;
}

/** Рисунок всех анимаций: 16 на 9. */
export const STAGE_W = 800;
export const STAGE_H = 450;

export const FRAME_MS = 1000;
/** Шаг держится столько, чтобы успеть и посмотреть, и прочитать подпись. */
export const stepMs = ({ text, frames, frameMs = FRAME_MS }: SceneStep): number => Math.max(frames * frameMs + 1200, 1800 + text.length * 55);

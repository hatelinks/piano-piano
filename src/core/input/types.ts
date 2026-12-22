export type InputSource = 'midi' | 'screen' | 'microphone' | 'wav';

/** Единое событие для любого источника. Приходит дважды: при нажатии (off = null) и когда нота закончилась. */
export interface NoteEvent {
  /** Одинаков у нажатия и окончания одной ноты. */
  id: number;
  midi: number;
  /** Миллисекунды по общим часам (performance.now). */
  on: number;
  off: number | null;
  /** Сила 0…1. */
  velocity: number;
  /** Уверенность 0…1. MIDI и экранная клавиатура всегда дают 1. */
  confidence: number;
  source: InputSource;
}

export type NoteListener = (event: NoteEvent) => void;

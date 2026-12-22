import type { NoteTracker } from './noteTracker';
import type { NoteEvent } from './types';

/** Десятый канал: ударные. Пэды клавиатуры не должны считаться нотами. */
const DRUMS = 9;

/** Одно MIDI-сообщение → события нот. Всё незнакомое пропускаем. */
export function readMidi(data: ArrayLike<number>, time: number, tracker: NoteTracker): NoteEvent[] {
  const status = data[0] ?? 0;
  if (status < 0x80 || status >= 0xf0 || (status & 0x0f) === DRUMS) return [];
  const a = data[1] ?? 0;
  const b = data[2] ?? 0;
  switch (status & 0xf0) {
    case 0x90:
      return b > 0 ? tracker.press(a, b / 127, time) : tracker.release(a, time);
    case 0x80:
      return tracker.release(a, time);
    case 0xb0:
      if (a === 64) return tracker.setPedal(b >= 64, time);
      if (a === 120 || a === 123) return tracker.stopAll(time);
      return [];
    default:
      return [];
  }
}

import type { InputSource, NoteEvent } from './types';

let nextId = 1;

/** Собирает нажатия и отпускания в события нот. Учитывает педаль. */
export class NoteTracker {
  private readonly sounding = new Map<number, NoteEvent>();
  /** Клавиша отпущена, но ноту держит педаль. */
  private readonly sustained = new Set<number>();
  private pedal = false;

  constructor(private readonly source: InputSource) {}

  get pedalDown(): boolean {
    return this.pedal;
  }

  press(midi: number, velocity: number, time: number): NoteEvent[] {
    const out = this.end(midi, time);
    const event: NoteEvent = { id: nextId++, midi, on: time, off: null, velocity, confidence: 1, source: this.source };
    this.sounding.set(midi, event);
    return [...out, event];
  }

  release(midi: number, time: number): NoteEvent[] {
    if (!this.sounding.has(midi)) return [];
    if (this.pedal) {
      this.sustained.add(midi);
      return [];
    }
    return this.end(midi, time);
  }

  setPedal(down: boolean, time: number): NoteEvent[] {
    this.pedal = down;
    return down ? [] : [...this.sustained].flatMap((m) => this.end(m, time));
  }

  /** Отключили кабель или сменили источник: ни одна нота не должна зависнуть. */
  stopAll(time: number): NoteEvent[] {
    this.pedal = false;
    return [...this.sounding.keys()].flatMap((m) => this.end(m, time));
  }

  private end(midi: number, time: number): NoteEvent[] {
    const e = this.sounding.get(midi);
    this.sounding.delete(midi);
    this.sustained.delete(midi);
    return e ? [{ ...e, off: time }] : [];
  }
}

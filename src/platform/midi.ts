import { EventClock } from '../core/input/eventClock';
import { readMidi } from '../core/input/midiParser';
import { NoteTracker } from '../core/input/noteTracker';
import type { NoteListener } from '../core/input/types';

export type MidiProblem = 'unsupported' | 'denied' | 'failed';
export class MidiError extends Error {
  constructor(readonly problem: MidiProblem) {
    super(problem);
  }
}

export interface MidiState {
  /** Подключённые инструменты. */
  devices: string[];
  /** Тот, с которого пришла первая нота. */
  active: string | null;
  /** false: метки времени инструмента неверны, берём время прихода. */
  reliableClock: boolean;
}

/** Служебные порты, а не инструменты. */
const VIRTUAL = /midi through|iac driver|network session/i;

export class MidiConnection {
  private readonly tracker = new NoteTracker('midi');
  private clock = new EventClock();
  private activeId: string | null = null;
  onNote: NoteListener | null = null;
  onState: ((state: MidiState) => void) | null = null;

  private constructor(private readonly access: MIDIAccess) {
    access.onstatechange = () => this.refresh();
    this.refresh();
  }

  /** Доступ разрешили раньше: open не покажет вопрос браузера. */
  static async allowed(): Promise<boolean> {
    try {
      return (await navigator.permissions.query({ name: 'midi' as PermissionName })).state === 'granted';
    } catch {
      return false;
    }
  }

  static async open(): Promise<MidiConnection> {
    if (!navigator.requestMIDIAccess) throw new MidiError('unsupported');
    try {
      return new MidiConnection(await navigator.requestMIDIAccess({ sysex: false }));
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      throw new MidiError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotSupportedError' ? 'unsupported' : 'failed');
    }
  }

  get state(): MidiState {
    const inputs = this.inputs();
    return { devices: inputs.map((i) => i.name ?? 'MIDI'), active: inputs.find((i) => i.id === this.activeId)?.name ?? null, reliableClock: this.clock.reliable };
  }

  close(): void {
    this.access.onstatechange = null;
    for (const input of this.access.inputs.values()) input.onmidimessage = null;
    this.emit(this.tracker.stopAll(performance.now()));
    this.onNote = null;
    this.onState = null;
  }

  private inputs(): MIDIInput[] {
    return [...this.access.inputs.values()].filter((i) => i.state === 'connected' && !VIRTUAL.test(i.name ?? ''));
  }

  private refresh(): void {
    const inputs = this.inputs();
    for (const input of inputs) {
      input.onmidimessage = (e) => {
        if (!e.data) return;
        // Одна клавиатура по USB и Bluetooth сразу даёт два порта. Слушаем тот, что заиграл первым.
        if (this.activeId !== null && this.activeId !== input.id) return;
        const before = this.clock.reliable;
        const events = readMidi(e.data, this.clock.time(e.timeStamp, performance.now()), this.tracker);
        if (before && !this.clock.reliable) this.onState?.(this.state);
        if (events.length && this.activeId === null) {
          this.activeId = input.id;
          this.onState?.(this.state);
        }
        this.emit(events);
      };
    }
    if (this.activeId !== null && !inputs.some((i) => i.id === this.activeId)) {
      this.activeId = null;
      this.clock = new EventClock();
      this.emit(this.tracker.stopAll(performance.now()));
    }
    this.onState?.(this.state);
  }

  private emit(events: ReturnType<NoteTracker['stopAll']>): void {
    for (const e of events) this.onNote?.(e);
  }
}

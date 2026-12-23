import { StepJudge } from '../grading/stepJudge';
import type { NoteEvent } from '../input/types';
import { rangeBeats, type BarRange, type ScoreNote, type Song } from '../score/types';
import type { SongClock } from './clock';
import type { Feedback, GameSession, Hands, NoteState } from './types';

/** Ноты от этой длины считаются длинными, и у них смотрим удержание. */
const LONG_BEATS = 2;
/** Мягко: хватает половины длины. */
const HELD_PART = 0.5;

interface Options {
  hands: Hands;
  range: BarRange;
  /** Секунды от решения до звука в наушниках: на столько песня трогается позже. */
  outputDelay?: () => number;
}

/** «Жду тебя»: песня стоит на шаге, пока он не сыгран, потом сама идёт до следующего. */
export class WaitSession implements GameSession {
  readonly states: readonly NoteState[];
  private readonly steps: { beat: number; states: NoteState[] }[];
  private readonly others: readonly ScoreNote[];
  private readonly startBeat: number;
  private readonly end: number;
  private readonly outputDelay: () => number;
  private readonly down = new Map<number, { state: NoteState; time: number }>();
  private index = 0;
  private judge: StepJudge | null;
  private over = false;

  constructor(song: Song, private readonly clock: SongClock, { hands, range, outputDelay = () => 0 }: Options) {
    const { start, end } = rangeBeats(song, range);
    const inRange = song.notes.filter((n) => n.beat >= start && n.beat < end);
    const mine = inRange.filter((n) => hands === 'both' || n.hand === hands);
    this.others = inRange.filter((n) => !mine.includes(n));
    this.states = mine.map((note) => ({ note, status: 'pending', timing: null, offsetMs: null, mistakes: [], held: null }));
    this.steps = [...new Set(this.states.map((s) => s.note.beat))].map((beat) => ({ beat, states: this.states.filter((s) => s.note.beat === beat) }));
    this.startBeat = start;
    this.end = end;
    this.outputDelay = outputDelay;
    this.judge = this.nextJudge();
  }

  /** Песня идёт до первого шага и ждёт. После паузы продолжает с места. */
  begin(time: number, fromBeat = this.startBeat): void {
    this.clock.start(fromBeat, time, this.gate);
  }

  get target(): readonly NoteState[] {
    return this.steps[this.index]?.states ?? [];
  }

  get finished(): boolean {
    return this.over;
  }

  play(event: NoteEvent, time: number): Feedback | null {
    if (event.off !== null) {
      this.release(event.id, time);
      this.judge?.accept(event);
      return null;
    }
    const step = this.steps[this.index];
    if (!step || !this.judge) return null;
    // Ученик подыгрывает второй рукой по нотам: это не ошибка.
    if (!this.judge.expected.includes(event.midi) && this.others.some((n) => n.midi === event.midi && n.beat <= step.beat && step.beat < n.beat + n.beats)) return null;
    const verdict = this.judge.accept(event);
    if (verdict.state === 'wrong') {
      const note = step.states.find((s) => s.note.midi === verdict.mistake.needed)!;
      note.mistakes.push(verdict.mistake);
      return { type: 'wrong', mistake: verdict.mistake, note };
    }
    const mine = step.states.find((s) => s.note.midi === event.midi);
    if (mine && mine.note.beats >= LONG_BEATS) this.down.set(event.id, { state: mine, time });
    if (verdict.state !== 'correct') return null;
    for (const s of step.states) s.status = 'hit';
    this.index++;
    this.judge = this.nextJudge();
    this.clock.start(step.beat, time + this.outputDelay(), this.gate);
    return { type: 'hit', notes: step.states, timing: null };
  }

  advance(time: number): Feedback[] {
    if (!this.judge && this.clock.playing && this.clock.beatAt(time) >= this.end) {
      for (const id of [...this.down.keys()]) this.release(id, time);
      this.over = true;
    }
    return [];
  }

  private release(id: number, time: number): void {
    const d = this.down.get(id);
    if (!d) return;
    this.down.delete(id);
    d.state.held = time - d.time >= d.state.note.beats * this.clock.beatSeconds * HELD_PART;
  }

  private get gate(): number {
    return this.steps[this.index]?.beat ?? this.end;
  }

  private nextJudge(): StepJudge | null {
    const step = this.steps[this.index];
    return step ? new StepJudge(step.states.map((s) => s.note.midi)) : null;
  }
}

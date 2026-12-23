import { kindOf, nearest, type Mistake } from '../grading/stepJudge';
import type { NoteEvent } from '../input/types';
import { rangeBeats, type Song } from '../score/types';
import type { SongClock } from './clock';
import type { Feedback, GameSession, Hands, Loop, NoteState, Strictness, Timing } from './types';

export interface TempoRules {
  /** На столько раньше или позже ноты нажатие ещё «вовремя». Миллисекунды. */
  onTime: number;
  /** Дальше этого нажатие к ноте не относится. Миллисекунды. */
  reach: number;
  /** Какую долю длинной ноты нужно держать. */
  hold: number;
}

/**
 * Допуски в настоящем времени: на медленной скорости они те же, а ноты стоят реже.
 * Они широкие нарочно: время пути нажатия по Bluetooth не измерено, и верная игра не должна стать ошибкой.
 */
export const TEMPO_RULES: Record<Strictness, TempoRules> = {
  soft: { onTime: 220, reach: 500, hold: 0.5 },
  normal: { onTime: 150, reach: 400, hold: 0.7 },
  strict: { onTime: 90, reach: 300, hold: 0.85 },
};

/** Удержание проверяется у нот от половинной. */
export const LONG_BEATS = 2;
/** Отпустить можно на столько раньше нужного. Секунды. */
const HOLD_SLACK = 0.08;
/** Ниже этой уверенности нажатие «не расслышано» и ошибкой не считается. */
const MIN_CONFIDENCE = 0.5;

export interface TempoOptions {
  hands: Hands;
  strictness: Strictness;
  /** null: вся песня. */
  range: Loop;
}

/**
 * Режим «В темпе» для одного прохода: песня идёт сама, нажатия сверяются с нотами по общим часам.
 * Скорость, паузу и отсчёт ведут часы, поэтому время ноты каждый раз спрашиваем у них.
 * Новый круг цикла: новый проход.
 */
export class TempoSession implements GameSession {
  readonly states: readonly NoteState[];
  readonly rules: TempoRules;
  /** Ноты, которые играет приложение: другая рука и сопровождение. Сыграть их самому не ошибка. */
  private readonly others: readonly { midi: number; beat: number }[];
  /** Длинные ноты, которые сейчас держат: по id нажатия. */
  private readonly holding = new Map<number, { state: NoteState; pressed: number }>();
  /** Все ноты до этой уже сыграны или пропущены. */
  private first = 0;

  constructor(song: Song, private readonly clock: SongClock, { hands, strictness, range }: TempoOptions) {
    this.rules = TEMPO_RULES[strictness];
    const { start, end } = range ? rangeBeats(song, range) : { start: 0, end: Infinity };
    const mine = song.notes.filter((n) => (hands === 'both' || n.hand === hands) && n.beat >= start && n.beat < end);
    this.states = [...mine]
      .sort((a, b) => a.beat - b.beat || a.midi - b.midi)
      .map((note) => ({ note, status: 'pending', timing: null, offsetMs: null, mistakes: [], held: null }));
    this.others = [...song.notes.filter((n) => hands !== 'both' && n.hand !== hands), ...song.backing];
  }

  get target(): readonly NoteState[] {
    const next = this.states.find((s) => s.status === 'pending');
    return next ? this.states.filter((s) => s.status === 'pending' && s.note.beat === next.note.beat) : [];
  }

  get finished(): boolean {
    return this.holding.size === 0 && this.states.every((s) => s.status !== 'pending');
  }

  play(event: NoteEvent, time: number): Feedback | null {
    if (event.off !== null) {
      this.release(event.id, time);
      return null;
    }
    // На паузе песня стоит: сверять не с чем.
    if (!this.clock.playing) return null;
    const reach = this.rules.reach / 1000;
    const { midi } = event;

    // Та же клавиша: нажатие относится к ближайшей такой ноте, сыгранной или нет.
    // Так повтор уже сыгранной ноты не забирает следующую такую же.
    // До сыгранной ноты берём большее из двух расстояний: от её места и от её настоящего нажатия.
    // Так тот, кто ровно спешит или опаздывает, не теряет ноты.
    const same = this.closest(this.states.filter((s) => s.note.midi === midi && s.status !== 'missed'), time, Infinity, (s) => (s.offsetMs ?? 0) / 1000);
    if (same && Math.abs(same.offset) <= reach) {
      const { state, offset } = same;
      if (state.status === 'hit') return null;
      const offsetMs = Math.round(offset * 1000);
      const timing: Timing = offsetMs < -this.rules.onTime ? 'early' : offsetMs > this.rules.onTime ? 'late' : 'onTime';
      state.status = 'hit';
      state.timing = timing;
      state.offsetMs = offsetMs;
      if (state.note.beats >= LONG_BEATS) this.holding.set(event.id, { state, pressed: time });
      return { type: 'hit', notes: [state], timing };
    }

    if (this.closest(this.others.filter((n) => n.midi === midi).map((note) => ({ note })), time, reach)) return null;
    if (event.confidence < MIN_CONFIDENCE) return null;

    // Ошибку записываем в ноту, которую сейчас ждём. Если рядом ждать нечего, в ближайшую по времени.
    const owner = this.closest(this.states.filter((s) => s.status === 'pending'), time, reach) ?? this.closest(this.states, time);
    if (!owner) return null;
    const chord = this.states.filter((s) => s.note.beat === owner.state.note.beat && s.status === owner.state.status);
    const needed = nearest(midi, chord.map((s) => s.note.midi));
    // Верная клавиша далеко от своей ноты: это не «не та нота». Саму ноту отметит пропуск.
    if (needed === midi) return null;
    const note = chord.find((s) => s.note.midi === needed)!;
    const mistake: Mistake = { played: midi, needed, kind: kindOf(midi, needed) };
    note.mistakes.push(mistake);
    return { type: 'wrong', mistake, note };
  }

  advance(time: number): Feedback[] {
    if (!this.clock.playing) return [];
    const out: Feedback[] = [];
    for (let i = this.first; i < this.states.length; i++) {
      const state = this.states[i]!;
      const due = this.clock.timeOf(state.note.beat);
      if (due === null || time <= due + this.rules.reach / 1000) break;
      if (state.status !== 'pending') continue;
      state.status = 'missed';
      const last = out.at(-1);
      if (last?.type === 'missed' && last.notes[0]!.note.beat === state.note.beat) last.notes.push(state);
      else out.push({ type: 'missed', notes: [state] });
    }
    while (this.first < this.states.length && this.states[this.first]!.status !== 'pending') this.first++;
    for (const [id, { state }] of this.holding) {
      const end = this.clock.timeOf(state.note.beat + state.note.beats * this.rules.hold);
      if (end === null || time < end) continue;
      state.held = true;
      this.holding.delete(id);
    }
    return out;
  }

  private release(id: number, time: number): void {
    const hold = this.holding.get(id);
    if (!hold) return;
    this.holding.delete(id);
    const { note } = hold.state;
    const beats = note.beats * this.rules.hold;
    const end = this.clock.timeOf(note.beat + beats);
    // Отпустил на паузе: не оцениваем.
    if (end === null) return;
    // Нажал раньше и держал нужное время: тоже додержано.
    hold.state.held = time >= end - HOLD_SLACK || time - hold.pressed >= beats * this.clock.beatSeconds - HOLD_SLACK;
  }

  /** Ближайшая по времени нота; из равных та, что раньше. offset больше нуля: нажатие позже ноты. pressed: насколько позже ноты её уже нажали. */
  private closest<T extends { note: { beat: number } }>(items: readonly T[], time: number, reach = Infinity, pressed: (item: T) => number = () => 0): { state: T; offset: number } | null {
    let best: { state: T; offset: number } | null = null;
    for (const state of items) {
      const due = this.clock.timeOf(state.note.beat);
      if (due === null) continue;
      const fromNote = time - due;
      const fromPress = fromNote - pressed(state);
      const offset = Math.abs(fromPress) > Math.abs(fromNote) ? fromPress : fromNote;
      if (Math.abs(offset) <= reach && (!best || Math.abs(offset) < Math.abs(best.offset))) best = { state, offset };
    }
    return best;
  }
}

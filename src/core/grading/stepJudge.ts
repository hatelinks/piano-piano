import { nameBoth } from '../pitch';
import type { NoteEvent } from '../input/types';

export type MistakeKind = 'octave' | 'neighbour' | 'other';

export interface Mistake {
  played: number;
  /** Ближайшая из нужных нот, которой не хватает. */
  needed: number;
  kind: MistakeKind;
}

export type Verdict =
  | { state: 'waiting'; missing: number[] }
  | { state: 'wrong'; mistake: Mistake; missing: number[] }
  | { state: 'correct' };

/** Ноты аккорда можно взять не строго вместе. */
const CHORD_WINDOW_MS = 600;

/** Режим «Жду тебя» для одного шага: ждёт нужную ноту или весь аккорд. */
export class StepJudge {
  /** Когда взята нужная нота и звучит ли она ещё. */
  private readonly hits = new Map<number, { on: number; held: boolean }>();
  private last: Verdict;

  constructor(readonly expected: readonly number[], private readonly chordWindow = CHORD_WINDOW_MS) {
    if (!expected.length) throw new Error('Шаг без нот');
    this.last = { state: 'waiting', missing: [...expected] };
  }

  get verdict(): Verdict {
    return this.last;
  }

  accept(event: NoteEvent): Verdict {
    if (this.last.state === 'correct') return this.last;
    if (event.off !== null) {
      const hit = this.hits.get(event.midi);
      if (hit && hit.on === event.on) hit.held = false;
      return this.last;
    }
    if (!this.expected.includes(event.midi)) {
      const missing = this.missing(event.on);
      const needed = nearest(event.midi, missing.length ? missing : this.expected);
      return (this.last = { state: 'wrong', mistake: { played: event.midi, needed, kind: kindOf(event.midi, needed) }, missing });
    }
    this.hits.set(event.midi, { on: event.on, held: true });
    const missing = this.missing(event.on);
    return (this.last = missing.length ? { state: 'waiting', missing } : { state: 'correct' });
  }

  /** Нота аккорда засчитана, пока клавиша нажата или пока не прошло окно. */
  private missing(now: number): number[] {
    return this.expected.filter((m) => {
      const hit = this.hits.get(m);
      return !hit || (!hit.held && now - hit.on > this.chordWindow);
    });
  }
}

export const nearest = (played: number, options: readonly number[]): number => {
  // Та же нота в другой октаве объясняет ошибку лучше, чем просто близкая клавиша.
  const same = options.filter((m) => (m - played) % 12 === 0);
  return (same.length ? same : [...options]).sort((a, b) => Math.abs(a - played) - Math.abs(b - played))[0]!;
};

export const kindOf = (played: number, needed: number): MistakeKind => {
  const d = Math.abs(played - needed);
  return d > 0 && d % 12 === 0 ? 'octave' : d <= 2 ? 'neighbour' : 'other';
};

/** «Нужна Фа (F), ты нажал Соль (G)» */
export function explain({ played, needed, kind }: Mistake): string {
  if (kind === 'octave') return `Нужна ${nameBoth(needed)} октавой ${played > needed ? 'ниже' : 'выше'}`;
  return `Нужна ${nameBoth(needed)}, ты нажал ${nameBoth(played)}`;
}

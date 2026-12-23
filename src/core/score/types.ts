export type Hand = 'right' | 'left';
/** Чья нота: рука ученика или сопровождение, которое всегда играет приложение. */
export type Part = Hand | 'backing';

interface Sounding {
  midi: number;
  /** Начало в четвертях от начала песни, с нуля. */
  beat: number;
  /** Длина в четвертях: 1 четверть, 0.5 восьмая, 1.5 четверть с точкой. */
  beats: number;
}

/** Нота партии руки: её видно на экране. */
export interface ScoreNote extends Sounding {
  /** Уникален в песне. */
  id: string;
  hand: Hand;
  /** Палец 1–5. */
  finger: number;
}

/** Нота сопровождения: её только слышно. */
export interface BackingNote extends Sounding {
  /** Сила 0…1. */
  velocity: number;
}

export interface Song {
  id: string;
  title: string;
  author: string;
  /** Откуда мелодия и кто сделал аранжировку. */
  source: string;
  /** Четвертей в минуту при скорости 100%. */
  bpm: number;
  /** Четвертей в такте. */
  beatsPerBar: number;
  bars: number;
  /** По времени, при равном времени от нижней ноты к верхней. */
  notes: readonly ScoreNote[];
  backing: readonly BackingNote[];
}

/** Такты с первого, оба конца входят. */
export interface BarRange { from: number; to: number }

export const barOf = (song: Song, beat: number): number => Math.floor(beat / song.beatsPerBar) + 1;
export const rangeBeats = (song: Song, r: BarRange): { start: number; end: number } => ({ start: (r.from - 1) * song.beatsPerBar, end: r.to * song.beatsPerBar });

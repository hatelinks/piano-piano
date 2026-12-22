import type { SpectrumPair } from './spectra';

/** Общий вид обоих подходов: насколько вероятно, что нота взята именно этой атакой. */
export interface NoteScorer {
  readonly name: string;
  /** Вероятности 0…1 для запрошенных нот. */
  score(pair: SpectrumPair, checkpoint: number, midis: readonly number[]): Float32Array;
}

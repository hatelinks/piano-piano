import { FEATURE_COUNT, LogSpectra } from './features';
import type { NoteScorer } from './scorer';
import type { SpectrumPair } from './spectra';

export interface NetLayer {
  inputs: number;
  outputs: number;
  /** Веса построчно: outputs × inputs. */
  weights: ArrayLike<number>;
  bias: ArrayLike<number>;
}
/** Одна маленькая сеть на каждый момент решения. */
export type NetWeights = NetLayer[][];

/** Подход B: компактная нейросеть, одинаковая для всех высот. */
export class NetScorer implements NoteScorer {
  readonly name = 'нейросеть';
  private readonly input = new Float32Array(FEATURE_COUNT);

  constructor(private readonly nets: NetWeights, public a4 = 440) {
    for (const net of nets) {
      if (net[0]!.inputs !== FEATURE_COUNT) throw new Error('Веса сети не подходят к признакам');
    }
  }

  score(pair: SpectrumPair, checkpoint: number, midis: readonly number[]): Float32Array {
    const spectra = new LogSpectra(pair, this.a4);
    const net = this.nets[checkpoint]!;
    return Float32Array.from(midis, (midi) => {
      spectra.features(midi, this.input);
      return forward(net, this.input);
    });
  }
}

function forward(net: NetLayer[], input: Float32Array): number {
  let x: Float32Array = input;
  for (let l = 0; l < net.length; l++) {
    const { inputs, outputs, weights, bias } = net[l]!;
    const y = new Float32Array(outputs);
    for (let o = 0; o < outputs; o++) {
      let sum = bias[o]!;
      const row = o * inputs;
      for (let i = 0; i < inputs; i++) sum += weights[row + i]! * x[i]!;
      y[o] = l < net.length - 1 ? Math.max(0, sum) : sum;
    }
    x = y;
  }
  return 1 / (1 + Math.exp(-x[0]!));
}

import { Fft, hann } from '../dsp/fft';
import type { SampleRing } from '../dsp/ring';

/** Моменты после атаки, в которые принимается решение, в секундах. */
export const CHECKPOINTS = [0.06, 0.1, 0.16, 0.24] as const;
/** Окно «после» начинается чуть раньше атаки. */
const LEAD_SEC = 0.004;
/** Окно «до» заканчивается с запасом перед атакой. */
const GAP_SEC = 0.012;
export const MAX_HZ = 8000;

export interface SpectrumPair {
  /** Линейные модули спектра после и до атаки, одинаковый масштаб. */
  post: Float32Array;
  pre: Float32Array;
  hzPerBin: number;
}

/** Считает спектры до и после атаки окнами одинаковой длины. */
export class SpectrumAnalyser {
  private readonly plans: { length: number; win: Float32Array; fft: Fft; bins: number }[];

  constructor(readonly sampleRate: number) {
    this.plans = CHECKPOINTS.map((d) => {
      const length = Math.round((d + LEAD_SEC) * sampleRate);
      const size = 2 ** Math.ceil(Math.log2(length * 1.5));
      const bins = Math.min(size / 2, Math.ceil((MAX_HZ * size) / sampleRate) + 2);
      return { length, win: hann(length), fft: new Fft(size), bins };
    });
  }

  /** Сколько отсчётов должно накопиться, чтобы решить на шаге index. */
  readyAt(onset: number, index: number): number {
    return onset - Math.round(LEAD_SEC * this.sampleRate) + this.plans[index]!.length;
  }

  analyse(ring: SampleRing, onset: number, index: number): SpectrumPair {
    const plan = this.plans[index]!;
    const start = onset - Math.round(LEAD_SEC * this.sampleRate);
    const preStart = onset - Math.round(GAP_SEC * this.sampleRate) - plan.length;
    return {
      post: this.window(ring, start, plan),
      pre: this.window(ring, preStart, plan),
      hzPerBin: this.sampleRate / plan.fft.size,
    };
  }

  private window(ring: SampleRing, start: number, plan: (typeof this.plans)[number]): Float32Array {
    const chunk = new Float32Array(plan.length);
    ring.read(start, chunk);
    const padded = new Float32Array(plan.fft.size);
    for (let i = 0; i < chunk.length; i++) padded[i] = chunk[i]! * plan.win[i]!;
    const mags = new Float32Array(plan.bins);
    plan.fft.magnitudes(padded, mags);
    const scale = 4 / plan.length;
    for (let i = 0; i < mags.length; i++) mags[i] = mags[i]! * scale;
    return mags;
  }
}

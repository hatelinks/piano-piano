import { midiToHz } from '../pitch';
import { MAX_HZ, type SpectrumPair } from './spectra';

const HARMONICS = 10;
const OFFSETS = [-1, -0.5, 0, 0.5, 1];
/** Места, где энергия выдаёт другую ноту: октава и квинта ниже и т. п. */
const RIVALS = [1 / 2, 3 / 2, 5 / 2, 7 / 2, 1 / 3, 2 / 3, 4 / 3, 5 / 3, 1 / 4, 3 / 4, 5 / 4];
const FLOOR_DB = 60;
export const FEATURE_COUNT = (HARMONICS * OFFSETS.length + RIVALS.length) * 2 + 2;

/** Спектры в децибелах относительно самого громкого места после атаки: 0…1. */
export class LogSpectra {
  private readonly post: Float32Array;
  private readonly pre: Float32Array;

  constructor(private readonly pair: SpectrumPair, readonly a4: number) {
    let peak = 1e-7;
    const from = Math.floor(60 / pair.hzPerBin);
    for (let i = from; i < pair.post.length; i++) if (pair.post[i]! > peak) peak = pair.post[i]!;
    const convert = (mags: Float32Array): Float32Array => {
      const out = new Float32Array(mags.length);
      for (let i = 0; i < mags.length; i++) {
        const db = 20 * Math.log10(mags[i]! / peak + 1e-9);
        out[i] = Math.min(1.2, Math.max(0, 1 + db / FLOOR_DB));
      }
      return out;
    };
    this.post = convert(pair.post);
    this.pre = convert(pair.pre);
  }

  private at(spec: Float32Array, hz: number): number {
    if (hz >= MAX_HZ || hz < 20) return 0;
    const x = hz / this.pair.hzPerBin;
    const i = Math.floor(x);
    const f = x - i;
    return (spec[i] ?? 0) * (1 - f) + (spec[i + 1] ?? 0) * f;
  }

  /** Признаки одной ноты: её гармоники и соседи до и после атаки. */
  features(midi: number, out: Float32Array, offset = 0): void {
    const f0 = midiToHz(midi, this.a4);
    let k = offset;
    for (let h = 1; h <= HARMONICS; h++) {
      for (const semis of OFFSETS) {
        const hz = f0 * h * 2 ** (semis / 12);
        out[k++] = this.at(this.post, hz);
        out[k++] = this.at(this.pre, hz);
      }
    }
    for (const r of RIVALS) {
      out[k++] = this.at(this.post, f0 * r);
      out[k++] = this.at(this.pre, f0 * r);
    }
    out[k++] = (midi - 60) / 24;
    out[k] = ((midi - 60) / 24) ** 2;
  }
}

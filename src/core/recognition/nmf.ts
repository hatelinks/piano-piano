import { midiToHz } from '../pitch';
import type { NoteScorer } from './scorer';
import { CHECKPOINTS, MAX_HZ, type SpectrumPair } from './spectra';

export const LOW_MIDI = 33;
export const HIGH_MIDI = 90;
const STEPS = 3; // точек на полутон
const FIRST = LOW_MIDI - 1;
const LAST = 120;
const POINTS = (LAST - FIRST) * STEPS;
const PARTIALS = 12;
const ITERATIONS = 40;

/** Громкость гармоник инструмента, снятая при калибровке: нота → амплитуды 1…PARTIALS. */
export type Timbre = { midi: number; partials: number[] }[];

/** Подход A: разложение спектра по гармоническим шаблонам (NMF с неизменным словарём). */
export class NmfScorer implements NoteScorer {
  readonly name = 'NMF';
  private readonly templates: Float32Array[][];

  constructor(public a4 = 440, private readonly timbre: Timbre = []) {
    this.templates = CHECKPOINTS.map((d) => {
      const out: Float32Array[] = [];
      for (let m = LOW_MIDI; m <= HIGH_MIDI; m++) out.push(this.template(m, d));
      return out;
    });
  }

  private partialsFor(midi: number): number[] {
    const known = this.timbre;
    if (!known.length) return Array.from({ length: PARTIALS }, (_, i) => 0.65 ** i);
    const above = known.find((k) => k.midi >= midi) ?? known[known.length - 1]!;
    const below = [...known].reverse().find((k) => k.midi <= midi) ?? known[0]!;
    const f = above.midi === below.midi ? 0 : (midi - below.midi) / (above.midi - below.midi);
    return above.partials.map((a, i) => a * f + below.partials[i]! * (1 - f));
  }

  private template(midi: number, duration: number): Float32Array {
    const t = new Float32Array(POINTS);
    const f0 = midiToHz(midi);
    const width = 1.9 / duration; // полуширина главного лепестка окна, Гц
    const partials = this.partialsFor(midi);
    for (let p = 0; p < POINTS; p++) {
      const hz = midiToHz(FIRST + p / STEPS);
      if (hz > MAX_HZ) break;
      for (let h = 1; h <= PARTIALS; h++) {
        const x = (hz - f0 * h) / Math.max(width, f0 * h * 0.012);
        if (Math.abs(x) < 1) t[p] = Math.max(t[p]!, partials[h - 1]! * Math.cos((Math.PI * x) / 2) ** 2);
      }
    }
    let sum = 1e-9;
    for (const v of t) sum += v;
    return t.map((v) => v / sum);
  }

  private project(mags: Float32Array, hzPerBin: number): Float32Array {
    const out = new Float32Array(POINTS);
    for (let p = 0; p < POINTS; p++) {
      const hz = midiToHz(FIRST + p / STEPS, this.a4);
      if (hz > MAX_HZ) break;
      const x = hz / hzPerBin;
      const i = Math.floor(x);
      out[p] = (mags[i] ?? 0) * (1 - (x - i)) + (mags[i + 1] ?? 0) * (x - i);
    }
    return out;
  }

  score(pair: SpectrumPair, checkpoint: number, midis: readonly number[]): Float32Array {
    const post = this.project(pair.post, pair.hzPerBin);
    const pre = this.project(pair.pre, pair.hzPerBin);
    const target = post.map((v, i) => Math.sqrt(Math.max(0, v - 0.9 * pre[i]!)));
    const templates = this.templates[checkpoint]!;
    const count = templates.length;
    const gains = new Float32Array(count).fill(1);
    let total = 1e-9;
    for (const v of target) total += v;
    gains.fill(total / count);
    const model = new Float32Array(POINTS);
    for (let it = 0; it < ITERATIONS; it++) {
      model.fill(1e-7);
      for (let n = 0; n < count; n++) {
        const g = gains[n]!;
        if (g < total * 1e-5) continue;
        const t = templates[n]!;
        for (let p = 0; p < POINTS; p++) model[p]! += g * t[p]!;
      }
      for (let n = 0; n < count; n++) {
        if (gains[n]! < total * 1e-5) continue;
        const t = templates[n]!;
        let up = 0;
        for (let p = 0; p < POINTS; p++) if (t[p]! > 0) up += (t[p]! * target[p]!) / model[p]!;
        gains[n]! *= up;
      }
    }
    let peak = 1e-9;
    for (const g of gains) if (g > peak) peak = g;
    // Нет прироста энергии: нет и новой ноты.
    let gained = 0;
    let all = 1e-9;
    for (let p = 0; p < POINTS; p++) {
      gained += target[p]! ** 2;
      all += post[p]!;
    }
    const fresh = Math.min(1, (gained / all) * 2.5);
    return Float32Array.from(midis, (m) => {
      const g = gains[m - LOW_MIDI];
      return g === undefined ? 0 : (g / peak) * fresh;
    });
  }
}

/** Снимает громкость гармоник одной ноты для калибровки. */
export function measurePartials(pair: SpectrumPair, midi: number, a4: number): number[] {
  const f0 = midiToHz(midi, a4);
  const amps = Array.from({ length: PARTIALS }, (_, i) => {
    const centre = (f0 * (i + 1)) / pair.hzPerBin;
    let peak = 0;
    for (let b = Math.floor(centre * 0.985); b <= Math.ceil(centre * 1.02); b++) peak = Math.max(peak, pair.post[b] ?? 0);
    return Math.sqrt(peak);
  });
  const top = Math.max(...amps, 1e-9);
  return amps.map((a) => a / top);
}

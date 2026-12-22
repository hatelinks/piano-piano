import { midiToHz } from '../pitch';
import type { SpectrumPair } from './spectra';

/** Отклонение ноты от строя A4=440 в центах по первым гармоникам, либо null. */
export function measureCents(pair: SpectrumPair, midi: number): number | null {
  const found: { cents: number; weight: number }[] = [];
  for (let h = 1; h <= 4; h++) {
    const ideal = midiToHz(midi) * h;
    const from = Math.floor((ideal * 2 ** (-60 / 1200)) / pair.hzPerBin);
    const to = Math.ceil((ideal * 2 ** (60 / 1200)) / pair.hzPerBin);
    let best = from;
    for (let b = from; b <= to; b++) if ((pair.post[b] ?? 0) > (pair.post[best] ?? 0)) best = b;
    if (best <= from || best >= to) continue;
    const l = Math.log(pair.post[best - 1]! + 1e-9);
    const c = Math.log(pair.post[best]! + 1e-9);
    const r = Math.log(pair.post[best + 1]! + 1e-9);
    const shift = (l - r) / (2 * (l - 2 * c + r) || 1);
    found.push({ cents: 1200 * Math.log2(((best + shift) * pair.hzPerBin) / ideal), weight: pair.post[best]! });
  }
  const total = found.reduce((s, f) => s + f.weight, 0);
  return total > 1e-6 ? found.reduce((s, f) => s + f.cents * f.weight, 0) / total : null;
}

/** Общий строй по нескольким нотам: медиана устойчива к одной неудачной. */
export function a4FromCents(cents: readonly number[]): number {
  const s = [...cents].sort((a, b) => a - b);
  if (!s.length) return 440;
  const mid = s.length >> 1;
  const median = s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
  return 440 * 2 ** (median / 1200);
}

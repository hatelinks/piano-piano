/** Быстрое преобразование Фурье для вещественного сигнала; размер: степень двойки. */
export class Fft {
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  private readonly rev: Uint32Array;
  private readonly re: Float64Array;
  private readonly im: Float64Array;

  constructor(readonly size: number) {
    if (size < 4 || (size & (size - 1)) !== 0) throw new Error(`Размер FFT должен быть степенью двойки: ${size}`);
    // Вещественный сигнал длины N считаем как комплексный длины N/2.
    const half = size / 2;
    this.cos = new Float64Array(half);
    this.sin = new Float64Array(half);
    for (let i = 0; i < half; i++) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / size);
      this.sin[i] = Math.sin((2 * Math.PI * i) / size);
    }
    const bits = Math.log2(half);
    this.rev = new Uint32Array(half);
    for (let i = 0; i < half; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
      this.rev[i] = r;
    }
    this.re = new Float64Array(half);
    this.im = new Float64Array(half);
  }

  /** Записывает в out модули спектра для бинов 0…out.length-1. */
  magnitudes(input: ArrayLike<number>, out: Float32Array): void {
    const { re, im, cos, sin, rev, size } = this;
    const half = size / 2;
    for (let i = 0; i < half; i++) {
      const j = rev[i]!;
      re[i] = input[2 * j]!;
      im[i] = input[2 * j + 1]!;
    }
    for (let len = 2; len <= half; len <<= 1) {
      const h = len >> 1;
      const step = size / len;
      for (let i = 0; i < half; i += len) {
        for (let k = 0; k < h; k++) {
          const c = cos[k * step]!;
          const s = sin[k * step]!;
          const a = i + k;
          const b = a + h;
          const xr = re[b]! * c + im[b]! * s;
          const xi = im[b]! * c - re[b]! * s;
          re[b] = re[a]! - xr;
          im[b] = im[a]! - xi;
          re[a] = re[a]! + xr;
          im[a] = im[a]! + xi;
        }
      }
    }
    const n = Math.min(out.length, half);
    for (let k = 0; k < n; k++) {
      const m = (half - k) % half;
      const er = (re[k]! + re[m]!) / 2;
      const ei = (im[k]! - im[m]!) / 2;
      const or = (im[k]! + im[m]!) / 2;
      const oi = (re[m]! - re[k]!) / 2;
      const c = cos[k]!;
      const s = sin[k]!;
      const xr = er + or * c + oi * s;
      const xi = ei + oi * c - or * s;
      out[k] = Math.sqrt(xr * xr + xi * xi);
    }
  }
}

export function hann(length: number): Float32Array {
  const w = new Float32Array(length);
  for (let i = 0; i < length; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / length);
  return w;
}

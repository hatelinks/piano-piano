import { Fft, hann } from '../dsp/fft';

export interface Onset {
  /** Начало атаки, абсолютный номер отсчёта. */
  sample: number;
  /** Во сколько раз поток спектра выше порога. */
  strength: number;
}

const FRAME_SEC = 0.0215;
const HOP_SEC = 0.0054;
const BANDS = 72;
const LOW_HZ = 55;
const HIGH_HZ = 7000;
/** Сравниваем с кадром на это число шагов раньше. */
const LAG = 3;
const HISTORY = 60;
/** Порог низкий намеренно: лишнюю атаку без новой ноты отсеет проверка нот. */
const BASE = 0.03;
const MULT = 1.5;
const REFRACTORY_SEC = 0.03;

/**
 * Потоковый детектор атаки: рост логарифмической энергии по полосам.
 * Порог подстраивается под недавний фон.
 */
export class OnsetDetector {
  private readonly frame: number;
  readonly hop: number;
  private readonly fft: Fft;
  private readonly win: Float32Array;
  private readonly buf: Float32Array;
  private readonly padded: Float32Array;
  private readonly mags: Float32Array;
  private readonly edges: number[] = [];
  private readonly past: Float32Array[] = [];
  private readonly flux: number[] = [];
  private filled = 0;
  private position = 0;
  private lastOnset = -Infinity;
  private armed = true;
  /** Модуль, ниже которого полоса считается шумом. Задаёт калибровка. */
  noiseFloor = 3e-4;

  constructor(private readonly sampleRate: number, private readonly sensitivity = 1) {
    this.frame = Math.round(FRAME_SEC * sampleRate);
    this.hop = Math.round(HOP_SEC * sampleRate);
    const size = 2 ** Math.ceil(Math.log2(this.frame));
    this.fft = new Fft(size);
    this.win = hann(this.frame);
    this.buf = new Float32Array(this.frame);
    this.padded = new Float32Array(size);
    const maxBin = Math.min(size / 2, Math.ceil((HIGH_HZ * size) / sampleRate) + 1);
    this.mags = new Float32Array(maxBin);
    let last = Math.max(1, Math.floor((LOW_HZ * size) / sampleRate));
    this.edges.push(last);
    for (let b = 1; b <= BANDS; b++) {
      const hz = LOW_HZ * (HIGH_HZ / LOW_HZ) ** (b / BANDS);
      const bin = Math.min(maxBin, Math.round((hz * size) / sampleRate));
      if (bin > last) {
        this.edges.push(bin);
        last = bin;
      }
    }
  }

  push(block: Float32Array): Onset[] {
    const found: Onset[] = [];
    let i = 0;
    while (i < block.length) {
      const n = Math.min(this.frame - this.filled, block.length - i);
      this.buf.set(block.subarray(i, i + n), this.filled);
      this.filled += n;
      this.position += n;
      i += n;
      if (this.filled === this.frame) {
        const onset = this.analyse();
        if (onset) found.push(onset);
        this.buf.copyWithin(0, this.hop);
        this.filled = this.frame - this.hop;
      }
    }
    return found;
  }

  private analyse(): Onset | null {
    for (let i = 0; i < this.frame; i++) this.padded[i] = this.buf[i]! * this.win[i]!;
    this.fft.magnitudes(this.padded, this.mags);
    const scale = 4 / this.frame;
    const bands = new Float32Array(this.edges.length - 1);
    for (let b = 0; b < bands.length; b++) {
      let peak = 0;
      for (let k = this.edges[b]!; k < this.edges[b + 1]!; k++) if (this.mags[k]! > peak) peak = this.mags[k]!;
      bands[b] = Math.log(1 + (peak * scale) / this.noiseFloor);
    }
    let flux = 0;
    const ref = this.past.length >= LAG ? this.past[this.past.length - LAG]! : null;
    if (ref) {
      for (let b = 0; b < bands.length; b++) {
        // Максимум по соседним полосам гасит ложные срабатывания от вибрато и биений.
        const before = Math.max(ref[b]!, ref[b - 1] ?? 0, ref[b + 1] ?? 0);
        const rise = bands[b]! - before;
        if (rise > 0) flux += rise;
      }
      flux /= bands.length;
    }
    this.past.push(bands);
    if (this.past.length > LAG + 1) this.past.shift();

    const sorted = [...this.flux].sort((a, b) => a - b);
    const median = sorted.length ? sorted[sorted.length >> 1]! : 0;
    const threshold = (BASE + MULT * median) / this.sensitivity;
    this.flux.push(flux);
    if (this.flux.length > HISTORY) this.flux.shift();

    if (flux < threshold * 0.6) this.armed = true;
    // Вторая атака внутри ещё не спавшей первой: резкий новый рост.
    const previous = this.flux[this.flux.length - 2] ?? 0;
    const again = flux > previous * 1.6 && flux > threshold * 1.5;
    const farEnough = this.position - this.lastOnset > REFRACTORY_SEC * this.sampleRate;
    if (flux > threshold && farEnough && (this.armed || again) && this.past.length > LAG) {
      this.armed = false;
      this.lastOnset = this.position;
      return { sample: Math.max(0, this.position - Math.round(1.6 * this.hop)), strength: flux / threshold };
    }
    return null;
  }
}

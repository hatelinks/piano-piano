/** Кольцевой буфер звука с абсолютной нумерацией отсчётов. */
export class SampleRing {
  private readonly data: Float32Array;
  private total = 0;

  constructor(readonly capacity: number) {
    this.data = new Float32Array(capacity);
  }

  /** Сколько отсчётов записано с начала. */
  get end(): number {
    return this.total;
  }

  push(block: Float32Array): void {
    const n = this.capacity;
    for (let i = 0; i < block.length; i++) this.data[(this.total + i) % n] = block[i]!;
    this.total += block.length;
  }

  /** Копирует [start, start + out.length). Чего нет в буфере, заполняет нулями. */
  read(start: number, out: Float32Array): void {
    const n = this.capacity;
    const oldest = Math.max(0, this.total - n);
    for (let i = 0; i < out.length; i++) {
      const p = start + i;
      out[i] = p >= oldest && p < this.total ? this.data[p % n]! : 0;
    }
  }
}

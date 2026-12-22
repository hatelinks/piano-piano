// Захват звука без обработки: отдаёт блоки по 1024 отсчёта и номер первого отсчёта блока.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(1024);
    this.filled = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input.length) return true;
    const channels = input.length;
    const n = input[0].length;
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let c = 0; c < channels; c++) s += input[c][i];
      this.block[this.filled++] = s / channels;
      if (this.filled === this.block.length) {
        this.port.postMessage({ samples: this.block, frame: currentFrame + i + 1 - this.block.length }, [this.block.buffer]);
        this.block = new Float32Array(1024);
        this.filled = 0;
      }
    }
    return true;
  }
}
registerProcessor('capture', Capture);

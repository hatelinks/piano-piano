import { midiToHz } from '../core/pitch';

/** Временный простой звук, пока нет сэмплов рояля: у клавиатуры может не быть своего динамика. */
export class Tone {
  private readonly context = new AudioContext({ latencyHint: 'interactive' });
  private readonly out: DynamicsCompressorNode;
  private readonly voices = new Map<number, GainNode>();

  constructor() {
    this.out = this.context.createDynamicsCompressor();
    this.out.connect(this.context.destination);
    void this.context.resume();
  }

  start(id: number, midi: number, velocity: number): void {
    const now = this.context.currentTime;
    const hz = midiToHz(midi);
    const gain = this.context.createGain();
    const peak = 0.05 + 0.3 * velocity;
    const length = Math.max(0.8, 4 - (midi - 48) * 0.05);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + length);
    gain.connect(this.out);
    [1, 0.45, 0.22, 0.1, 0.05].forEach((amp, i) => {
      if (hz * (i + 1) > 12000) return;
      const osc = this.context.createOscillator();
      const g = this.context.createGain();
      osc.frequency.value = hz * (i + 1);
      g.gain.value = amp * (i ? 0.4 + 0.6 * velocity : 1);
      osc.connect(g).connect(gain);
      osc.start(now);
      osc.stop(now + length);
    });
    this.voices.set(id, gain);
  }

  stop(id: number): void {
    const gain = this.voices.get(id);
    if (!gain) return;
    this.voices.delete(id);
    const now = this.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.06);
  }

  close(): void {
    void this.context.close();
  }
}

import type { SongClock } from '../core/game/clock';
import type { Volumes } from '../core/game/types';
import { midiToHz } from '../core/pitch';
import { rangeBeats, type BarRange, type Part, type Song } from '../core/score/types';
import { heardTime } from '../core/sound/heardTime';
import { Playback } from '../core/sound/playback';
import { loadOrder, onsetOf, pickSample, type SampleKey } from '../core/sound/samples';

interface Sample {
  buffer: AudioBuffer;
  /** С какой секунды начинается удар. */
  onset: number;
}

const LOADERS = 6;
const idOf = (k: SampleKey): string => `${k.layer}/${k.note}`;
/** Слух воспринимает громкость нелинейно: квадрат даёт ровный ползунок. */
const gainOf = (volume: number): number => Math.min(1, Math.max(0, volume)) ** 2;
/** Отсчёт слышен, даже если метроном выключен: без него не понять, когда вступать. */
const COUNT_IN_VOLUME = 0.3;
const TICK_MS = 25;
/** Если звук просыпался дольше, нажатие уже не играем: иначе оно прозвучит невпопад. */
const WAKE_MS = 300;
/** Нота запасного звука. */
const SPARE_NOTE = 60;

/** Простой звук на случай, когда рояль ещё не загрузился или не загрузится. */
function spareTone(context: BaseAudioContext): AudioBuffer {
  const { sampleRate } = context;
  const buffer = context.createBuffer(1, sampleRate * 3, sampleRate);
  const data = buffer.getChannelData(0);
  const step = (2 * Math.PI * midiToHz(SPARE_NOTE)) / sampleRate;
  [0.2, 0.09, 0.04, 0.02].forEach((amp, h) => {
    for (let i = 0; i < data.length; i++) data[i]! += amp * Math.sin(step * (h + 1) * i) * Math.min(1, i / 200) * Math.exp((-i / sampleRate) * (2 + h));
  });
  return buffer;
}

/** Записи рояля. Одни на все голоса. */
class Samples {
  private readonly ready = new Map<string, Sample>();
  private readonly spare: AudioBuffer;
  private readonly has = (k: SampleKey): boolean => this.ready.has(idOf(k));

  constructor(private readonly context: BaseAudioContext) {
    this.spare = spareTone(context);
  }

  /** Возвращает, сколько записей не загрузилось. Играть можно, не дожидаясь конца. */
  async load(): Promise<number> {
    const queue = loadOrder().filter((k) => !this.has(k));
    let failed = 0;
    const worker = async (): Promise<void> => {
      for (let k = queue.shift(); k; k = queue.shift()) {
        try {
          const response = await fetch(`${import.meta.env.BASE_URL}piano/${idOf(k)}.mp3`);
          if (!response.ok) throw new Error(String(response.status));
          const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
          const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
          this.ready.set(idOf(k), { buffer, onset: onsetOf(channels, buffer.sampleRate) });
        } catch {
          failed++;
        }
      }
    };
    await Promise.all(Array.from({ length: LOADERS }, worker));
    return failed;
  }

  pick(midi: number, velocity: number): Sample & { rate: number; gain: number } {
    const choice = pickSample(midi, velocity, this.has);
    if (!choice) return { buffer: this.spare, onset: 0, rate: 2 ** ((midi - SPARE_NOTE) / 12), gain: velocity };
    return { ...this.ready.get(idOf(choice))!, rate: choice.rate, gain: choice.gain };
  }
}

/** Рояль со своей громкостью. Время: секунды AudioContext.currentTime, без него звучит сразу. */
export class Piano {
  private readonly voices = new Map<number, { source: AudioBufferSourceNode; gain: GainNode }>();

  constructor(private readonly context: BaseAudioContext, private readonly samples: Samples, private readonly out: AudioNode) {}

  start(id: number, midi: number, velocity: number, at = 0): void {
    const sample = this.samples.pick(midi, velocity);
    this.stop(id);
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = sample.buffer;
    source.playbackRate.value = sample.rate;
    gain.gain.value = sample.gain;
    source.connect(gain).connect(this.out);
    source.start(Math.max(at, this.context.currentTime), sample.onset);
    const voice = { source, gain };
    this.voices.set(id, voice);
    source.onended = () => {
      gain.disconnect();
      if (this.voices.get(id) === voice) this.voices.delete(id);
    };
  }

  /** Отпустить клавишу: струну глушит демпфер. */
  stop(id: number, at = 0): void {
    const voice = this.voices.get(id);
    if (!voice) return;
    const when = Math.max(at, this.context.currentTime);
    voice.gain.gain.cancelScheduledValues(this.context.currentTime);
    voice.gain.gain.setTargetAtTime(0, when, 0.07);
    voice.source.stop(when + 0.6);
  }
}

/** Щелчки метронома и отсчёта. */
class Clicker {
  private readonly pending = new Map<OscillatorNode, number>();

  constructor(private readonly context: BaseAudioContext, private readonly metronome: AudioNode, private readonly countIn: AudioNode) {}

  click(at: number, accent: boolean, countIn: boolean): void {
    const when = Math.max(at, this.context.currentTime);
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.frequency.value = accent ? 1760 : 1175;
    gain.gain.setValueAtTime(accent ? 0.9 : 0.6, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
    osc.connect(gain).connect(countIn ? this.countIn : this.metronome);
    osc.start(when);
    osc.stop(when + 0.05);
    this.pending.set(osc, when);
    osc.onended = () => {
      gain.disconnect();
      this.pending.delete(osc);
    };
  }

  cancel(): void {
    for (const [osc, when] of this.pending) if (when > this.context.currentTime) osc.stop();
  }
}

/** Весь звук приложения: свои клавиши, песня и метроном, у каждого своя громкость. Создавать по нажатию кнопки. */
export class Sound {
  /** Сколько записей рояля не загрузилось. Играть можно, не дожидаясь. */
  readonly loaded: Promise<number>;
  private readonly keys: Piano;
  /** Нажатые, пока звук просыпается. */
  private readonly waking = new Set<number>();
  private readonly song: Piano;
  private readonly clicker: Clicker;
  private following: { song: Song; clock: SongClock; playback: Playback; timer: ReturnType<typeof setInterval> } | null = null;
  private readonly gains: Record<keyof Volumes | 'countIn', GainNode>;

  constructor(readonly context: AudioContext = new AudioContext({ latencyHint: 'interactive' })) {
    // Ограничитель: громкий аккорд поверх песни не хрипит.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.15;
    limiter.connect(context.destination);
    const channel = (): GainNode => {
      const gain = context.createGain();
      gain.connect(limiter);
      return gain;
    };
    this.gains = { song: channel(), keys: channel(), metronome: channel(), countIn: channel() };
    const samples = new Samples(context);
    this.keys = new Piano(context, samples, this.gains.keys);
    this.song = new Piano(context, samples, this.gains.song);
    this.clicker = new Clicker(context, this.gains.metronome, this.gains.countIn);
    this.loaded = samples.load();
    this.wake();
  }

  /** Своя клавиша. id из NoteEvent. */
  keyDown(id: number, midi: number, velocity: number): void {
    if (this.running) return this.keys.start(id, midi, velocity);
    const pressed = performance.now();
    this.waking.add(id);
    void this.context.resume().then(() => {
      if (this.waking.delete(id) && performance.now() - pressed < WAKE_MS) this.keys.start(id, midi, velocity);
    }, () => this.waking.delete(id));
  }

  keyUp(id: number): void {
    this.waking.delete(id);
    this.keys.stop(id);
  }

  now(): number {
    return this.context.currentTime;
  }

  /**
   * Играть песню по часам: сопровождение, другую руку или, для прослушивания, всё сразу. Отсчёт перед стартом щёлкает сам.
   * Вызывать сразу после start у часов, заменяет прежний вызов. Дальше звук сам следит за паузой, скоростью и ожиданием.
   */
  follow(song: Song, clock: SongClock, parts: readonly Part[], range: BarRange, metronome = false): void {
    this.wake();
    if (this.following?.song !== song || this.following.clock !== clock) {
      this.stop();
      const { song: piano, clicker } = this;
      const playback = new Playback(song, clock, {
        start: (id, midi, velocity, at) => piano.start(id, midi, velocity, at),
        stop: (id, at) => piano.stop(id, at),
        click: (at, accent, countIn) => clicker.click(at, accent, countIn),
        cancelClicks: () => clicker.cancel(),
      });
      this.following = { song, clock, playback, timer: setInterval(() => playback.tick(this.now()), TICK_MS) };
    }
    const { playback } = this.following!;
    playback.set({ parts, range: rangeBeats(song, range), metronome });
    playback.tick(this.now());
  }

  /** Песня и метроном замолкают, свои клавиши звучат дальше. */
  stop(): void {
    if (!this.following) return;
    clearInterval(this.following.timer);
    this.following.playback.stop();
    this.following = null;
  }

  setVolumes(volumes: Volumes): void {
    const now = this.context.currentTime;
    const all = { ...volumes, countIn: Math.max(volumes.metronome, COUNT_IN_VOLUME) };
    for (const name of ['song', 'keys', 'metronome', 'countIn'] as const) this.gains[name].gain.setTargetAtTime(gainOf(all[name]), now, 0.01);
  }

  /** Время context, которое слышно в момент ms по performance.now: с ним сравниваем нажатия. */
  heardAt(ms: number): number {
    const { context } = this;
    const stamp = context.getOutputTimestamp?.();
    return heardTime(ms, {
      currentTime: context.currentTime,
      outputLatency: context.outputLatency || context.baseLatency || 0,
      nowMs: performance.now(),
      stamp: stamp?.contextTime !== undefined && stamp.performanceTime !== undefined ? { contextTime: stamp.contextTime, performanceTime: stamp.performanceTime } : null,
    });
  }

  /** false: браузер держит звук выключенным, пока человек не нажмёт на страницу. */
  get running(): boolean {
    return this.context.state === 'running';
  }

  /** Браузер усыпляет звук до первого нажатия, а иногда и после сна компьютера. */
  wake(): void {
    if (!this.running) void this.context.resume();
  }

  close(): void {
    this.stop();
    void this.context.close();
  }
}

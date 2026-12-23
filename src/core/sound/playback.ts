import type { SongClock } from '../game/clock';
import type { Part, Song } from '../score/types';

/** Тот, кто издаёт звук. Время в секундах AudioContext; прошедшее значит «сейчас». */
export interface Player {
  start(id: number, midi: number, velocity: number, at: number): void;
  /** Без at: сразу. Если нота ещё не началась, она не прозвучит. */
  stop(id: number, at?: number): void;
  click(at: number, accent: boolean, countIn: boolean): void;
  /** Снять щелчки, которые ещё не прозвучали. */
  cancelClicks(): void;
}

export interface PlaybackOptions {
  /** Что играет приложение. Партию ученика сюда не включать; для прослушивания включить всё или одну руку. */
  parts: readonly Part[];
  /** В четвертях, см. rangeBeats. Без него вся песня. */
  range?: { start: number; end: number } | null;
  /** Щёлкать каждую долю. Отсчёт перед стартом слышен и без этого. */
  metronome?: boolean;
}

interface Cue { key: number; part: Part; midi: number; beat: number; end: number; velocity: number }
interface Voice { cue: Cue; at: number; releaseAt: number | null }

/** Планируем с запасом: у неактивной вкладки таймер срабатывает раз в секунду. */
const AHEAD = 1.3;
/** Сила нот руки, когда её играет приложение. */
const HAND_VELOCITY = 0.6;
/** На сколько секунд может запоздать новость о скачке часов. */
const LATE = 0.4;
const EPS = 1e-6;

/**
 * Сопровождение, прослушивание, метроном и отсчёт. Сам времени не считает: всё место в песне от SongClock.
 * tick вызывать часто, а сразу после скачка часов ещё раз.
 */
export class Playback {
  private readonly cues: readonly Cue[];
  private options: PlaybackOptions = { parts: [] };
  private epoch = -1;
  private lastTick: number | null = null;
  private lastBeat = 0;
  private nextId = 1;
  private readonly voices = new Map<number, Voice>();
  /** Уже сыгранное или запланированное в этом проходе. */
  private readonly done = new Set<number>();
  private readonly clicks = new Map<string, number>();

  constructor(private readonly song: Song, private readonly clock: SongClock, private readonly player: Player) {
    const hands = song.notes.map((n) => ({ part: n.hand, midi: n.midi, beat: n.beat, end: n.beat + n.beats, velocity: HAND_VELOCITY }));
    const backing = song.backing.map((n) => ({ part: 'backing' as const, midi: n.midi, beat: n.beat, end: n.beat + n.beats, velocity: n.velocity }));
    this.cues = [...hands, ...backing].sort((a, b) => a.beat - b.beat).map((c, key) => ({ ...c, key }));
  }

  set(options: PlaybackOptions): void {
    this.options = options;
    this.epoch = -1;
  }

  /** Замолчать и забыть запланированное: уход с экрана. */
  stop(): void {
    for (const id of this.voices.keys()) this.player.stop(id);
    this.voices.clear();
    this.done.clear();
    this.clicks.clear();
    this.player.cancelClicks();
    this.epoch = -1;
  }

  tick(now: number): void {
    const { clock } = this;
    const here = clock.beatAt(now);
    const countIn = this.startsIn(now) > EPS;
    let from = here;
    if (!countIn) {
      // Ноты, начавшиеся после прошлого вызова, ещё не поздно сыграть.
      from -= this.lastTick === null ? 0 : Math.max(0, now - this.lastTick) / clock.beatSeconds;
      // О скачке узнаём с опозданием, с Bluetooth-наушниками до четверти секунды: ноты у самого скачка не теряем.
      const jumpedAt = here < this.lastBeat - EPS ? this.start : this.lastBeat;
      if (clock.epoch !== this.epoch && here >= jumpedAt && (here - jumpedAt) * clock.beatSeconds < LATE) from = jumpedAt;
    }
    if (clock.epoch !== this.epoch) this.replan(now);
    this.epoch = clock.epoch;
    this.lastTick = now;
    this.lastBeat = here;
    for (const [id, v] of this.voices) if (v.releaseAt !== null && v.releaseAt < now - 1) this.voices.delete(id);
    if (!clock.playing) return;

    this.planNotes(from, now);
    if (countIn) this.planClicks(here - Math.ceil(this.startsIn(now) / clock.beatSeconds), here, now, true);
    if (this.options.metronome) this.planClicks(from, this.end, now, false);
  }

  private get start(): number {
    return this.options.range?.start ?? 0;
  }

  private get end(): number {
    return this.options.range?.end ?? this.song.bars * this.song.beatsPerBar;
  }

  /** Сколько секунд осталось до назначенного старта. */
  private startsIn(now: number): number {
    return (this.clock.timeOf(this.clock.beatAt(now)) ?? now) - now;
  }

  private planNotes(from: number, now: number): void {
    for (const cue of this.cues) {
      if (cue.beat < from - EPS || cue.beat < this.start || cue.beat >= this.end || this.done.has(cue.key) || !this.options.parts.includes(cue.part)) continue;
      const at = this.clock.timeOf(cue.beat);
      if (at === null || at > now + AHEAD) break;
      const id = this.nextId++;
      const releaseAt = this.clock.timeOf(Math.min(cue.end, this.end));
      this.player.start(id, cue.midi, cue.velocity, at);
      if (releaseAt !== null) this.player.stop(id, releaseAt);
      this.voices.set(id, { cue, at, releaseAt });
      this.done.add(cue.key);
    }
  }

  private planClicks(from: number, to: number, now: number, countIn: boolean): void {
    for (let beat = Math.ceil(from - EPS); beat < to - EPS; beat++) {
      if (!countIn && beat < this.start) continue;
      const key = `${countIn}/${beat}`;
      const at = this.clock.timeOf(beat);
      if (at === null || at > now + AHEAD) break;
      // Отсчёт начинается с целой доли: та, что прошла до него, не щёлкает.
      if (this.clicks.has(key) || (countIn && at < now - 0.05)) continue;
      this.clicks.set(key, at);
      this.player.click(at, beat % this.song.beatsPerBar === 0, countIn);
    }
  }

  /** Часы скакнули или сменились партии: будущее снимаем, звучащему уточняем конец. */
  private replan(now: number): void {
    const { clock } = this;
    const here = clock.beatAt(now);
    const wait = this.startsIn(now);
    const back = here < this.lastBeat - EPS;
    if (back) this.done.clear();

    for (const [id, v] of this.voices) {
      if (v.at > now) {
        this.player.stop(id);
        this.voices.delete(id);
        this.done.delete(v.cue.key);
        continue;
      }
      let end: number | null = now;
      if (clock.playing && this.options.parts.includes(v.cue.part)) {
        // Новый круг вот-вот начнётся: последняя нота дозвучит до него.
        if (wait > EPS && wait < 0.5) end = Math.min(v.releaseAt ?? Infinity, now + wait);
        else if (wait <= EPS && !back) end = clock.timeOf(Math.min(v.cue.end, this.end));
      }
      // null: песня ждёт ученика, нота тянется дальше.
      if (end !== null && (v.releaseAt === null || v.releaseAt > now)) this.player.stop(id, Math.max(now, end));
      v.releaseAt = end === null ? v.releaseAt : Math.max(now, end);
    }

    this.player.cancelClicks();
    for (const [key, at] of this.clicks) if (back || at > now || key.startsWith('true')) this.clicks.delete(key);
  }
}

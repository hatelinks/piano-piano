/**
 * Единственные часы игры: ноты, звук и оценка берут время только отсюда.
 * Время в секундах AudioContext (context.currentTime), место в песне в четвертях.
 */
export class SongClock {
  private anchorBeat = 0;
  private anchorTime = 0;
  private running = false;
  private gateBeat = Infinity;
  private percent = 100;
  private changes = 0;

  constructor(private readonly bpm: number) {}

  /** Растёт при каждом скачке: старт, пауза, смена скорости, прыжок. Звук по нему заново планирует ноты. */
  get epoch(): number {
    return this.changes;
  }

  get playing(): boolean {
    return this.running;
  }

  get speed(): number {
    return this.percent;
  }

  /** Длина четверти в секундах при текущей скорости. */
  get beatSeconds(): number {
    return 6000 / (this.bpm * this.percent);
  }

  /** «Жду тебя»: песня дойдёт до этой доли и встанет. Infinity: идёт не останавливаясь. */
  get gate(): number {
    return this.gateBeat;
  }

  /** Песня окажется на доле beat в момент time. До него стоит на месте: так устроен отсчёт такта. */
  start(beat: number, time: number, gate = Infinity): void {
    this.anchorBeat = beat;
    this.anchorTime = time;
    this.gateBeat = gate;
    this.running = true;
    this.changes++;
  }

  pause(time: number): void {
    if (!this.running) return;
    this.anchorBeat = this.beatAt(time);
    this.anchorTime = time;
    this.running = false;
    this.changes++;
  }

  /** Процент от скорости песни. Место в песне не меняется. */
  setSpeed(percent: number, time: number): void {
    if (percent === this.percent) return;
    // До первой доли сдвигать нечего: старт уже назначен.
    if (time > this.anchorTime) {
      this.anchorBeat = this.beatAt(time);
      this.anchorTime = time;
    }
    this.percent = percent;
    this.changes++;
  }

  /** Где песня в момент time. */
  beatAt(time: number): number {
    if (!this.running) return this.anchorBeat;
    return Math.min(this.gateBeat, this.anchorBeat + Math.max(0, time - this.anchorTime) / this.beatSeconds);
  }

  /** Когда прозвучит доля. null: неизвестно, песня на паузе или ждёт ученика. Доли до старта дают время до старта. */
  timeOf(beat: number): number | null {
    if (!this.running || beat >= this.gateBeat) return null;
    return this.anchorTime + (beat - this.anchorBeat) * this.beatSeconds;
  }
}

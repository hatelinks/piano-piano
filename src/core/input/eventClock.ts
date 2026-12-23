/** Метка старше этого не бывает: столько сообщение в браузере не ждёт. */
const MAX_AGE_MS = 250;

/**
 * Время нажатия. По кабелю метка сообщения точнее, чем момент его обработки.
 * По Bluetooth клавиатура может присылать метки по своим часам: отстающие на секунды и не по порядку.
 * После первой такой метки до конца подключения берём время прихода: смешивать двое часов нельзя.
 */
export class EventClock {
  private last = -Infinity;
  private trusted = true;

  /** Верны ли метки инструмента. */
  get reliable(): boolean {
    return this.trusted;
  }

  time(stamp: number, now: number): number {
    if (this.trusted && !(stamp <= now + 1 && now - stamp <= MAX_AGE_MS && stamp >= this.last)) this.trusted = false;
    this.last = Math.max(this.last, this.trusted ? stamp : now);
    return this.last;
  }
}

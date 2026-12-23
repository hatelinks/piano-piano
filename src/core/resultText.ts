import type { BarMistakes, Hands, Loop, Mode, PlaySettings } from './game/types';
import type { Mistake } from './grading/stepJudge';
import { nameBoth } from './pitch';
import type { BarRange } from './score/types';
import { bpmOf, MIN_SPEED } from './settings';

export const MODE_TEXT: Record<Mode, string> = { wait: 'Жду тебя', tempo: 'В темпе' };
const HANDS_TEXT: Record<Hands, string> = { right: 'правая рука', left: 'левая рука', both: 'обе руки' };
/** Сколько тактов перечислять, прежде чем сокращать. */
const MAX_BARS = 5;

export function plural(n: number, one: string, few: string, many: string): string {
  const tens = n % 100;
  const ones = n % 10;
  if (tens >= 11 && tens <= 14) return many;
  return ones === 1 ? one : ones >= 2 && ones <= 4 ? few : many;
}

/** «в тактах 4 и 7» */
export function barsPhrase(bars: readonly number[]): string {
  if (!bars.length) return '';
  const sorted = [...bars].sort((a, b) => a - b);
  if (sorted.length === 1) return `в такте ${sorted[0]}`;
  const long = sorted.length > MAX_BARS;
  const shown = sorted.slice(0, long ? MAX_BARS - 1 : -1);
  return `в тактах ${shown.join(', ')} и ${long ? `ещё ${sorted.length - shown.length}` : sorted.at(-1)}`;
}

/** «Такты 3–4» */
export const rangeText = ({ from, to }: BarRange): string => (from === to ? `Такт ${from}` : `Такты ${from}–${to}`);

const mistakeText = ({ needed, played, kind }: Mistake): string =>
  // Названия нот в соседних октавах одинаковы, поэтому говорим, куда сдвинуться.
  kind === 'octave'
    ? `Нужна была ${nameBoth(needed)} октавой ${played > needed ? 'ниже' : 'выше'}`
    : `Нужна была ${nameBoth(needed)}, прозвучала ${nameBoth(played)}`;

/** Что случилось в трудном такте: первая ошибка и сколько ещё. */
export function describeBar({ mistakes, missed }: BarMistakes): string {
  const all = [...mistakes.map(mistakeText), ...missed.map((n) => `Пропущена ${nameBoth(n.midi)}`)];
  const rest = all.length - 1;
  return rest > 0 ? `${all[0]}, и ещё ${rest} ${plural(rest, 'ошибка', 'ошибки', 'ошибок')}` : (all[0] ?? '');
}

/** Трудный такт повторяем медленнее, чем играли. */
export const repeatSpeed = (speed: number): number => Math.max(MIN_SPEED, speed - 20);

/** «80 ударов в минуту» */
export const bpmText = (bpm: number): string => `${bpm} ${plural(bpm, 'удар', 'удара', 'ударов')} в минуту`;

/** «В темпе, правая рука, 80 ударов в минуту» */
export function setupPhrase({ mode, hands, speed }: PlaySettings, loop: Loop, songBpm: number): string {
  return [
    MODE_TEXT[mode], HANDS_TEXT[hands],
    ...(loop ? [rangeText(loop).toLowerCase()] : []),
    ...(mode === 'tempo' ? [bpmText(bpmOf(speed, songBpm))] : []),
  ].join(', ');
}

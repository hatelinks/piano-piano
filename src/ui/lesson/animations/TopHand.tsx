import { useId } from 'react';
import type { Finger } from '../../../core/course/animations';
import type { Hand } from '../../../core/score/types';
import type { Point } from './usePose';

export type Tips = readonly [Point, Point, Point, Point, Point];

/**
 * Правая рука сверху. Начало координат: большой палец на своей клавише, шаг клавиш 40,
 * по вертикали те же единицы, что у клавиатуры. Левая рука: зеркально.
 */
export const ON_KEYS: Tips = [[0, 136], [40, 116], [80, 109], [120, 115], [160, 128]];
/** Пальцы разведены: так видно каждый. */
export const SPREAD: Tips = [[-34, 178], [26, 96], [80, 74], [132, 94], [180, 148]];

const KNUCKLES: Tips = [[24, 224], [50, 214], [80, 207], [109, 212], [134, 226]];
const THUMB_ROOT: Point = [62, 290];
const WIDTH = [27, 26, 27, 26, 23];
export const FINGERS: readonly Finger[] = [1, 2, 3, 4, 5];

export function TopHand({ side, tips, active, numbers = FINGERS }: { side: Hand; tips: Tips; active: Finger | null; numbers?: readonly Finger[] }) {
  const id = useId();
  const dir = side === 'right' ? 1 : -1;
  const at = ([x, y]: Point): string => `${x * dir} ${y}`;
  const palm = `M${at([52, 222])}L${at([80, 216])}L${at([109, 220])}L${at([130, 232])}L${at([118, 306])}L${at([66, 306])}Z`;
  const finger = (f: Finger): string => `M${f === 1 ? `${at(THUMB_ROOT)}L` : ''}${at(KNUCKLES[f - 1]!)}L${at(tips[f - 1]!)}`;
  const shape = (extra: number) => (
    <>
      <path strokeWidth={56 + extra} d={`M${at([92, 316])}L${at([94, 520])}`} />
      <path className="palm" strokeWidth={26 + extra} d={palm} />
      {FINGERS.map((f) => <path key={f} strokeWidth={WIDTH[f - 1]! + extra} d={finger(f)} />)}
    </>
  );
  const from = active && KNUCKLES[active - 1]!;
  const to = active && tips[active - 1]!;
  return (
    <g className={`top-hand ${side}`} data-active={active ?? undefined}>
      <g className="hand contour">{shape(5)}</g>
      <g className="hand">{shape(0)}</g>
      {active && from && to && (
        <>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={from[0] * dir} y1={from[1]} x2={to[0] * dir} y2={to[1]}>
            <stop offset="0" className="fade" /><stop offset=".55" className="full" />
          </linearGradient>
          <path className="active-finger" stroke={`url(#${id})`} strokeWidth={WIDTH[active - 1]} d={`M${at(from)}L${at(to)}`} />
        </>
      )}
      {numbers.map((f) => {
        const [x, y] = tips[f - 1]!;
        return (
          <g key={f} className={f === active ? 'finger-number active' : 'finger-number'} transform={`translate(${x * dir} ${y})`}>
            <circle r={f === active ? 15 : 11} /><text y={f === active ? 7.5 : 5.5} textAnchor="middle">{f}</text>
          </g>
        );
      })}
    </g>
  );
}

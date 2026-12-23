import type { PointerEvent } from 'react';
import { isBlack, nameEn, nameRu, nameShort } from '../core/pitch';

export type KeyMark = 'now' | 'next' | 'good' | 'bad';

interface Props {
  from: number;
  to: number;
  marks: ReadonlyMap<number, KeyMark>;
  /** Клавиши левой руки красим иначе. */
  left?: ReadonlySet<number>;
  /** Если заданы, на клавиатуре можно играть пальцами, в том числе несколькими сразу. */
  /** Подписать все белые клавиши: «До» и «C». */
  names?: boolean;
  /** Номер пальца на клавише. */
  fingers?: ReadonlyMap<number, number>;
  onPress?(midi: number): void;
  onRelease?(midi: number): void;
}

/** Ширина белой и чёрной клавиши в единицах рисунка. */
export const W = 40;
const BLACK_W = 24;
const H = 150;

export interface PlacedKey { midi: number; x: number; width: number; black: boolean }

/** Где клавиши по горизонтали. Падающие ноты берут места отсюда же. */
export function keyLayout(from: number, to: number): { keys: PlacedKey[]; width: number } {
  let x = 0;
  const keys = Array.from({ length: to - from + 1 }, (_, i) => from + i).map((midi) => {
    if (isBlack(midi)) return { midi, x: x - BLACK_W / 2, width: BLACK_W, black: true };
    x += W;
    return { midi, x: x - W, width: W, black: false };
  });
  return { keys, width: x };
}

export function Keyboard({ from, to, marks, left, names, fingers, onPress, onRelease }: Props) {
  const { keys: placed, width } = keyLayout(from, to);
  const cls = (midi: number, black: boolean): string => {
    const mark = marks.get(midi);
    return ['key', black ? 'black' : 'white', mark ?? '', mark && left?.has(midi) ? 'left' : ''].join(' ').trim();
  };
  const touch = (midi: number) => onPress && {
    onPointerDown: (e: PointerEvent<SVGGElement>) => {
      // Каждый палец держит свою клавишу, даже если съехал с неё.
      e.currentTarget.setPointerCapture(e.pointerId);
      onPress(midi);
    },
    onPointerUp: () => onRelease?.(midi),
    onPointerCancel: () => onRelease?.(midi),
  };
  return (
    <svg className={onPress ? 'keyboard playable' : 'keyboard'} viewBox={`0 0 ${width} ${H}`} role="img" aria-label="Клавиатура с подсказкой">
      {placed.filter((k) => !k.black).map((k) => (
        <g key={k.midi} className={cls(k.midi, false)} data-midi={k.midi} {...touch(k.midi)}>
          <rect x={k.x + 1} y={0} width={W - 2} height={H - 2} rx={5} />
          <Badge x={k.x + W / 2} y={94} mark={marks.get(k.midi)} finger={fingers?.get(k.midi)} />
          {names && (
            <text x={k.x + W / 2} y={H - 22} textAnchor="middle">
              {nameRu(k.midi)}
              <tspan className="latin" x={k.x + W / 2} dy={12}>{nameEn(k.midi)}</tspan>
            </text>
          )}
          {!names && (k.midi % 12 === 0 || marks.has(k.midi)) && (
            <text x={k.x + W / 2} y={H - 14} textAnchor="middle">
              {k.midi % 12 === 0 && !marks.has(k.midi) ? nameShort(k.midi) : nameRu(k.midi)}
            </text>
          )}
        </g>
      ))}
      {placed.filter((k) => k.black).map((k) => (
        <g key={k.midi} className={cls(k.midi, true)} data-midi={k.midi} {...touch(k.midi)}>
          <rect x={k.x} y={0} width={BLACK_W} height={92} rx={4} />
          {fingers ? <Badge x={k.x + BLACK_W / 2} y={74} mark={marks.get(k.midi)} finger={fingers.get(k.midi)} /> : marks.has(k.midi) && <circle cx={k.x + 12} cy={74} r={7} />}
        </g>
      ))}
    </svg>
  );
}

/** Палец на нужной клавише, крестик на ошибочной. */
function Badge({ x, y, mark, finger }: { x: number; y: number; mark: KeyMark | undefined; finger: number | undefined }) {
  const text = mark === 'bad' ? '✕' : mark === 'now' ? finger : undefined;
  if (text === undefined) return null;
  return <g className="badge"><circle cx={x} cy={y} r={11} /><text x={x} y={y + 5} textAnchor="middle">{text}</text></g>;
}

/** Вся клавиатура полоской: видно, где искать. */
export function KeyMap({ low, high, from, to }: { low: number; high: number; from: number; to: number }) {
  const total = high - low + 1;
  return (
    <div className="keymap" aria-hidden>
      <div style={{ left: `${((from - low) / total) * 100}%`, width: `${((to - from + 1) / total) * 100}%` }} />
    </div>
  );
}

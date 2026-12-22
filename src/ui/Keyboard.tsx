import type { PointerEvent } from 'react';
import { isBlack, nameRu, nameShort } from '../core/pitch';

export type KeyMark = 'now' | 'next' | 'good' | 'bad';

interface Props {
  from: number;
  to: number;
  marks: ReadonlyMap<number, KeyMark>;
  /** Клавиши левой руки красим иначе. */
  left?: ReadonlySet<number>;
  /** Если заданы, на клавиатуре можно играть пальцами, в том числе несколькими сразу. */
  onPress?(midi: number): void;
  onRelease?(midi: number): void;
}

const W = 40;
const H = 150;

export function Keyboard({ from, to, marks, left, onPress, onRelease }: Props) {
  const keys = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  let x = 0;
  const placed = keys.map((midi) => {
    if (isBlack(midi)) return { midi, x: x - 12, black: true };
    const at = x;
    x += W;
    return { midi, x: at, black: false };
  });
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
    <svg className={onPress ? 'keyboard playable' : 'keyboard'} viewBox={`0 0 ${x} ${H}`} role="img" aria-label="Клавиатура с подсказкой">
      {placed.filter((k) => !k.black).map((k) => (
        <g key={k.midi} className={cls(k.midi, false)} data-midi={k.midi} {...touch(k.midi)}>
          <rect x={k.x + 1} y={0} width={W - 2} height={H - 2} rx={5} />
          {(k.midi % 12 === 0 || marks.has(k.midi)) && (
            <text x={k.x + W / 2} y={H - 14} textAnchor="middle">
              {k.midi % 12 === 0 && !marks.has(k.midi) ? nameShort(k.midi) : nameRu(k.midi)}
            </text>
          )}
        </g>
      ))}
      {placed.filter((k) => k.black).map((k) => (
        <g key={k.midi} className={cls(k.midi, true)} data-midi={k.midi} {...touch(k.midi)}>
          <rect x={k.x} y={0} width={24} height={92} rx={4} />
          {marks.has(k.midi) && <circle cx={k.x + 12} cy={74} r={7} />}
        </g>
      ))}
    </svg>
  );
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

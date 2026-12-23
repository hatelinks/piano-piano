import { centre, Counter, KEYS, Keys, KEYS_W } from './Keys';
import { STAGE_W, type Scene } from './scene';

const CS = KEYS.filter((k) => k.midi % 12 === 0).map((k) => k.midi);
/** До, у которых справа есть пара чёрных: крайняя правая клавиша тоже До, но за ней ничего нет. */
const PAIRED = CS.slice(0, -1);
const MIDDLE_C = 60;
const SCALE = (STAGE_W - 40) / KEYS_W;
const TOP = 190;

type View = { groups: 0 | 2 | 3 | 'both'; lit: readonly number[]; count: number };
const frames: View[][] = [
  [{ groups: 2, lit: [], count: 0 }, { groups: 3, lit: [], count: 0 }, { groups: 'both', lit: [], count: 0 }],
  PAIRED.map((_, i) => ({ groups: 2, lit: PAIRED.slice(0, i + 1), count: 0 })),
  CS.map((_, i) => ({ groups: 0, lit: CS.slice(0, i + 1), count: i + 1 })),
  [{ groups: 0, lit: [MIDDLE_C], count: 2 }],
];
const TEXTS = [
  'Чёрные клавиши стоят группами: по две и по три.',
  'Белая клавиша слева от каждой пары чёрных: До (C).',
  'На 37 клавишах До четыре. Самая правая клавиша тоже До.',
  'Вторая слева: До (C) первой октавы. От неё начнём.',
];

export const keyGroups: Scene = {
  label: 'Клавиатура из 37 клавиш: группы чёрных клавиш и все До',
  steps: TEXTS.map((text, i) => ({ text, frames: frames[i]!.length })),
  draw: (step, frame) => <Groups {...frames[step]![frame]!} />,
};

function Groups({ groups, lit, count }: View) {
  const x = (midi: number): number => 20 + centre(midi) * SCALE;
  return (
    <>
      <g transform={`translate(20 ${TOP}) scale(${SCALE})`}><Keys look={(midi) => (lit.includes(midi) ? 'now right' : '')} /></g>
      {PAIRED.flatMap((c) => ([[2, c + 1, c + 3], [3, c + 6, c + 10]] as const).map(([size, first, last]) => (
        <g key={first} className={`key-group ${groups === size || groups === 'both' ? '' : 'off'}`.trim()}>
          <rect x={x(first) - 16} y={TOP - 4} width={x(last) - x(first) + 32} height={92 * SCALE + 10} rx={9} />
          <text x={(x(first) + x(last)) / 2} y={TOP - 24} textAnchor="middle">{size}</text>
        </g>
      )))}
      {CS.slice(0, count).map((midi, i) => <Counter key={midi} x={x(midi)} y={TOP - 42} n={i + 1} look={lit.includes(midi) && midi === MIDDLE_C ? 'found right' : ''} />)}
    </>
  );
}

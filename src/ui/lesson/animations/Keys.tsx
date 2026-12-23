import { keyLayout } from '../../Keyboard';

/** Клавиатура D: 37 клавиш, C3–C6. */
export const LOW = 48;
export const HIGH = 84;
export const { keys: KEYS, width: KEYS_W } = keyLayout(LOW, HIGH);
const BLACK_LAST = [...KEYS].sort((a, b) => Number(a.black) - Number(b.black));

export const centre = (midi: number): number => {
  const key = KEYS.find((k) => k.midi === midi);
  if (!key) throw new Error(`Клавиши ${midi} нет на клавиатуре ${LOW}–${HIGH}`);
  return key.x + key.width / 2;
};

/** Такие же ноты слева, вместе с самой. */
export const sameNotes = (midi: number): number[] => KEYS.map((k) => k.midi).filter((m) => m <= midi && m % 12 === midi % 12);

/** Вся клавиатура без подписей. look: дополнительные классы клавиши. */
export function Keys({ look }: { look(midi: number): string }) {
  return (
    <>
      <rect className="case" x={-4} y={-8} width={KEYS_W + 8} height={162} rx={6} />
      {BLACK_LAST.map((k) => (
        <g key={k.midi} data-midi={k.midi} className={`key ${k.black ? 'black' : 'white'} ${look(k.midi)}`.trim()}>
          <rect x={k.black ? k.x : k.x + 1} y={0} width={k.black ? k.width : k.width - 2} height={k.black ? 92 : 148} rx={4} />
        </g>
      ))}
    </>
  );
}

/** Номера над клавишами: видно, какая по счёту. */
export function Counter({ x, y, n, look = '' }: { x: number; y: number; n: number; look?: string }) {
  return <g className={`counter ${look}`.trim()} transform={`translate(${x} ${y})`}><circle r={22} /><text y={10} textAnchor="middle">{n}</text></g>;
}

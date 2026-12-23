import { FINGER_NAMES, type Finger, type FingerKey } from '../../../core/course/animations';
import { isBlack, nameBoth, nameRu } from '../../../core/pitch';
import type { Hand } from '../../../core/score/types';
import { keyLayout, W } from '../../Keyboard';
import { BASS, TREBLE } from '../../play/clefs';
import { BASS_TOP, placeNote, TREBLE_TOP } from '../../play/staffLayout';
import { STAGE_W, type Scene } from './scene';
import { ON_KEYS, TopHand, type Tips } from './TopHand';
import { usePose, type Point } from './usePose';

/** Клавиатура D: 37 клавиш, C3–C6. */
const LOW = 48;
const HIGH = 84;
const { keys: KEYS, width: KEYS_W } = keyLayout(LOW, HIGH);
const CARD_W = 250;
const ZOOM = 1.2;
const ORDER = ['первая', 'вторая', 'третья', 'четвёртая'];

const centre = (midi: number): number => {
  const key = KEYS.find((k) => k.midi === midi);
  if (!key) throw new Error(`Клавиши ${midi} нет на клавиатуре ${LOW}–${HIGH}`);
  return key.x + key.width / 2;
};
/** Где стоит большой палец, когда палец finger на клавише midi. */
const handX = (hand: Hand, { midi, finger }: FingerKey): number => centre(midi) - (hand === 'right' ? 1 : -1) * (finger - 1) * W;
/** Такие же ноты слева, вместе с самой. */
export const sameNotes = (midi: number): number[] => KEYS.map((k) => k.midi).filter((m) => m <= midi && m % 12 === midi % 12);

export function fingerKeys(hand: Hand, notes: readonly FingerKey[]): Scene {
  const first = notes[0];
  if (!first) throw new Error('В анимации «пальцы на клавишах» нет нот');
  const xs = notes.map((n) => handX(hand, n));
  const still = notes.length > 1 && xs.every((x) => x === xs[0]);
  const same = sameNotes(first.midi);
  return {
    label: `Клавиатура, нотный стан и ${hand === 'right' ? 'правая' : 'левая'} рука: ${notes.map((n) => `${nameBoth(n.midi)}, палец ${n.finger}`).join('; ')}`,
    steps: [
      { text: `Найди ${nameBoth(first.midi)}: на клавиатуре из 37 клавиш это ${ORDER[same.length - 1]} ${nameRu(first.midi)} слева.`, frames: same.length },
      ...notes.map(({ midi, finger }) => ({ text: `${finger}, ${FINGER_NAMES[finger]}: ${nameBoth(midi)}.`, frames: 2 })),
      ...(still ? [{ text: 'Рука остаётся на месте: у каждого пальца своя клавиша.', verdict: undefined, frames: 1 }] : []),
    ],
    draw: (step, frame) => step === 0
      ? <Drawing hand={hand} notes={notes} at={null} count={frame + 1} down={false} rest={false} />
      : <Drawing hand={hand} notes={notes} at={Math.min(step, notes.length) - 1} count={0} down={step <= notes.length && frame === 1} rest={step > notes.length} />,
  };
}

interface DrawingProps {
  hand: Hand;
  notes: readonly FingerKey[];
  /** Какая нота сейчас. null: ещё ищем первую на всей клавиатуре. */
  at: number | null;
  /** Сколько одноимённых клавиш уже отсчитали. */
  count: number;
  down: boolean;
  /** Все ноты показаны, рука просто лежит. */
  rest: boolean;
}

function Drawing({ hand, notes, at, count, down, rest }: DrawingProps) {
  const note = notes[at ?? 0]!;
  const x = handX(hand, note);
  const middle = x + (hand === 'right' ? 80 : -80);
  const room = STAGE_W - CARD_W;
  // Не показываем пустоту за краями клавиатуры.
  const left = Math.min(CARD_W, Math.max(STAGE_W - KEYS_W * ZOOM, CARD_W + room / 2 - middle * ZOOM));
  const overview = at === null;
  const p = usePose({
    scale: [overview ? (STAGE_W - 40) / KEYS_W : ZOOM, 0],
    shift: overview ? [20, 170] : [left, 72],
    hand: [x, overview ? 260 : down ? 0 : -5],
    card: [overview ? -CARD_W - 10 : 0, 0],
    // Чёрная клавиша дальше: палец тянется к ней.
    reach: [0, isBlack(note.midi) && !rest ? -45 : 0],
  } satisfies Record<string, Point>);
  const scale = p.scale[0];
  const toStage = (midi: number): number => p.shift[0] + centre(midi) * scale;
  const tips = ON_KEYS.map(([tx, ty], i) => [tx, ty + (i === note.finger - 1 ? p.reach[1] + (down ? 5 : 0) : 0)]) as unknown as Tips;
  const same = sameNotes(note.midi);
  const lit = (midi: number): boolean => (overview ? midi === note.midi && count === same.length : down && midi === note.midi);
  return (
    <>
      <g transform={`translate(${p.shift.join(' ')}) scale(${scale})`}>
        <rect className="case" x={-4} y={-8} width={KEYS_W + 8} height={162} rx={6} />
        {[...KEYS].sort((a, b) => Number(a.black) - Number(b.black)).map((k) => (
          <g key={k.midi} data-midi={k.midi} className={['key', k.black ? 'black' : 'white', lit(k.midi) ? `now ${hand}` : ''].join(' ').trim()}>
            <rect x={k.black ? k.x : k.x + 1} y={0} width={k.black ? k.width : k.width - 2} height={k.black ? 92 : 148} rx={4} />
          </g>
        ))}
        <g transform={`translate(${p.hand.join(' ')})`}>
          <TopHand side={hand} tips={tips} active={overview || rest ? null : note.finger as Finger} />
        </g>
      </g>
      {overview && same.slice(0, count).map((midi, i) => (
        <g key={midi} className={midi === note.midi ? `counter found ${hand}` : 'counter'} transform={`translate(${toStage(midi)} 128)`}>
          <circle r={22} /><text y={10} textAnchor="middle">{i + 1}</text>
        </g>
      ))}
      {!overview && !rest && <text className="key-name" x={Math.min(STAGE_W - 80, Math.max(CARD_W + 80, toStage(note.midi)))} y={46} textAnchor="middle">{nameBoth(note.midi)}</text>}
      <g transform={`translate(${p.card[0]} 0)`}><StaffCard hand={hand} notes={notes} at={at ?? 0} /></g>
    </>
  );
}

/** Та же нота на стане: последняя и две перед ней. */
function StaffCard({ hand, notes, at }: Pick<DrawingProps, 'hand' | 'notes'> & { at: number }) {
  const top = hand === 'right' ? TREBLE_TOP : BASS_TOP;
  const from = Math.max(0, at - 2);
  return (
    <g>
      <rect className="paper-card" width={CARD_W} height={450} />
      <g transform={`translate(0 ${185 - top})`}>
        {[0, 20, 40, 60, 80].map((d) => <line key={d} className="staff-rule" x1={14} x2={CARD_W - 14} y1={top + d} y2={top + d} />)}
        <path className="clef" d={hand === 'right' ? TREBLE : BASS} transform={`translate(18 ${top + 72}) scale(.08 -.08)`} />
        {notes.slice(from, at + 1).map(({ midi }, i) => {
          const { y, ledgers, stemUp, sharp } = placeNote({ midi, hand });
          const side = stemUp ? 1 : -1;
          return (
            <g key={from + i} className={from + i === at ? `staff-note ${hand}` : 'staff-note past'} transform={`translate(${118 + i * 46} 0)`}>
              {ledgers.map((l) => <line key={l} className="staff-rule" x1={-21} x2={21} y1={l} y2={l} />)}
              {sharp && <text x={-32} y={y + 9}>♯</text>}
              <ellipse cx={0} cy={y} rx={14} ry={10} transform={`rotate(-18 0 ${y})`} />
              <line x1={12 * side} x2={12 * side} y1={y - 3 * side} y2={y - 64 * side} />
            </g>
          );
        })}
      </g>
    </g>
  );
}

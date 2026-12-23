import { FINGER_NAMES, type Finger, type FingerKey } from '../../../core/course/animations';
import { isBlack, nameBoth, nameRu } from '../../../core/pitch';
import type { Hand } from '../../../core/score/types';
import { W } from '../../Keyboard';
import { BASS, TREBLE } from '../../play/clefs';
import { BASS_TOP, placeNote, TREBLE_TOP } from '../../play/staffLayout';
import { centre, Counter, Keys, KEYS_W, sameNotes } from './Keys';
import { STAGE_W, type Scene } from './scene';
import { ON_KEYS, TopHand, type Tips } from './TopHand';
import { usePose, type Point } from './usePose';

const CARD_W = 250;
const ZOOM = 1.2;
const ORDER = ['первая', 'вторая', 'третья', 'четвёртая'];

/** Где стоит большой палец, когда палец finger на белой клавише с центром x. */
const thumbAt = (hand: Hand, x: number, finger: number): number => x - (hand === 'right' ? 1 : -1) * (finger - 1) * W;

/**
 * Место руки для каждой ноты. На чёрную клавишу палец тянется с соседней белой:
 * из двух соседних берём ту, при которой рука не сдвигается.
 */
export function handPlaces(hand: Hand, notes: readonly FingerKey[]): number[] {
  const options = notes.map(({ midi, finger }) => (isBlack(midi) ? [midi - 1, midi + 1] : [midi]).map((m) => thumbAt(hand, centre(m), finger)));
  let place = options.find((o) => o.length === 1)?.[0];
  return options.map((o) => (place = place !== undefined && o.includes(place) ? place : o[0]!));
}

export function fingerKeys(hand: Hand, notes: readonly FingerKey[]): Scene {
  const first = notes[0];
  if (!first) throw new Error('В анимации «пальцы на клавишах» нет нот');
  const xs = handPlaces(hand, notes);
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
  const x = handPlaces(hand, notes)[at ?? 0]!;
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
    reach: rest ? [0, 0] : [centre(note.midi) - x - (note.finger - 1) * 40 * (hand === 'right' ? 1 : -1), isBlack(note.midi) ? -45 : 0],
  } satisfies Record<string, Point>);
  const scale = p.scale[0];
  const toStage = (midi: number): number => p.shift[0] + centre(midi) * scale;
  const tips = ON_KEYS.map(([tx, ty], i) => (i === note.finger - 1
    ? [tx + p.reach[0] * (hand === 'right' ? 1 : -1), ty + p.reach[1] + (down ? 5 : 0)]
    : [tx, ty])) as unknown as Tips;
  const same = sameNotes(note.midi);
  const lit = (midi: number): boolean => (overview ? midi === note.midi && count === same.length : down && midi === note.midi);
  return (
    <>
      <g transform={`translate(${p.shift.join(' ')}) scale(${scale})`}>
        <Keys look={(midi) => (lit(midi) ? `now ${hand}` : '')} />
        <g transform={`translate(${p.hand.join(' ')})`}>
          <TopHand side={hand} tips={tips} active={overview || rest ? null : note.finger as Finger} />
        </g>
      </g>
      {overview && same.slice(0, count).map((midi, i) => (
        <Counter key={midi} x={toStage(midi)} y={128} n={i + 1} look={midi === note.midi ? `found ${hand}` : ''} />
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

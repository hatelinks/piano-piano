import type { Finger, FingerKey } from '../../../core/course/animations';
import type { Hand } from '../../../core/score/types';
import { centre, Keys } from './Keys';
import { STAGE_W, type Scene } from './scene';
import { ON_KEYS, TopHand, type Tips } from './TopHand';
import { usePose } from './usePose';

const MIDDLE_C = 60;
const SCALE = 1.35;
const TOP = 78;
/** Оба больших пальца на одной До: стоят рядом, каждый у своего края. */
const APART = 13;

type Turn = FingerKey & { hand: Hand };
const right = (midi: number, finger: Finger): Turn => ({ hand: 'right', midi, finger });
const left = (midi: number, finger: Finger): Turn => ({ hand: 'left', midi, finger });

const frames: (Turn | null)[][] = [
  [null],
  [right(60, 1), right(62, 2), right(64, 3)],
  [left(60, 1), left(59, 2), left(57, 3)],
  [right(64, 3), right(62, 2), right(60, 1), left(59, 2), left(57, 3), left(55, 4)],
];
const TEXTS = [
  'Большие пальцы обеих рук стоят рядом на До (C) первой октавы.',
  'Играет правая рука. Левая ждёт на своих клавишах.',
  'Теперь играет левая. Правая ждёт и не уходит с клавиш.',
  'Мелодия переходит из руки в руку без остановки.',
];

export const handsTurns: Scene = {
  label: 'Две руки на клавиатуре играют по очереди',
  steps: TEXTS.map((text, i) => ({ text, frames: frames[i]!.length, frameMs: 800 })),
  draw: (step, frame) => <Turns turn={frames[step]![frame]!} />,
};

function Turns({ turn }: { turn: Turn | null }) {
  const press = (hand: Hand) => (turn?.hand === hand ? turn.finger : 0);
  const p = usePose({ left: [press('left') ? 0 : 6, 0], right: [press('right') ? 0 : 6, 0] }, { ms: 250 });
  const middle = centre(MIDDLE_C);
  return (
    <>
      <g transform={`translate(${STAGE_W / 2 - middle * SCALE} ${TOP}) scale(${SCALE})`}>
        <Keys look={(midi) => (turn?.midi === midi ? `now ${turn.hand}` : '')} />
        {(['left', 'right'] as const).map((hand) => {
          const active = turn?.hand === hand ? turn.finger : null;
          const tips = ON_KEYS.map(([x, y], i) => [i ? x : APART, y + (i + 1 === active ? 5 : 0)]) as unknown as Tips;
          return <g key={hand} transform={`translate(${middle} ${p[hand][0]})`}><TopHand side={hand} tips={tips} active={active} /></g>;
        })}
      </g>
      {(['left', 'right'] as const).map((hand) => (
        <text key={hand} className={turn?.hand === hand ? `turn-name ${hand}` : 'turn-name'} x={hand === 'left' ? 200 : 600} y={46} textAnchor="middle">
          {hand === 'left' ? 'левая' : 'правая'}{turn && (turn.hand === hand ? ' играет' : ' ждёт')}
        </text>
      ))}
    </>
  );
}

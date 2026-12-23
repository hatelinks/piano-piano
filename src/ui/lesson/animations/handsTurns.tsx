import type { Finger, FingerKey } from '../../../core/course/animations';
import type { Hand } from '../../../core/score/types';
import { centre, Keys } from './Keys';
import { STAGE_W, type Scene } from './scene';
import { ON_KEYS, TopHand, type Tips } from './TopHand';
import { usePose } from './usePose';

/** Где стоят большие пальцы: на соседних клавишах, До и Си. */
const THUMB = { right: 60, left: 59 } as const;
const SCALE = 1.35;
const TOP = 78;

type Turn = FingerKey & { hand: Hand };
const right = (midi: number, finger: Finger): Turn => ({ hand: 'right', midi, finger });
const left = (midi: number, finger: Finger): Turn => ({ hand: 'left', midi, finger });

const frames: (Turn | null)[][] = [
  [null],
  [right(60, 1), right(62, 2), right(64, 3)],
  [left(59, 1), left(57, 2), left(55, 3)],
  [right(64, 3), right(62, 2), right(60, 1), left(59, 1), left(57, 2), left(55, 3)],
];
const TEXTS = [
  'Большие пальцы стоят рядом: правый на До (C) первой октавы, левый на Си (B).',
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
  const middle = (centre(THUMB.left) + centre(THUMB.right)) / 2;
  return (
    <>
      <g transform={`translate(${STAGE_W / 2 - middle * SCALE} ${TOP}) scale(${SCALE})`}>
        <Keys look={(midi) => (turn?.midi === midi ? `now ${turn.hand}` : '')} />
        {(['left', 'right'] as const).map((hand) => {
          const active = turn?.hand === hand ? turn.finger : null;
          const tips = ON_KEYS.map(([x, y], i) => [x, y + (i + 1 === active ? 5 : 0)]) as unknown as Tips;
          return <g key={hand} transform={`translate(${centre(THUMB[hand])} ${p[hand][0]})`}><TopHand side={hand} tips={tips} active={active} /></g>;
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

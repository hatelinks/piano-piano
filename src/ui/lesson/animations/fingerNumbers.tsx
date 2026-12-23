import { FINGER_NAMES, type Finger } from '../../../core/course/animations';
import type { Hand } from '../../../core/score/types';
import type { Scene } from './scene';
import { FINGERS, SPREAD, TopHand, type Tips } from './TopHand';
import { usePose } from './usePose';

const capital = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

export function fingerNumbers(hand: Hand | 'both'): Scene {
  const hands: Hand[] = hand === 'both' ? ['left', 'right'] : [hand];
  return {
    label: hand === 'both' ? 'Две руки сверху, пальцы пронумерованы от 1 до 5' : `${hand === 'right' ? 'Правая' : 'Левая'} рука сверху, пальцы пронумерованы от 1 до 5`,
    steps: [
      { text: `У каждого пальца свой номер, от 1 до 5.${hand === 'both' ? ' Счёт на обеих руках начинается с большого.' : ' Счёт начинается с большого.'}`, frames: 1 },
      ...FINGERS.map((f) => ({ text: `${f}: ${FINGER_NAMES[f]}.${f < 5 ? '' : ' Он самый слабый, не торопи его.'}`, frames: 4 })),
      { text: `${capital(FINGER_NAMES[1])} всегда 1, ${FINGER_NAMES[5]} всегда 5. Эти номера будут рядом с нотами и на клавишах.`, frames: 1 },
    ],
    draw: (step, frame) => {
      const active = step >= 1 && step <= 5 ? step as Finger : null;
      return <Numbers hands={hands} active={active} down={frame % 2 === 1} />;
    },
  };
}

function Numbers({ hands, active, down }: { hands: Hand[]; active: Finger | null; down: boolean }) {
  // Палец сгибается: сверху он кажется короче.
  const bent = (f: Finger): number => (active === f && down ? (f === 1 ? 10 : 24) : 0);
  const pose = usePose(Object.fromEntries(FINGERS.map((f) => {
    const [x, y] = SPREAD[f - 1]!;
    return [f, [x, y + bent(f)] as const];
  })));
  const tips = FINGERS.map((f) => pose[f]!) as unknown as Tips;
  return hands.map((side) => {
    const center = hands.length === 1 ? 400 : side === 'left' ? 215 : 585;
    return (
      <g key={side}>
        <g transform={`translate(${center - (side === 'right' ? 1 : -1) * 78 * 1.35} -40) scale(1.35)`}>
          <TopHand side={side} tips={tips} active={active} />
        </g>
        <text className="hand-name" x={center + (side === 'right' ? -120 : 120)} y={430} textAnchor="middle">{side === 'right' ? 'правая' : 'левая'}</text>
      </g>
    );
  });
}

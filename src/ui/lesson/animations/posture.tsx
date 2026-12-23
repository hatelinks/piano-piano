import type { Scene } from './scene';
import { usePose, type Point, type Pose } from './usePose';

/** Человек сбоку, лицом к клавишам. Точки: суставы. */
const good = {
  head: [212, 60], shoulder: [203, 124], hip: [200, 238], knee: [306, 246], ankle: [302, 346], toe: [340, 360],
  elbow: [226, 194], wrist: [318, 190], tip: [370, 193],
} satisfies Pose;
type Body = { [K in keyof typeof good]: Point };

const deep: Body = { ...good, head: [172, 60], shoulder: [162, 124], hip: [152, 238], knee: [262, 246], ankle: [262, 346], toe: [300, 360], elbow: [206, 196] };
const tucked: Body = { ...good, ankle: [236, 330], toe: [262, 360] };
const slouched: Body = { ...good, head: [270, 98], shoulder: [240, 146], elbow: [236, 222], wrist: [318, 206] };
const lowElbow: Body = { ...good, elbow: [216, 232], wrist: [312, 214] };
const tense: Body = { ...good, head: [214, 66], shoulder: [208, 104], elbow: [212, 176], wrist: [314, 172] };

const frames: { pose: Body; guide?: 'back' | 'arm' | 'floor' }[][] = [
  [{ pose: deep }, { pose: good }],
  [{ pose: tucked }, { pose: good, guide: 'floor' }],
  [{ pose: slouched }, { pose: good, guide: 'back' }],
  [{ pose: lowElbow }, { pose: good, guide: 'arm' }],
  [{ pose: slouched }],
  [{ pose: tense }],
  [{ pose: good }],
];

export const posture: Scene = {
  label: 'Человек сидит за клавиатурой, вид сбоку',
  steps: [
    { text: 'Сядь напротив середины клавиатуры, на переднюю половину стула.', frames: 2 },
    { text: 'Поставь стопы на пол целиком.', frames: 2 },
    { text: 'Выпрями спину, плечи опусти и расслабь.', frames: 2 },
    { text: 'Локоть на высоте клавиш. Если стол высокий, подложи на стул подушку.', frames: 2 },
    { text: 'Не сутулься и не наклоняйся к клавишам.', verdict: 'wrong', frames: 1 },
    { text: 'Не поднимай плечи: руки быстро устанут.', verdict: 'wrong', frames: 1 },
    { text: 'Спина прямая, плечи внизу, локоть на высоте клавиш, стопы на полу.', verdict: 'right', frames: 1 },
  ],
  draw: (step, frame) => <Posture {...frames[step]![frame]!} />,
};

const line = (...points: Point[]): string => `M${points.map((p) => p.join(' ')).join('L')}`;

function Posture({ pose, guide }: (typeof frames)[number][number]) {
  const p = usePose(pose);
  return (
    <g transform="translate(120 20) scale(1.1)">
      <path className="floor" d="M-60 372H580" />
      <g className="furniture">
        <rect x={108} y={264} width={130} height={16} rx={8} />
        <path d="M124 280V368M222 280V368" />
        <rect x={346} y={214} width={210} height={14} rx={5} />
        <path d="M368 228V368M536 228V368" />
      </g>
      <rect className="case" x={350} y={194} width={112} height={20} rx={4} />
      <rect className="white-key" x={352} y={190} width={70} height={9} rx={2} />
      <g className="body">
        <path className="trousers" strokeWidth={40} d={line(p.hip, p.knee)} />
        <path className="trousers" strokeWidth={30} d={line(p.knee, p.ankle)} />
        <path className="shoe" strokeWidth={20} d={line([p.ankle[0], p.toe[1] - 1], p.toe)} />
        <path className="skin" strokeWidth={22} d={line(p.shoulder, p.head)} />
        <path className="shirt" strokeWidth={56} d={line(p.hip, p.shoulder)} />
        <circle className="skin-fill" cx={p.head[0]} cy={p.head[1]} r={32} />
        <path className="hair" transform={`translate(${p.head[0]} ${p.head[1]})`} d="M22 -25A34 34 0 1 0 -20 29C-14 16 -14 4 -8 -4C4 -6 16 -12 22 -25Z" />
        <circle className="eye" cx={p.head[0] + 19} cy={p.head[1] - 1} r={3} />
        <path className="sleeve-edge" strokeWidth={33} d={line(p.shoulder, p.elbow)} />
        <path className="skin" strokeWidth={20} d={line(p.elbow, p.wrist)} />
        <path className="skin" strokeWidth={16} d={`M${p.wrist.join(' ')}Q${p.wrist[0] + 34} ${p.wrist[1] - 14} ${p.tip.join(' ')}`} />
        <path className="sleeve" strokeWidth={27} d={line(p.shoulder, p.elbow)} />
      </g>
      {guide === 'back' && <path className="guide" d="M160 20V250" />}
      {guide === 'arm' && <path className="guide" d="M250 168H440" />}
      {guide === 'floor' && <path className="guide" d="M272 372H372" />}
    </g>
  );
}

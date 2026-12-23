import type { Scene } from './scene';
import { usePose, type Point, type Pose } from './usePose';

/** Кисть сбоку. У пальца: основание, средний сустав, крайний сустав, подушечка. */
const round = {
  arm: [-120, 196], wrist: [190, 204], base: [318, 172], mid: [388, 176], end: [414, 222], tip: [410, 276],
  thumbBase: [226, 222], thumbMid: [296, 256], thumbTip: [358, 278], key: [0, 0], ball: [340, 232], ballSize: [0, 0],
} satisfies Pose;
type HandPose = { [K in keyof typeof round]: Point };

const lift = (pose: HandPose, by: number): HandPose => Object.fromEntries(
  Object.entries(pose).map(([name, [x, y]]) => [name, name === 'key' || name === 'ballSize' ? [x, y] : [x, y - by]]),
) as unknown as HandPose;

const flat: HandPose = { ...round, base: [318, 218], mid: [392, 238], end: [444, 256], tip: [494, 276], wrist: [190, 222], arm: [-120, 214], thumbBase: [230, 246], thumbMid: [300, 268], thumbTip: [362, 279] };
const sagging: HandPose = { ...round, arm: [-120, 262], wrist: [196, 290], base: [316, 196], mid: [384, 186], thumbBase: [234, 282], thumbMid: [298, 276] };
const pressed: HandPose = { ...round, base: [318, 175], mid: [387, 184], end: [413, 234], tip: [410, 290], key: [0, 14] };

const frames: HandPose[][] = [
  [lift(flat, 70), { ...lift(round, 70), ballSize: [50, 0] }],
  [lift(round, 70), round],
  [flat],
  [sagging],
  [round, pressed, round, pressed],
  [round],
];

export const handShape: Scene = {
  label: 'Кисть руки над клавишами, вид сбоку',
  steps: [
    { text: 'Представь, что держишь мячик: пальцы округлые, ладонь не сжата.', frames: 2 },
    { text: 'Опусти руку на клавиши и сохрани эту форму. Клавиш касаются кончики пальцев.', frames: 2 },
    { text: 'Прямые пальцы лежат плашмя: так трудно играть ровно.', verdict: 'wrong', frames: 1 },
    { text: 'Запястье провисло ниже клавиш: рука напрягается.', verdict: 'wrong', frames: 1 },
    { text: 'Нажимай одним пальцем. Запястье остаётся на месте.', frames: 4 },
    { text: 'Пальцы округлые, запястье ровное, рука свободная.', verdict: 'right', frames: 1 },
  ],
  draw: (step, frame) => <Side pose={frames[step]![frame]!} />,
};

const shift = (p: Point, dx: number, dy = 0): string => `${p[0] + dx} ${p[1] + dy}`;

function Side({ pose }: { pose: HandPose }) {
  const p = usePose(pose);
  const finger = (dx: number, dy: number, tipY = p.tip[1]) =>
    `M${shift(p.base, dx, dy)}L${shift(p.mid, dx, dy)}L${shift(p.end, dx, dy / 2)}L${p.tip[0] + dx} ${tipY}`;
  // Соседние пальцы стоят на своих клавишах и не опускаются вместе с нажатой.
  const rest = p.tip[1] - p.key[1];
  const near = (extra: number) => (
    <>
      <path strokeWidth={56 + extra} d={`M${shift(p.arm, 0)}L${shift(p.wrist, 0)}`} />
      <path strokeWidth={62 + extra} d={`M${shift(p.wrist, 6)}L${shift(p.base, -14, 10)}`} />
      <path strokeWidth={34 + extra} d={finger(0, 0)} />
    </>
  );
  const thumb = (extra: number) => <path strokeWidth={32 + extra} d={`M${shift(p.thumbBase, 0)}L${shift(p.thumbMid, 0)}L${shift(p.thumbTip, 0)}`} />;
  return (
    <g transform="translate(60 44) scale(1.1)">
      <rect className="case" x={330} y={318} width={400} height={60} rx={6} />
      <rect className="black-key" x={520} y={270} width={210} height={40} rx={5} />
      <rect className="white-key back" x={334} y={294} width={396} height={26} rx={4} />
      <g className="hand far">{[[26, 14], [16, 2], [10, -6]].map(([dx, dy]) => (
        <g key={dx}>
          <path className="outline" strokeWidth={36} d={finger(dx!, dy!, rest)} />
          <path strokeWidth={30} d={finger(dx!, dy!, rest)} />
        </g>
      ))}</g>
      <rect className="white-key" x={330} y={296 + p.key[1]} width={400} height={26} rx={4} />
      {p.ballSize[0] > 1 && <circle className="ball" cx={p.ball[0]} cy={p.ball[1]} r={p.ballSize[0]} />}
      <g className="hand contour">{near(5)}{thumb(5)}</g>
      <g className="hand">{near(0)}{thumb(0)}</g>
    </g>
  );
}

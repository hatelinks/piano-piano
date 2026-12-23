import type { RhythmNote } from '../../../core/course/animations';
import type { Scene, SceneStep } from './scene';
import { usePose } from './usePose';

const WORDS = ['раз', 'два', 'три', 'четыре'];
const LEFT = 60;
const ROOM = 680;
const BEAT_MS = 900;

const NOTES: Record<string, string> = {
  4: 'Целая: четыре счёта.', 3: 'Половинная с точкой: три счёта.', 2: 'Половинная: два счёта.', 1.5: 'Четверть с точкой: полтора счёта.',
  1: 'Четверть: один счёт.', 0.5: 'Восьмая: половина счёта. Две восьмые: «раз-и».',
};
const RESTS: Record<string, string> = { 4: 'четыре счёта', 3: 'три счёта', 2: 'два счёта', 1.5: 'полтора счёта', 1: 'один счёт', 0.5: 'половину счёта' };

const describe = ({ beats, rest }: RhythmNote): string => {
  const text = rest ? RESTS[beats] : NOTES[beats];
  if (!text) throw new Error(`Нет подписи для длины ${beats}`);
  return rest ? `Пауза на ${text}: отпусти клавишу и считай дальше.` : text;
};

export function rhythm(pattern: readonly RhythmNote[]): Scene {
  if (!pattern.length) throw new Error('В анимации «ритм» нет нот');
  let at = 0;
  const placed = pattern.map((n) => {
    const start = at;
    at += n.beats;
    return { ...n, start };
  });
  const total = at;
  // «и» считаем вслух, только если на половине счёта что-то начинается.
  const tick = placed.some((n) => n.start % 1 !== 0) || total % 1 !== 0 ? 0.5 : 1;
  const ticks = total / tick;
  const kinds = placed.filter((n, i) => placed.findIndex((m) => m.beats === n.beats && !m.rest === !n.rest) === i);
  const steps: SceneStep[] = [
    ...kinds.map((n) => ({ text: describe(n), frames: 1 })),
    { text: 'Теперь подряд. Считай вслух ровно и держи ноту, пока идёт её полоска.', frames: ticks + 1, frameMs: BEAT_MS * tick },
  ];
  return {
    label: `Ритм: ${pattern.map(describe).join(' ')}`,
    steps,
    draw: (step, frame) => {
      const kind = kinds[step];
      return <Rhythm notes={placed} total={total} tick={tick} now={kind ? null : frame * tick} only={kind ?? null} />;
    },
  };
}

type Placed = RhythmNote & { start: number };

interface RhythmProps {
  notes: readonly Placed[];
  total: number;
  tick: number;
  /** Доля, которая звучит сейчас. null: показываем одну ноту. */
  now: number | null;
  only: Placed | null;
}

function Rhythm({ notes, total, tick, now, only }: RhythmProps) {
  const unit = ROOM / total;
  const x = (beat: number): number => LEFT + beat * unit;
  // Полоска доходит до конца счёта ровно к следующему счёту.
  const { head } = usePose({ head: [now === null ? 0 : Math.min(total, now + tick), 0] }, { ms: now !== null ? BEAT_MS * tick : 1, even: true });
  const reached = now === null ? null : now >= total ? total : head[0];
  const long = total / tick > 8;
  return (
    <>
      <rect className="paper-card" x={20} y={40} width={760} height={230} rx={18} />
      <line className="staff-rule" x1={40} x2={760} y1={190} y2={190} />
      {notes.map((n) => {
        const end = n.start + n.beats;
        const active = only ? only.start === n.start : now !== null && now >= n.start && now < end;
        const fill = only ? (active ? 1 : 0) : Math.min(1, Math.max(0, ((reached ?? 0) - n.start) / n.beats));
        const width = n.beats * unit - 10;
        return (
          <g key={n.start} className={['beat-note', active ? 'active' : '', n.rest ? 'rest' : ''].join(' ').trim()} data-beats={n.beats}>
            <Glyph x={x(n.start) + Math.min(30, width / 2)} beats={n.beats} rest={!!n.rest} />
            <rect className="length" x={x(n.start) + 2} y={290} width={width} height={26} rx={13} />
            {fill > 0 && <rect className="filled" x={x(n.start) + 2} y={290} width={Math.max(12, width * fill)} height={26} rx={Math.min(13, Math.max(12, width * fill) / 2)} />}
          </g>
        );
      })}
      {Array.from({ length: Math.ceil(total / tick) }, (_, i) => {
        const beat = i * tick;
        const said = now !== null ? now === beat : only !== null && beat >= only.start && beat < only.start + only.beats;
        const number = Math.floor(beat) % 4;
        return (
          <text key={beat} className={said ? 'count-word now' : 'count-word'} x={x(beat) + Math.min(30, (unit * tick) / 2)} y={374} textAnchor="middle">
            {beat % 1 ? 'и' : long || unit < 100 ? number + 1 : WORDS[number]}
          </text>
        );
      })}
    </>
  );
}

function Glyph({ x, beats, rest }: { x: number; beats: number; rest: boolean }) {
  const dotted = beats === 1.5 || beats === 3;
  const dot = dotted && <circle cx={x + 30} cy={rest ? 180 : 182} r={5} />;
  if (rest) {
    if (beats >= 2) return <><rect x={x - 17} y={beats === 4 ? 190 : 176} width={34} height={14} />{dot}</>;
    if (beats === 0.5) return <><circle cx={x - 8} cy={166} r={7} /><path className="stroke" d={`M${x - 8} 170Q${x + 4} 176 ${x + 12} 160L${x} 214`} /></>;
    return <><path d={`M${x - 8} 142L${x + 10} 166Q${x - 2} 178 ${x + 13} 198Q${x - 8} 190 ${x + 1} 214Q${x - 22} 200 ${x - 4} 190L${x - 14} 174Q${x + 2} 162 ${x - 8} 142Z`} />{dot}</>;
  }
  return (
    <>
      <ellipse className={beats >= 2 ? 'open' : ''} cx={x} cy={190} rx={beats >= 2 ? 16 : 18} ry={beats >= 2 ? 11 : 13} transform={`rotate(-18 ${x} 190)`} />
      {beats < 4 && <line x1={x + 16} x2={x + 16} y1={185} y2={96} />}
      {beats === 0.5 && <path className="stroke" d={`M${x + 16} 98q3 20 17 32t2 30`} />}
      {dot}
    </>
  );
}

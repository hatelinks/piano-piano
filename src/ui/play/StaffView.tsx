import { memo, useMemo, type Ref } from 'react';
import type { NoteState } from '../../core/game/types';
import { nameBoth } from '../../core/pitch';
import { restsOf, type Rest } from '../../core/score/rests';
import { rangeBeats, type BarRange, type ScoreNote, type Song } from '../../core/score/types';
import { BASS, TREBLE } from './clefs';
import { BAR_GAP, BASS_TOP, BEAT_W, HEAD_W, HEIGHT, nowX, placeNote, tightNotes, TREBLE_TOP } from './staffLayout';
import { useAspect } from './useAspect';

export interface SongViewProps {
  song: Song;
  range: BarRange;
  /** Состояния нот ученика. Нот второй руки здесь нет. */
  states: ReadonlyMap<string, NoteState>;
  target: ReadonlySet<string>;
  names: boolean;
  /** Ошибочно нажатая клавиша. */
  wrong: number | null;
  /** Двигающаяся группа: её каждый кадр сдвигает экран игры. */
  moving: Ref<SVGGElement>;
  /** Растёт, когда меняются состояния: сами объекты те же. */
  version: number;
}

/** Сдвиг группы для доли beat. */
export const staffShift = (beat: number): string => `translate(${-beat * BEAT_W} 0)`;

export const LINES = [TREBLE_TOP, BASS_TOP].flatMap((top) => [0, 20, 40, 60, 80].map((d) => top + d));

export const StaffView = memo(function StaffView({ song, range, states, target, names, wrong, moving }: SongViewProps) {
  const { ref, aspect } = useAspect<SVGSVGElement>();
  const width = HEIGHT * aspect;
  const x0 = nowX(width);
  const { start, end } = rangeBeats(song, range);
  const notes = song.notes.filter((n) => n.beat >= start && n.beat < end);
  const rests = useMemo(() => restsOf(song), [song]);
  const tight = useMemo(() => tightNotes(song), [song]);
  const bars = Array.from({ length: range.to - range.from + 1 }, (_, i) => start + (i + 1) * song.beatsPerBar);
  const first = notes.find((n) => target.has(n.id));
  const wrongPlace = wrong !== null && first ? placeNote({ midi: wrong, hand: first.hand }) : null;
  return (
    <svg ref={ref} className="song-view staff" viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label="Нотный стан">
      <rect className="now-line" x={x0 - 21} y={0} width={42} height={HEIGHT} />
      {LINES.map((y) => <line key={y} className="staff-line" x1={0} x2={width} y1={y} y2={y} />)}
      <g transform={`translate(${x0} 0)`}>
        <g ref={moving}>
          {bars.map((b) => <line key={b} className={b === end ? 'bar-line last' : 'bar-line'} x1={b * BEAT_W - BAR_GAP} x2={b * BEAT_W - BAR_GAP} y1={TREBLE_TOP} y2={BASS_TOP + 80} />)}
          {rests.filter((r) => r.beat >= start && r.beat < end).map((r) => <RestSign key={`${r.hand}-${r.beat}`} rest={r} beatsPerBar={song.beatsPerBar} />)}
          {notes.map((n) => <Note key={n.id} note={n} state={states.get(n.id)} now={target.has(n.id)} names={names} tight={tight.has(n.id)} />)}
        </g>
        {wrongPlace && (
          <g className="wrong-note" transform={`translate(48 ${Math.min(HEIGHT - 18, Math.max(18, wrongPlace.y))})`}>
            <circle r={16} /><text y={7} textAnchor="middle">✕</text>
          </g>
        )}
      </g>
      <StaffHead beatsPerBar={song.beatsPerBar} />
    </svg>
  );
});

/** Ключи и размер. Без beatsPerBar только ключи. */
export function StaffHead({ beatsPerBar }: { beatsPerBar?: number }) {
  return (
    <>
      <rect className="paper" width={HEAD_W} height={HEIGHT} />
      {LINES.map((y) => <line key={y} className="staff-line" x1={24} x2={HEAD_W} y1={y} y2={y} />)}
      <line className="bar-line" x1={25} x2={25} y1={TREBLE_TOP} y2={BASS_TOP + 80} />
      <path className="ink" d={TREBLE} transform={`translate(40 ${TREBLE_TOP + 72}) scale(.08 -.08)`} />
      <path className="ink" d={BASS} transform={`translate(40 ${BASS_TOP + 72}) scale(.08 -.08)`} />
      {beatsPerBar && [TREBLE_TOP, BASS_TOP].map((top) => [0, 40].map((d) => <text key={top + d} className="meter-digit" x={160} y={top + d + 37} textAnchor="middle">{d ? 4 : beatsPerBar}</text>))}
    </>
  );
}

/** Знак паузы посередине стана своей руки. */
export function RestSign({ rest: { hand, beat, beats, wholeBar }, beatsPerBar }: { rest: Rest; beatsPerBar: number }) {
  const x = wholeBar ? (beat + beatsPerBar / 2) * BEAT_W - BAR_GAP : beat * BEAT_W;
  const top = hand === 'right' ? TREBLE_TOP : BASS_TOP;
  return (
    <g className="rest" transform={`translate(${x} ${top + 40})`} data-rest={beats}>
      {/* На целый такт знак висит под линейкой, половинный лежит на средней. */}
      {wholeBar ? <rect x={-15} y={-20} width={30} height={10} />
        : beats === 2 ? <rect x={-15} y={-10} width={30} height={10} />
        : beats === 1 ? <path transform="scale(.85)" d="M-8 -36L10 -12Q-2 0 13 20Q-8 12 1 36Q-22 22 -4 12L-14 -4Q2 -16 -8 -36Z" />
        : <><circle cx={-6} cy={-10} r={5.5} /><path className="rest-stroke" d="M-6 -6Q4 -2 10 -14L1 24" /></>}
    </g>
  );
}

const TIMING = { early: 'рано', onTime: '', late: 'поздно' } as const;

/** Класс, значок сверху и подпись: состояние видно не только по цвету. */
export function look(note: ScoreNote, state: NoteState | undefined, now: boolean): { cls: string; sign: string; word: string } {
  if (!state) return { cls: 'app', sign: '', word: '' };
  if (state.status === 'missed') return { cls: 'missed', sign: '–', word: 'пропуск' };
  if (state.status === 'hit') return { cls: state.mistakes.length ? 'fixed' : 'hit', sign: state.mistakes.length ? '↻' : '✓', word: state.timing ? TIMING[state.timing] : '' };
  return { cls: now ? 'now' : 'next', sign: String(note.finger), word: '' };
}

export function Note({ note, state, now, names, tight }: { note: ScoreNote; state: NoteState | undefined; now: boolean; names: boolean; tight: boolean }) {
  const { y, ledgers, stemUp, sharp } = placeNote(note);
  const { cls, sign, word } = look(note, state, now);
  const open = note.beats >= 2;
  const left = note.hand === 'left';
  const side = stemUp ? 1 : -1;
  // Знак ставим над станом правой руки и под подписью левой, чтобы руки не путались.
  const label = word || (names ? nameBoth(note.midi) : '');
  return (
    <g className={`note ${cls} ${note.hand}`} transform={`translate(${note.beat * BEAT_W} 0)`} data-id={note.id} data-midi={note.midi} data-beat={note.beat} data-state={state ? (now ? 'now' : state.status) : 'app'}>
      {ledgers.map((l) => <line key={l} className="ledger" x1={-25} x2={25} y1={l} y2={l} />)}
      {sharp && <text className="sharp" x={-33} y={y + 10}>♯</text>}
      <ellipse className={open ? 'head open' : 'head'} cx={0} cy={y} rx={open ? 13 : 15} ry={open ? 9 : 11} transform={`rotate(-18 0 ${y})`} />
      {note.beats < 4 && <line className="stem" x1={13 * side} x2={13 * side} y1={y - 3 * side} y2={y - 72 * side} />}
      {note.beats === 0.5 && <path className="flag" d={`M${13 * side} ${y - 72 * side}q2 ${16 * side} 14 ${26 * side}t2 ${26 * side}`} />}
      {note.beats % 1 === 0.5 && note.beats > 1 && <circle className="dot" cx={27} cy={y - 5} r={4} />}
      {sign && !left && <text className="sign" y={36} textAnchor="middle">{sign}</text>}
      <text className={tight ? 'name short' : 'name'} y={left ? 338 : 212} textAnchor="middle">{left && sign ? `${label} ${sign}`.trim() : label}</text>
    </g>
  );
}

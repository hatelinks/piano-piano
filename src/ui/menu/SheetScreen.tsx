import { useLayoutEffect, useRef, useState } from 'react';
import { routeHash } from '../../core/nav';
import { restsOf } from '../../core/score/rests';
import type { Song } from '../../core/score/types';
import { BAR_GAP, BASS_TOP, BEAT_W, HEAD_W, HEIGHT, tightNotes, TREBLE_TOP } from '../play/staffLayout';
import { LINES, Note, RestSign, StaffHead } from '../play/StaffView';

/** Сколько тактов в строке, чтобы ноты оставались крупными. */
const barsPerRow = (width: number, small: boolean): number => (width >= (small ? 900 : 1500) ? 4 : width >= (small ? 480 : 640) ? 2 : 1);

/** Ноты по строкам. Сколько тактов в строке, зависит от ширины места. small: ноты мельче, чтобы упражнение было видно целиком. */
export function Sheet({ song, names, small = false }: { song: Song; names: boolean; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [perRow, setPerRow] = useState(2);
  // Первую ширину берём до показа, иначе ноты на миг мелькнут не в том размере.
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([e]) => setPerRow(barsPerRow(e!.contentRect.width, small)));
    const { paddingLeft, paddingRight } = getComputedStyle(box.current!);
    setPerRow(barsPerRow(box.current!.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight), small));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [small]);
  // Мелкие подписи у восьмых не прочитать: в маленьких нотах их не пишем.
  const labels = names && !(small && tightNotes(song).size);
  const rows = Array.from({ length: Math.ceil(song.bars / perRow) }, (_, i) => i * perRow);
  return (
    <div ref={box} className="sheet">
      {rows.map((first) => <Row key={first} song={song} first={first} count={Math.min(perRow, song.bars)} names={labels} />)}
    </div>
  );
}

/** Ноты песни целиком: можно читать и играть самому, без подсказок и оценки. */
export function SheetScreen({ song }: { song: Song }) {
  const [names, setNames] = useState(false);
  return (
    <>
      <a className="back" href={routeHash({ at: 'songs' })}>← Все песни</a>
      <div>
        <h1>{song.title}</h1>
        <p className="muted">{song.author}</p>
      </div>
      <label className="switch"><input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} />Названия нот</label>
      <Sheet song={song} names={names} />
    </>
  );
}

/** Строка нот. first: сколько тактов до неё. Неполная строка не растягивается. */
function Row({ song, first, count, names }: { song: Song; first: number; count: number; names: boolean }) {
  const barW = song.beatsPerBar * BEAT_W;
  const x0 = HEAD_W + BAR_GAP;
  const width = HEAD_W + count * barW;
  const last = Math.min(song.bars, first + count);
  const right = HEAD_W + (last - first) * barW;
  const tight = tightNotes(song);
  const start = first * song.beatsPerBar;
  return (
    <svg className="staff" viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={last - first > 1 ? `Такты ${first + 1}–${last}` : `Такт ${last}`}>
      {LINES.map((y) => <line key={y} className="staff-line" x1={HEAD_W} x2={right} y1={y} y2={y} />)}
      <StaffHead beatsPerBar={first ? undefined : song.beatsPerBar} />
      <text className="bar-number" x={HEAD_W} y={TREBLE_TOP - 28}>{first + 1}</text>
      {Array.from({ length: last - first }, (_, i) => {
        const x = HEAD_W + (i + 1) * barW - (first + i + 1 === song.bars ? 4 : 1.5);
        return <line key={i} className={first + i + 1 === song.bars ? 'bar-line last' : 'bar-line'} x1={x} x2={x} y1={TREBLE_TOP} y2={BASS_TOP + 80} />;
      })}
      <g transform={`translate(${x0 - start * BEAT_W} 0)`}>
        {restsOf(song).filter((r) => r.beat >= start && r.beat < last * song.beatsPerBar).map((r) => <RestSign key={`${r.hand}-${r.beat}`} rest={r} beatsPerBar={song.beatsPerBar} />)}
        {song.notes.filter((n) => n.beat >= start && n.beat < last * song.beatsPerBar).map((n) => <Note key={n.id} note={n} state={undefined} now={false} names={names} tight={tight.has(n.id)} />)}
      </g>
    </svg>
  );
}

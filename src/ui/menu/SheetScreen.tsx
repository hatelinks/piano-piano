import { useEffect, useRef, useState } from 'react';
import { routeHash } from '../../core/nav';
import type { Song } from '../../core/score/types';
import { BAR_GAP, BASS_TOP, BEAT_W, HEAD_W, HEIGHT, TREBLE_TOP } from '../play/staffLayout';
import { LINES, Note, StaffHead } from '../play/StaffView';

/** Сколько тактов в строке, чтобы ноты оставались крупными. */
const barsPerRow = (width: number): number => (width >= 1500 ? 4 : width >= 640 ? 2 : 1);

/** Ноты по строкам. Сколько тактов в строке, зависит от ширины места. */
export function Sheet({ song, names }: { song: Song; names: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [perRow, setPerRow] = useState(2);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setPerRow(barsPerRow(e!.contentRect.width)));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const rows = Array.from({ length: Math.ceil(song.bars / perRow) }, (_, i) => i * perRow);
  return (
    <div ref={box} className="sheet">
      {rows.map((first) => <Row key={first} song={song} first={first} count={Math.min(perRow, song.bars)} names={names} />)}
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
        {song.notes.filter((n) => n.beat >= start && n.beat < last * song.beatsPerBar).map((n) => <Note key={n.id} note={n} state={undefined} now={false} names={names} />)}
      </g>
    </svg>
  );
}

import { memo } from 'react';
import { rangeBeats } from '../../core/score/types';
import { keyLayout } from '../Keyboard';
import { look, type SongViewProps } from './StaffView';
import { useAspect } from './useAspect';

/** Высота четверти в единицах клавиатуры. */
const BEAT_H = 42;

/** Ноты падают вниз, на линию над клавишами. */
export const fallingShift = (beat: number): string => `translate(0 ${beat * BEAT_H})`;

interface Props extends SongViewProps { from: number; to: number }

export const FallingView = memo(function FallingView({ song, range, states, target, moving, from, to }: Props) {
  const { ref, aspect } = useAspect<SVGSVGElement>();
  const { keys, width } = keyLayout(from, to);
  const height = width / aspect;
  const { start, end } = rangeBeats(song, range);
  const place = new Map(keys.map((k) => [k.midi, k]));
  return (
    <svg ref={ref} className="song-view falling" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Падающие ноты">
      {keys.filter((k) => k.midi % 12 === 0 || k.midi % 12 === 5).map((k) => <line key={k.midi} className="lane" x1={k.x} x2={k.x} y1={0} y2={height} />)}
      <g transform={`translate(0 ${height})`}>
        <g ref={moving}>
          {song.notes.filter((n) => n.beat >= start && n.beat < end).map((n) => {
            const k = place.get(n.midi);
            if (!k) return null;
            const { cls, sign } = look(n, states.get(n.id), target.has(n.id));
            const h = n.beats * BEAT_H - 4;
            const bottom = -n.beat * BEAT_H - 2;
            return (
              <g key={n.id} className={`block ${cls} ${n.hand}`} data-id={n.id} data-midi={n.midi} data-beat={n.beat}>
                <rect x={k.x + 3} y={bottom - h} width={k.width - 6} height={h} rx={6} />
                {sign && <text x={k.x + k.width / 2} y={bottom - h / 2 + 6} textAnchor="middle">{sign}</text>}
              </g>
            );
          })}
        </g>
      </g>
      <line className="hit-line" x1={0} x2={width} y1={height - 1.5} y2={height - 1.5} />
    </svg>
  );
});

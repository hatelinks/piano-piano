import { useState } from 'react';
import { routeHash } from '../../core/nav';
import { songProgress } from '../../core/progress/progress';
import type { Progress, SongProgress } from '../../core/progress/types';
import { SHELVES, type Difficulty, type Shelf, type SongEntry } from '../../core/score/songs';
import type { Input } from '../check/useInput';
import { KeyboardStatus } from '../KeyboardStatus';
import { Stars } from './Stars';

const DIFFICULTY: Record<Difficulty, string> = { easy: 'Простая', medium: 'Средняя', hard: 'Сложная' };

/** «Играть»: с подсказками и оценкой. «Ноты»: песня целиком, как на бумаге. */
type Mode = 'play' | 'notes';

export function SongsScreen({ input, progress, onPlay }: { input: Input; progress: Progress; onPlay(id: string): void }) {
  const [mode, setMode] = useState<Mode>('play');
  /** Песня, которую открыли, а клавиатура не подключилась. */
  const [stuck, setStuck] = useState<string | null>(null);
  const play = async (id: string): Promise<void> => {
    if (input.midi || (await input.connect())) onPlay(id);
    else setStuck(id);
  };
  return (
    <>
      <h1>Песни</h1>
      <div className="choice" role="group" aria-label="Как открыть песню">
        <button aria-pressed={mode === 'play'} onClick={() => setMode('play')}>С подсказками</button>
        <button aria-pressed={mode === 'notes'} onClick={() => setMode('notes')}>Ноты</button>
      </div>
      <KeyboardStatus input={input} />
      {stuck && input.problem && <div><button onClick={() => onPlay(stuck)}>Играть на экране</button></div>}
      {SHELVES.map((shelf) => (
        <section key={shelf.id} className="shelf" aria-labelledby={`shelf-${shelf.id}`}>
          <header className="section-head"><h2 id={`shelf-${shelf.id}`}>{shelf.title}</h2><span>Звёзд {starsOf(shelf, progress)} из {shelf.songs.length * 3}</span></header>
          <ul className="shelf-row">
            {shelf.songs.map((entry) => <li key={entry.song.id}><SongCard entry={entry} mode={mode} played={songProgress(progress, entry.song.id)} onPlay={() => void play(entry.song.id)} /></li>)}
          </ul>
        </section>
      ))}
    </>
  );
}

const starsOf = (shelf: Shelf, progress: Progress): number => shelf.songs.reduce((sum, e) => sum + (songProgress(progress, e.song.id)?.best.stars ?? 0), 0);

function SongCard({ entry: { song, difficulty, advice }, mode, played, onPlay }: { entry: SongEntry; mode: Mode; played: SongProgress | null; onPlay(): void }) {
  return (
    <article className="cover-card">
      <svg className="cover" viewBox="0 0 240 130" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <g className="cover-lines">{[35, 50, 65, 80, 95].map((y) => <path key={y} d={`M0 ${y}q60-22 120 0t120 0`} />)}</g>
        {song.notes.filter((n) => n.hand === 'right').slice(0, 6).map((n, i) => <ellipse key={n.id} cx={28 + i * 37} cy={95 - (n.midi - 60) * 6} rx={10} ry={7.5} />)}
      </svg>
      <div className="cover-text">
        <h3>{song.title}</h3>
        <p className="muted">{song.author}</p>
        <p className={`level ${difficulty}`}>{DIFFICULTY[difficulty]}, {song.bars} тактов</p>
        <Stars count={played?.best.stars ?? 0} />
        <p className="advice">{advice}</p>
        {mode === 'play'
          ? <button className="primary" onClick={onPlay} aria-label={`Играть: ${song.title}`}>Играть</button>
          : <a className="button primary" href={routeHash({ at: 'sheet', id: song.id })} aria-label={`Открыть ноты: ${song.title}`}>Открыть ноты</a>}
      </div>
    </article>
  );
}

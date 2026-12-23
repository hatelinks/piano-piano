import { useState } from 'react';
import { SHELVES, type Difficulty, type SongEntry } from '../../core/score/songs';
import type { Input } from '../check/useInput';
import { KeyboardStatus } from '../KeyboardStatus';

const DIFFICULTY: Record<Difficulty, string> = { easy: 'Простая', medium: 'Средняя', hard: 'Сложная' };

export function SongsScreen({ input, onPlay }: { input: Input; onPlay(id: string): void }) {
  /** Песня, которую открыли, а клавиатура не подключилась. */
  const [stuck, setStuck] = useState<string | null>(null);
  const play = async (id: string): Promise<void> => {
    if (input.midi || (await input.connect())) onPlay(id);
    else setStuck(id);
  };
  return (
    <>
      <h1>Песни</h1>
      <KeyboardStatus input={input} />
      {stuck && input.problem && <div><button onClick={() => onPlay(stuck)}>Играть на экране</button></div>}
      {SHELVES.map((shelf) => (
        <section key={shelf.id} className="shelf" aria-labelledby={`shelf-${shelf.id}`}>
          <h2 id={`shelf-${shelf.id}`}>{shelf.title}</h2>
          <ul className="shelf-row">
            {shelf.songs.map((entry) => <li key={entry.song.id}><SongCard entry={entry} onPlay={() => void play(entry.song.id)} /></li>)}
          </ul>
        </section>
      ))}
    </>
  );
}

function SongCard({ entry: { song, difficulty }, onPlay }: { entry: SongEntry; onPlay(): void }) {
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
        <button className="primary" onClick={onPlay} aria-label={`Играть: ${song.title}`}>Играть</button>
      </div>
    </article>
  );
}

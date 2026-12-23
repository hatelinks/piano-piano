import { odeToJoy } from './odeToJoy';
import { symphony40 } from './symphony40';
import type { Song } from './types';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface SongEntry {
  song: Song;
  difficulty: Difficulty;
  /** Вместо замка: с чего начать. */
  advice: string;
}

export interface Shelf {
  id: string;
  title: string;
  songs: readonly SongEntry[];
}

/** Полки раздела «Песни». Пустые не заводим. */
export const SHELVES: readonly Shelf[] = [
  { id: 'basics', title: 'Основы', songs: [
    { song: odeToJoy, difficulty: 'easy', advice: 'Начни с правой руки: в ней всего пять нот' },
    { song: symphony40, difficulty: 'medium', advice: 'Сначала пройди первый курс: в пьесе только его ноты и приёмы' },
  ] },
];

export const findSong = (id: string): Song | undefined => SHELVES.flatMap((s) => s.songs).find((e) => e.song.id === id)?.song;

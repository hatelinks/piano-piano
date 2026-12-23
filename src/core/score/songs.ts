import { odeToJoy } from './odeToJoy';
import type { Song } from './types';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface SongEntry {
  song: Song;
  difficulty: Difficulty;
}

export interface Shelf {
  id: string;
  title: string;
  songs: readonly SongEntry[];
}

/** Полки раздела «Песни». Пустые не заводим. */
export const SHELVES: readonly Shelf[] = [
  { id: 'basics', title: 'Основы', songs: [{ song: odeToJoy, difficulty: 'easy' }] },
];

export const findSong = (id: string): Song | undefined => SHELVES.flatMap((s) => s.songs).find((e) => e.song.id === id)?.song;

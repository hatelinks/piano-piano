import { DEFAULT_SETTINGS, DEFAULT_VOLUMES, type PlaySettings, type Volumes } from './game/types';

export type OwnSettings = Partial<PlaySettings>;

export interface StoredSettings {
  common: PlaySettings;
  /** Громкость одна на все песни. */
  volumes: Volumes;
  /** По id песни. Хранится только то, что в ней изменили. */
  songs: Record<string, OwnSettings>;
}

/** Границы темпа в процентах от темпа песни. */
export const MIN_SPEED = 50;
export const MAX_SPEED = 150;
/** Проценты хранятся, потому что общий темп подходит песням с разным темпом. На экране удары в минуту. */
export const bpmOf = (speed: number, songBpm: number): number => Math.round((songBpm * speed) / 100);
export const speedOf = (bpm: number, songBpm: number): number => (bpm / songBpm) * 100;
export const EMPTY: Readonly<StoredSettings> = { common: DEFAULT_SETTINGS, volumes: DEFAULT_VOLUMES, songs: {} };

type Readers<T> = { [K in keyof T]: (x: unknown) => T[K] | undefined };

const oneOf = <T extends string>(...allowed: T[]) => (x: unknown): T | undefined => allowed.find((a) => a === x);
const within = (min: number, max: number) => (x: unknown): number | undefined =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : undefined;
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

const SETTINGS: Readers<PlaySettings> = {
  mode: oneOf('wait', 'tempo'),
  view: oneOf('staff', 'falling'),
  hands: oneOf('right', 'left', 'both'),
  speed: within(MIN_SPEED, MAX_SPEED),
  strictness: oneOf('soft', 'normal', 'strict'),
  names: (x) => (typeof x === 'boolean' ? x : undefined),
};
const VOLUMES: Readers<Volumes> = { song: within(0, 1), keys: within(0, 1), metronome: within(0, 1) };

/** Оставляет только известные поля с допустимыми значениями. */
function clean<T>(readers: Readers<T>, x: unknown): Partial<T> {
  const out: Partial<T> = {};
  if (!isObject(x)) return out;
  for (const key of Object.keys(readers) as (keyof T & string)[]) {
    const value = readers[key](x[key]);
    if (value !== undefined) out[key] = value;
  }
  return out;
}

export function changeSong(stored: StoredSettings, song: string, change: OwnSettings): StoredSettings {
  return { ...stored, songs: { ...stored.songs, [song]: { ...stored.songs[song], ...clean(SETTINGS, change) } } };
}

export function changeVolumes(stored: StoredSettings, change: Partial<Volumes>): StoredSettings {
  return { ...stored, volumes: { ...stored.volumes, ...clean(VOLUMES, change) } };
}

/** «Вернуть общие»: песня снова играется с общими настройками. */
export function resetSong(stored: StoredSettings, song: string): StoredSettings {
  return { ...stored, songs: Object.fromEntries(Object.entries(stored.songs).filter(([id]) => id !== song)) };
}

/**
 * «Сделать общими»: настройки песни становятся общими.
 * В упражнении остаётся своим то, что задал урок, и общим не становится: левая рука нужна только ему.
 */
export function makeDefault(stored: StoredSettings, song: string, hint: OwnSettings = {}): StoredSettings {
  const own = Object.entries(stored.songs[song] ?? {});
  const kept = Object.fromEntries(own.filter(([key]) => key in hint));
  const common = { ...stored.common, ...Object.fromEntries(own.filter(([key]) => !(key in hint))) };
  const rest = { ...resetSong(stored, song), common };
  return Object.keys(kept).length ? changeSong(rest, song, kept) : rest;
}

/** С чем играть песню сейчас. hint: с чем её предлагает урок. Своё важнее урока, урок важнее общего. */
export const resolve = (stored: StoredSettings, song: string, hint: OwnSettings = {}): PlaySettings => ({ ...stored.common, ...hint, ...stored.songs[song] });
export const hasOwn = (stored: StoredSettings, song: string): boolean => Object.keys(stored.songs[song] ?? {}).length > 0;

export function parseStored(text: string | null): StoredSettings {
  let raw: unknown;
  try {
    raw = JSON.parse(text ?? '');
  } catch {
    // Испорченная запись не мешает играть.
  }
  const { common, volumes, songs } = isObject(raw) ? raw : ({} as Record<string, unknown>);
  return {
    common: { ...DEFAULT_SETTINGS, ...clean(SETTINGS, common) },
    volumes: { ...DEFAULT_VOLUMES, ...clean(VOLUMES, volumes) },
    songs: Object.fromEntries(Object.entries(isObject(songs) ? songs : {}).map(([id, own]) => [id, clean(SETTINGS, own)])),
  };
}

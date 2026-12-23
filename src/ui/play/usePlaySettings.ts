import { useCallback, useState } from 'react';
import type { PlaySettings, Volumes } from '../../core/game/types';
import { changeSong, changeVolumes, hasOwn, makeDefault, resetSong, resolve, type OwnSettings, type StoredSettings } from '../../core/settings';
import { loadSettings, saveSettings } from '../../platform/settingsStore';

export interface SongSettings {
  settings: PlaySettings;
  volumes: Volumes;
  /** В песне есть свои значения. */
  own: boolean;
  /** Меняет настройки только этой песни. */
  change(c: OwnSettings): void;
  /** Меняет громкость для всех песен. */
  changeVolumes(c: Partial<Volumes>): void;
  /** «Вернуть общие» */
  reset(): void;
  /** «Сделать общими» */
  makeDefault(): void;
}

/** Настройки песни: общие значения плюс то, что изменили в ней. Сохраняются сами. */
export function usePlaySettings(songId: string): SongSettings {
  const [stored, setStored] = useState(loadSettings);
  // Перед записью читаем заново: в другой вкладке могли что-то поменять.
  const update = useCallback((edit: (s: StoredSettings) => StoredSettings): void => {
    const next = edit(loadSettings());
    saveSettings(next);
    setStored(next);
  }, []);
  return {
    settings: resolve(stored, songId),
    volumes: stored.volumes,
    own: hasOwn(stored, songId),
    change: useCallback((c) => update((s) => changeSong(s, songId, c)), [songId, update]),
    changeVolumes: useCallback((c) => update((s) => changeVolumes(s, c)), [update]),
    reset: useCallback(() => update((s) => resetSong(s, songId)), [songId, update]),
    makeDefault: useCallback(() => update((s) => makeDefault(s, songId)), [songId, update]),
  };
}

import { useCallback, useState } from 'react';
import { loadPlayed, savePlayed } from '../../platform/playedStore';

/** Сыгранные упражнения. Держать выше экрана шага: он создаётся заново на каждом шаге. */
export function usePlayed(): [ReadonlySet<string>, (song: string) => void] {
  const [played, setPlayed] = useState(loadPlayed);
  return [played, useCallback((song: string) => setPlayed((old) => {
    const next = new Set(old).add(song);
    savePlayed(next);
    return next;
  }), [])];
}

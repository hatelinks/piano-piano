import type { Hand, Song } from './types';

/** Пауза на стане одной руки. */
export interface Rest {
  hand: Hand;
  beat: number;
  beats: number;
  /** Рука молчит весь такт: знак один и стоит посередине. */
  wholeBar: boolean;
}

const EPS = 1e-6;

/** Где молчит каждая рука, у которой в песне есть ноты. Пауза не переходит через тактовую черту. */
export function restsOf(song: Song): Rest[] {
  return (['right', 'left'] as const).flatMap((hand) => {
    const notes = song.notes.filter((n) => n.hand === hand);
    if (!notes.length) return [];
    return Array.from({ length: song.bars }, (_, i) => i * song.beatsPerBar).flatMap((start) => {
      const end = start + song.beatsPerBar;
      const inBar = notes.filter((n) => n.beat < end - EPS && n.beat + n.beats > start + EPS);
      if (!inBar.length) return [{ hand, beat: start, beats: song.beatsPerBar, wholeBar: true }];
      const rests: Rest[] = [];
      let at = start;
      for (const n of [...inBar, { beat: end, beats: 0 }]) {
        rests.push(...split(at - start, n.beat - start).map(([beat, beats]) => ({ hand, beat: start + beat, beats, wholeBar: false })));
        at = Math.max(at, n.beat + n.beats);
      }
      return rests;
    });
  });
}

/** Делит тишину так, чтобы были видны доли: сначала до целой доли, половинная только с сильной. */
function split(from: number, to: number): [beat: number, beats: number][] {
  const out: [number, number][] = [];
  for (let at = from; at < to - EPS;) {
    const beats = at % 1 !== 0 || to - at < 1 - EPS ? 0.5 : at % 2 === 0 && to - at >= 2 - EPS ? 2 : 1;
    out.push([at, beats]);
    at += beats;
  }
  return out;
}

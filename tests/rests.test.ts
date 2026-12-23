import { describe, expect, it } from 'vitest';
import { exercise } from '../src/core/course/build';
import { odeToJoy } from '../src/core/score/odeToJoy';
import { restsOf } from '../src/core/score/rests';
import { symphony40 } from '../src/core/score/symphony40';

const rests = (right: string, left?: string) => restsOf(exercise({ id: 't', title: 'Т', bpm: 80, right, ...(left && { left }) }).song);
const short = (list: ReturnType<typeof rests>) => list.map((r) => [r.beat, r.beats]);

describe('паузы на стане', () => {
  it('делятся по долям', () => {
    expect(short(rests('C4 _ C4:2'))).toEqual([[1, 1]]);
    expect(short(rests('C4:0.5 _:3.5'))).toEqual([[0.5, 0.5], [1, 1], [2, 2]]);
    expect(short(rests('_:3 C4'))).toEqual([[0, 2], [2, 1]]);
  });

  it('пустой такт это одна пауза, а рука без нот паузами не заполняется', () => {
    expect(rests('C4:4 | _:4', '_:4 | B3:4')).toEqual([
      { hand: 'right', beat: 4, beats: 4, wholeBar: true },
      { hand: 'left', beat: 0, beats: 4, wholeBar: true },
    ]);
    expect(rests('C4:4')).toEqual([]);
  });

  it('ноты и паузы вместе заполняют партию целиком', () => {
    expect(restsOf(odeToJoy)).toEqual([]);
    for (const hand of ['right', 'left'] as const) {
      const all = [...symphony40.notes, ...restsOf(symphony40)].filter((x) => x.hand === hand);
      expect(all.reduce((sum, x) => sum + x.beats, 0)).toBe(symphony40.bars * symphony40.beatsPerBar);
    }
  });
});

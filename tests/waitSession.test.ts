import { describe, expect, it } from 'vitest';
import { SongClock } from '../src/core/game/clock';
import type { Hands } from '../src/core/game/types';
import { WaitSession } from '../src/core/game/waitSession';
import type { NoteEvent } from '../src/core/input/types';
import { odeToJoy as song } from '../src/core/score/odeToJoy';

let id = 0;
const on = (midi: number, t: number): NoteEvent => ({ id: ++id, midi, on: t * 1000, off: null, velocity: 0.6, confidence: 1, source: 'midi' });
const setup = (hands: Hands, range = { from: 1, to: song.bars }) => {
  const clock = new SongClock(120); // четверть 0,5 с
  const game = new WaitSession(song, clock, { hands, range });
  game.begin(0);
  return { clock, game };
};

describe('«Жду тебя» в песне', () => {
  it.each(['right', 'left', 'both'] as const)('верная игра, рука %s: ни одной ошибки до конца', (hands) => {
    const { game } = setup(hands);
    let t = 1;
    while (game.target.length) {
      const events = game.target.map((s) => on(s.note.midi, t));
      for (const e of events) expect(game.play(e, t)?.type ?? 'hit').toBe('hit');
      for (const e of events) game.play({ ...e, off: t * 1000 + 100 }, t + 0.1);
      t += 0.3;
    }
    expect(game.states.every((s) => s.status === 'hit' && !s.mistakes.length)).toBe(true);
    expect(game.finished).toBe(false);
    game.advance(t + 5);
    expect(game.finished).toBe(true);
  });
  it('песня стоит на ноте сколько угодно и идёт после неё до следующей', () => {
    const { clock, game } = setup('right');
    expect(clock.beatAt(100)).toBe(0);
    game.play(on(64, 100), 100);
    expect([clock.beatAt(100.25), clock.beatAt(130)]).toEqual([0.5, 1]);
  });
  it('ошибка названа и записана, песня ждёт', () => {
    const { clock, game } = setup('right');
    const f = game.play(on(65, 1), 1);
    expect(f).toMatchObject({ type: 'wrong', mistake: { played: 65, needed: 64 } });
    expect(game.states[0]).toMatchObject({ status: 'pending', mistakes: [{ played: 65 }] });
    expect(clock.beatAt(9)).toBe(0);
  });
  it('нота другой руки по нотам не ошибка, мимо нот ошибка', () => {
    const { game } = setup('right');
    expect(game.play(on(48, 1), 1)).toBeNull();
    expect(game.play(on(55, 1), 1)?.type).toBe('wrong');
  });
  it('фрагмент начинается и кончается на своих тактах', () => {
    const { clock, game } = setup('right', { from: 3, to: 4 });
    expect(clock.beatAt(0)).toBe(8);
    expect(game.states).toHaveLength(7);
  });
  it('удержание длинной ноты оценивается мягко', () => {
    const { game } = setup('left');
    const e = on(48, 1);
    game.play(e, 1);
    game.play({ ...e, off: 2200 }, 2.2); // целая длится 2 с
    const e2 = on(55, 3);
    game.play(e2, 3);
    game.play({ ...e2, off: 3300 }, 3.3);
    expect(game.states.slice(0, 2).map((s) => s.held)).toEqual([true, false]);
  });
});

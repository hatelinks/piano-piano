import { describe, expect, it } from 'vitest';
import { StepJudge, explain } from '../src/core/grading/stepJudge';
import type { NoteEvent } from '../src/core/input/types';

let id = 0;
const on = (midi: number, t = 0): NoteEvent => ({ id: ++id, midi, on: t, off: null, velocity: 0.6, confidence: 1, source: 'midi' });
const off = (e: NoteEvent, t: number): NoteEvent => ({ ...e, off: t });

describe('«Жду тебя»', () => {
  it('верная нота засчитывается сразу', () => {
    expect(new StepJudge([60]).accept(on(60)).state).toBe('correct');
  });
  it('соседняя клавиша, октава и другая нота различаются', () => {
    const wrong = (need: number, play: number) => {
      const v = new StepJudge([need]).accept(on(play));
      return v.state === 'wrong' ? [v.mistake.kind, explain(v.mistake)] : [];
    };
    expect(wrong(65, 67)).toEqual(['neighbour', 'Нужна Фа (F), ты нажал Соль (G)']);
    expect(wrong(60, 72)).toEqual(['octave', 'Нужна До (C) октавой ниже']);
    expect(wrong(60, 48)).toEqual(['octave', 'Нужна До (C) октавой выше']);
    expect(wrong(60, 67)[0]).toBe('other');
  });
  it('после ошибки верная нота всё равно засчитывается', () => {
    const j = new StepJudge([60]);
    j.accept(on(61));
    expect(j.accept(on(60, 300)).state).toBe('correct');
  });
  it('аккорд верен в любом порядке и не строго вместе', () => {
    const j = new StepJudge([60, 64, 67]);
    expect(j.accept(on(67, 0))).toEqual({ state: 'waiting', missing: [60, 64] });
    j.accept(on(60, 40));
    expect(j.accept(on(64, 90)).state).toBe('correct');
  });
  it('аккорд собирается медленно, если клавиши держат', () => {
    const j = new StepJudge([60, 64]);
    j.accept(on(60, 0));
    expect(j.accept(on(64, 5000)).state).toBe('correct');
  });
  it('отпущенная давно нота в аккорд не идёт', () => {
    const j = new StepJudge([60, 64]);
    const a = on(60, 0);
    j.accept(a);
    j.accept(off(a, 100));
    expect(j.accept(on(64, 2000))).toEqual({ state: 'waiting', missing: [60] });
    expect(j.accept(on(60, 2100)).state).toBe('correct');
  });
  it('лишняя нота в аккорде это ошибка, но уже взятые ноты не теряются', () => {
    const j = new StepJudge([60, 64, 67]);
    j.accept(on(60, 0));
    expect(j.accept(on(65, 10))).toMatchObject({ state: 'wrong', mistake: { played: 65, needed: 64 }, missing: [64, 67] });
    j.accept(on(64, 60));
    expect(j.accept(on(67, 80)).state).toBe('correct');
  });
  it('верная игра ни разу не названа ошибкой: все клавиши и аккорды', () => {
    let wrong = 0;
    for (let low = 21; low <= 104; low++) for (const shape of [[0], [0, 4], [0, 12], [0, 3, 7], [0, 4, 7, 12]]) {
      const chord = shape.map((s) => low + s);
      const j = new StepJudge(chord);
      chord.toReversed().forEach((m, i) => { if (j.accept(on(m, i * 30)).state === 'wrong') wrong++; });
      expect(j.verdict.state).toBe('correct');
    }
    expect(wrong).toBe(0);
  });
  it('шаг без нот невозможен', () => {
    expect(() => new StepJudge([])).toThrow();
  });
});

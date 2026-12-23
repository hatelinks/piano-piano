import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, DEFAULT_VOLUMES } from '../src/core/game/types';
import { odeToJoy } from '../src/core/score/odeToJoy';
import { changeSong, changeVolumes, bpmOf, EMPTY, hasOwn, makeDefault, parseStored, resetSong, resolve, speedOf } from '../src/core/settings';

describe('настройки песни', () => {
  it('без своих настроек песня играется с общими', () => {
    expect(resolve(EMPTY, 'ode')).toEqual(DEFAULT_SETTINGS);
    expect(hasOwn(EMPTY, 'ode')).toBe(false);
  });

  it('изменение в песне не трогает другие песни', () => {
    const stored = changeSong(EMPTY, 'ode', { mode: 'tempo' });
    expect(resolve(stored, 'ode').mode).toBe('tempo');
    expect(hasOwn(stored, 'ode')).toBe(true);
    expect(resolve(stored, 'other')).toEqual(DEFAULT_SETTINGS);
  });

  it('«Сделать общими» меняет остальные песни, кроме выбранного в них самих', () => {
    let stored = changeSong(EMPTY, 'other', { hands: 'left' });
    stored = makeDefault(changeSong(stored, 'ode', { hands: 'both', speed: 60 }), 'ode');
    expect(hasOwn(stored, 'ode')).toBe(false);
    expect(resolve(stored, 'ode')).toMatchObject({ hands: 'both', speed: 60 });
    expect(resolve(stored, 'other')).toMatchObject({ hands: 'left', speed: 60 });
  });

  it('совет урока важнее общих настроек, но не того, что выбрал сам', () => {
    const hint = { hands: 'left', mode: 'tempo' } as const;
    expect(resolve(EMPTY, 'step', hint)).toEqual({ ...DEFAULT_SETTINGS, ...hint });
    expect(resolve(changeSong(EMPTY, 'step', { mode: 'wait' }), 'step', hint)).toMatchObject({ hands: 'left', mode: 'wait' });
  });

  it('«Сделать общими» в упражнении не делает общим то, что задал урок', () => {
    const hint = { hands: 'left', mode: 'wait' } as const;
    const stored = makeDefault(changeSong(EMPTY, 'step', { mode: 'tempo', speed: 60 }), 'step', hint);
    expect(resolve(stored, 'other')).toEqual({ ...DEFAULT_SETTINGS, speed: 60 });
    expect(resolve(stored, 'step', hint)).toMatchObject({ hands: 'left', mode: 'tempo', speed: 60 });
  });

  it('«Вернуть общие» убирает только настройки этой песни', () => {
    const stored = resetSong(changeSong(changeSong(EMPTY, 'ode', { speed: 60 }), 'other', { speed: 70 }), 'ode');
    expect(resolve(stored, 'ode').speed).toBe(DEFAULT_SETTINGS.speed);
    expect(resolve(stored, 'other').speed).toBe(70);
  });

  it('темп держится в границах 50–150% от темпа песни', () => {
    expect(resolve(changeSong(EMPTY, 'ode', { speed: 20 }), 'ode').speed).toBe(50);
    expect(resolve(changeSong(EMPTY, 'ode', { speed: 140 }), 'ode').speed).toBe(140);
    expect(resolve(changeSong(EMPTY, 'ode', { speed: 400 }), 'ode').speed).toBe(150);
  });
});

it('громкость держится в границах 0–1, остальные не меняются', () => {
  expect(changeVolumes(EMPTY, { song: 1.4 }).volumes).toEqual({ ...DEFAULT_VOLUMES, song: 1 });
  expect(changeVolumes(EMPTY, { keys: -1 }).volumes).toEqual({ ...DEFAULT_VOLUMES, keys: 0 });
});

describe('сохранённые настройки', () => {
  it('читаются обратно такими же', () => {
    const stored = changeVolumes(changeSong(EMPTY, 'ode', { names: false, strictness: 'strict', view: 'falling' }), { metronome: 0 });
    expect(parseStored(JSON.stringify(stored))).toEqual(stored);
  });

  it.each([null, '', '{', 'null', '[]', '{"common":5,"volumes":[],"songs":7}'])('испорченная запись %j заменяется обычными настройками', (text) => {
    expect(parseStored(text)).toEqual(EMPTY);
  });

  it('из записи берутся только понятные значения', () => {
    const got = parseStored('{"common":{"mode":"fast","speed":"80","hands":"both"},"volumes":{"song":"1","keys":0.5},"songs":{"ode":{"view":"falling","names":1,"x":1}}}');
    expect(got.common).toEqual({ ...DEFAULT_SETTINGS, hands: 'both' });
    expect(got.volumes).toEqual({ ...DEFAULT_VOLUMES, keys: 0.5 });
    expect(got.songs).toEqual({ ode: { view: 'falling' } });
  });
});

describe('темп в ударах в минуту', () => {
  it('по умолчанию «Ода к радости» идёт как раньше: 80', () => {
    expect(bpmOf(DEFAULT_SETTINGS.speed, odeToJoy.bpm)).toBe(80);
  });

  it('выбранное число возвращается тем же для любой песни', () => {
    for (const base of [57, 76, 100, 132]) {
      for (let bpm = Math.ceil(base / 2); bpm <= base * 1.5; bpm++) {
        const stored = parseStored(JSON.stringify(changeSong(EMPTY, 'x', { speed: speedOf(bpm, base) })));
        expect(bpmOf(resolve(stored, 'x').speed, base)).toBe(bpm);
      }
    }
  });

  it('скорость, сохранённая до появления темпа, читается', () => {
    const old = '{"common":{"speed":70},"volumes":{},"songs":{"ode":{"speed":65}}}';
    expect(bpmOf(resolve(parseStored(old), 'ode').speed, 100)).toBe(65);
    expect(bpmOf(resolve(parseStored(old), 'other').speed, 100)).toBe(70);
  });
});

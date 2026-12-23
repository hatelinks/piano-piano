import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, DEFAULT_VOLUMES } from '../src/core/game/types';
import { changeSong, changeVolumes, EMPTY, hasOwn, makeDefault, parseStored, resetSong, resolve } from '../src/core/settings';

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

  it('«Вернуть общие» убирает только настройки этой песни', () => {
    const stored = resetSong(changeSong(changeSong(EMPTY, 'ode', { speed: 60 }), 'other', { speed: 70 }), 'ode');
    expect(resolve(stored, 'ode').speed).toBe(DEFAULT_SETTINGS.speed);
    expect(resolve(stored, 'other').speed).toBe(70);
  });

  it('скорость держится в границах 50–100', () => {
    expect(resolve(changeSong(EMPTY, 'ode', { speed: 20 }), 'ode').speed).toBe(50);
    expect(resolve(changeSong(EMPTY, 'ode', { speed: 140 }), 'ode').speed).toBe(100);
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

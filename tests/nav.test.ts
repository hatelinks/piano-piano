import { describe, expect, it } from 'vitest';
import { parseRoute, routeHash, START, TABS, tabOf, type Route } from '../src/core/nav';
import { findSong, SHELVES } from '../src/core/score/songs';

describe('адреса экранов', () => {
  const routes: Route[] = [...TABS.map((at) => ({ at })), { at: 'check' }, { at: 'song', id: 'ode-to-joy' }, { at: 'song', id: 'моя песня/1' }, { at: 'sheet', id: 'ode-to-joy' }, { at: 'lesson', id: 'first-posture' }, { at: 'lesson', id: 'first-posture', step: 3 }, { at: 'lesson', id: 'first-posture', step: 'test' }];
  it.each(routes)('туда и обратно: $at', (r) => expect(parseRoute(routeHash(r))).toEqual(r));

  it.each(['', '#', '#/', '#/нет', '#/courses/1/2/3', '#/check/1', '#/songs/', '#/songs/x/y', '#/courses/x/notes', '#/courses/x/0', '#/courses/x/1/2', '#/songs/%E0%A4%A'])('незнакомый адрес «%s» ведёт в начало', (h) => expect(parseRoute(h)).toEqual(START));

  it('песня подсвечивает «Песни», проверка клавиатуры «Настройки»', () => {
    expect(tabOf({ at: 'song', id: 'x' })).toBe('songs');
    expect(tabOf({ at: 'sheet', id: 'x' })).toBe('songs');
    expect(tabOf({ at: 'lesson', id: 'x' })).toBe('courses');
    expect(tabOf({ at: 'check' })).toBe('settings');
  });
});

describe('полки песен', () => {
  it('пустых нет, каждая песня находится по id, id не повторяются', () => {
    const songs = SHELVES.flatMap((s) => s.songs.map((e) => e.song));
    expect(SHELVES.every((s) => s.songs.length > 0)).toBe(true);
    expect(new Set(songs.map((s) => s.id)).size).toBe(songs.length);
    for (const s of songs) expect(findSong(s.id)).toBe(s);
    expect(findSong('нет')).toBeUndefined();
  });
});

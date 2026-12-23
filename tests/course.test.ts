import { describe, expect, it } from 'vitest';
import { firstCourse } from '../src/core/course/firstCourse';
import { findLesson, lessonsOf } from '../src/core/course/types';

describe('первый курс', () => {
  const all = lessonsOf(firstCourse);

  it('8–10 уроков, пустых разделов и повторных id нет, в конце «Симфония №40»', () => {
    expect(all.length).toBeGreaterThanOrEqual(8);
    expect(all.length).toBeLessThanOrEqual(10);
    expect(firstCourse.sections.every((s) => s.lessons.length > 0)).toBe(true);
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
    expect(all.at(-1)!.title).toBe('Симфония №40');
  });

  it('соседний урок находится и через границу раздела', () => {
    const place = findLesson(firstCourse, 'first-three-notes')!;
    expect(place.section.id).toBe('right');
    expect(place.previous!.id).toBe('first-keyboard');
    expect(findLesson(firstCourse, all[0]!.id)!.previous).toBeNull();
    expect(findLesson(firstCourse, all.at(-1)!.id)!.next).toBeNull();
    expect(findLesson(firstCourse, 'нет')).toBeNull();
  });
});

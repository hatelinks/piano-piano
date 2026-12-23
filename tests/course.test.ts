import { describe, expect, it } from 'vitest';
import { firstCourse } from '../src/core/course/firstCourse';
import { exercisesOf, findLesson, lessonsOf } from '../src/core/course/types';
import { pitch } from '../src/core/score/notation';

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

  it('урок занимает 3–7 минут', () => {
    expect(all.every((l) => l.minutes >= 3 && l.minutes <= 7)).toBe(true);
  });

  it('одну ноту одной рукой курс учит один раз и на 37 клавишах', () => {
    const notes = all.flatMap((l) => l.teaches.notes);
    expect(new Set(notes.map((n) => `${n.hand}:${n.midi}`)).size).toBe(notes.length);
    expect(notes.every((n) => n.midi >= 48 && n.midi <= 84)).toBe(true);
  });

  it('упражнения: id не повторяются, такты заполнены, играет заявленная рука, клавиш хватает', () => {
    const exercises = all.flatMap(exercisesOf);
    expect(exercises.length).toBeGreaterThan(0);
    expect(new Set(exercises.map((e) => e.song.id)).size).toBe(exercises.length);
    for (const { song, hands } of exercises) {
      const end = Math.max(...song.notes.map((n) => n.beat + n.beats));
      expect(end, song.id).toBeLessThanOrEqual(song.bars * song.beatsPerBar);
      expect(end, song.id).toBeGreaterThan((song.bars - 1) * song.beatsPerBar);
      expect(song.notes.every((n) => n.midi >= 48 && n.midi <= 84), song.id).toBe(true);
      expect([...new Set(song.notes.map((n) => n.hand))].sort().join('+'), song.id).toBe(hands === 'both' ? 'left+right' : hands);
    }
  });

  it('в тексте ноты названы «До (C)», а не одним словом', () => {
    const alone = /(?<![А-Яа-яЁё])(До|Ре|Ми|Фа|Соль|Ля|Си)(?![а-яё♯])(?! \([A-G]♯?\))/;
    for (const l of all) for (const s of l.steps) for (const t of [s.title, ...s.text]) expect(t, l.id).not.toMatch(alone);
  });
});

describe('запись нот', () => {
  it('читает имена нот', () => {
    expect(['C4', 'F#4', 'Bb3', 'C3', 'C6'].map(pitch)).toEqual([60, 66, 58, 48, 84]);
    expect(() => pitch('H4')).toThrow();
  });
});

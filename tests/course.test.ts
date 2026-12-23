import { describe, expect, it } from 'vitest';
import { firstCourse } from '../src/core/course/firstCourse';
import { exercisesOf, findLesson, lessonsOf } from '../src/core/course/types';
import { learnedBefore, notLearned, usedIn } from '../src/core/course/learned';
import { nameShort } from '../src/core/pitch';
import { part, pitch } from '../src/core/score/notation';
import { findSong } from '../src/core/score/songs';
import { symphony40 } from '../src/core/score/symphony40';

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
    const exercises = [...new Set(all.flatMap(exercisesOf))];
    expect(new Set(exercises.map((e) => e.song.id)).size).toBe(exercises.length);
    for (const { song, hands } of exercises) {
      const end = Math.max(...song.notes.map((n) => n.beat + n.beats));
      expect(end, song.id).toBeLessThanOrEqual(song.bars * song.beatsPerBar);
      expect(end, song.id).toBeGreaterThan((song.bars - 1) * song.beatsPerBar);
      expect(song.notes.every((n) => n.midi >= 48 && n.midi <= 84), song.id).toBe(true);
      expect(new Set(song.notes.map((n) => n.id)).size, song.id).toBe(song.notes.length);
      expect([...new Set(song.notes.map((n) => n.hand))].sort().join('+'), song.id).toBe(hands === 'both' ? 'left+right' : hands);
    }
  });

  it('у каждого урока есть шаги, первый шаг объяснение; где есть ноты, есть и упражнения', () => {
    for (const l of all) {
      expect(l.steps[0]?.type, l.id).toBe('explain');
      if (l.kind !== 'intro') expect(exercisesOf(l).length, l.id).toBeGreaterThanOrEqual(3);
      if (l.test) expect(l.test.passPercent, l.id).toBe(80);
    }
  });

  it('в тексте ноты названы «До (C)», а не одним словом', () => {
    const alone = /(?<![А-Яа-яЁё])(До|Ре|Ми|Фа|Соль|Ля|Си)(?![а-яё♯])(?! \([A-G]♯?\))/;
    for (const l of all) for (const s of l.steps) for (const t of [s.title, ...s.text]) expect(t, l.id).not.toMatch(alone);
  });
});

describe('только пройденное', () => {
  const all = lessonsOf(firstCourse);
  const last = all.at(-1)!;
  const course = learnedBefore(firstCourse, last.id);

  it('в «Симфонии №40» нет нот и приёмов, которых не было в уроках до неё', () => {
    expect(exercisesOf(last).map((e) => e.song)).toContain(symphony40);
    expect(notLearned(symphony40, course)).toEqual({ notes: [], skills: [], lengths: [] });
    expect(last.teaches).toEqual({ notes: [], skills: [] });
  });

  it('пьеса та самая: две фразы темы, руки по очереди, обе чёрные клавиши', () => {
    const melody = symphony40.notes.map((n) => nameShort(n.midi)).join(' ');
    expect(melody.startsWith('C4 B3 B3 C4 B3 B3 C4 B3 B3 G4 G4 F♯4 E4 E4 D4 C4 C4 B3 A3 A3 B3 A3 A3 B3 A3 A3 B3 A3 A3 F♯4 F♯4 E4 D♯4 D♯4 C4 B3 B3 A3 G3 G3')).toBe(true);
    expect(usedIn(symphony40).skills.sort()).toEqual(['eighth', 'half', 'quarter', 'rest', 'turns']);
    expect(symphony40.backing.every((n) => n.beat >= 0 && n.beat + n.beats <= symphony40.bars * 4)).toBe(true);
    expect(findSong('symphony-40')).toBe(symphony40);
  });

  it('проверка ловит лишнее: клавишу, палец, руку, длину и приём', () => {
    const [first] = symphony40.notes;
    const withNote = (change: Partial<typeof first>) => notLearned({ ...symphony40, notes: [{ ...first!, ...change }, ...symphony40.notes.slice(1)] }, course);
    expect(withNote({ midi: 65 + 4 }).notes).toHaveLength(1); // Ля (A) правой рукой
    expect(withNote({ finger: 2 }).notes).toHaveLength(1);
    expect(withNote({ hand: 'left' }).notes).toHaveLength(1);
    expect(withNote({ beat: 0, beats: 4 }).skills).toEqual(['whole', 'together']);
    expect(withNote({ beats: 0.75 }).lengths).toEqual([0.75]);
    const twoInOneHand = { ...symphony40, notes: [...symphony40.notes, { ...first!, id: 'x', midi: 64, finger: 3 }] };
    expect(notLearned(twoInOneHand, course).skills).toEqual(['chord']);
    expect(notLearned(symphony40, learnedBefore(firstCourse, 'first-sharps')).skills).toEqual(['turns']);
    expect(notLearned(symphony40, learnedBefore(firstCourse, 'first-sharps')).notes.map((n) => nameShort(n.midi)).sort().filter((n, i, a) => a[i - 1] !== n)).toEqual(['A3', 'B3', 'D♯4', 'F♯4', 'G3']);
    expect(() => learnedBefore(firstCourse, 'нет')).toThrow();
  });

  it('каждое упражнение состоит из того, что пройдено к его уроку, вводные уроки не в счёт', () => {
    all.forEach((lesson, i) => {
      if (lesson.kind === 'intro') return;
      const learned = learnedBefore(firstCourse, all[i + 1]?.id);
      for (const { song } of exercisesOf(lesson)) expect(notLearned(song, learned), song.id).toEqual({ notes: [], skills: [], lengths: [] });
    });
  });

  it('то, что урок даёт, в нём же и играют', () => {
    for (const lesson of all) {
      const songs = exercisesOf(lesson).map((e) => e.song);
      const played = new Set(songs.flatMap((s) => s.notes.map((n) => `${n.hand}:${n.midi}:${n.finger}`)));
      const skills = new Set(songs.flatMap((s) => usedIn(s).skills));
      for (const n of lesson.teaches.notes) expect(played.has(`${n.hand}:${n.midi}:${n.finger}`), `${lesson.id} ${nameShort(n.midi)}`).toBe(true);
      for (const s of lesson.teaches.skills) expect(skills.has(s), `${lesson.id} ${s}`).toBe(true);
    }
  });
});

describe('запись нот', () => {
  it('пауза сдвигает следующую ноту, свой палец пишется через @', () => {
    expect(part('right', 'C4 _:2 D4@5:0.5', { C4: 1 }).map((n) => [n.midi, n.beat, n.beats, n.finger])).toEqual([[60, 0, 1, 1], [62, 3, 0.5, 5]]);
    expect(() => part('right', 'D4', { C4: 1 })).toThrow();
    expect(() => part('right', 'C4@6', {})).toThrow();
  });

  it('читает имена нот', () => {
    expect(['C4', 'F#4', 'Bb3', 'C3', 'C6'].map(pitch)).toEqual([60, 66, 58, 48, 84]);
    expect(() => pitch('H4')).toThrow();
  });
});

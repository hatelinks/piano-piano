import { expect, test } from '@playwright/test';
import { firstCourse } from '../src/core/course/firstCourse';
import { exercisesOf, lessonsOf } from '../src/core/course/types';
import { fakeMidi, midiAllowed, playAll } from './midi';

const lessons = lessonsOf(firstCourse);

for (const [i, lesson] of lessons.entries()) {
  test(`урок «${lesson.title}»: открывается каждый шаг, упражнения и тест запускаются`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await fakeMidi(page);
    await midiAllowed(page);
    await page.goto(`/#/courses/${lesson.id}`);
    await page.getByRole('link', { name: 'Начать урок' }).click();
    const start = async (): Promise<void> => {
      await page.getByRole('button', { name: 'Играть', exact: true }).click();
      await expect(page.locator('.play .strip')).toBeVisible();
      await page.getByRole('button', { name: 'Пауза' }).click();
      await page.getByRole('button', { name: 'К заданию' }).click();
    };
    for (const [n, step] of lesson.steps.entries()) {
      await expect(page.getByText(`Шаг ${n + 1} из ${lesson.steps.length}`)).toBeVisible();
      if (step.type === 'explain') {
        await expect(page.locator('.lesson-animation')).toHaveCount(step.animation ? 1 : 0);
        await page.screenshot({ path: `test-results/course-${i + 1}-${n + 1}.png` });
        await page.getByRole('button', { name: 'Дальше' }).click();
      } else {
        await page.screenshot({ path: `test-results/course-${i + 1}-${n + 1}.png` });
        await start();
        await page.getByRole('button', { name: 'Пропустить', exact: true }).click();
      }
    }
    const exercises = lesson.steps.some((s) => s.type === 'exercise');
    await expect(page.getByRole('heading', { level: 1, name: exercises ? 'Почти всё' : 'Урок пройден' })).toBeVisible();
    if (lesson.test) {
      await page.goto(`/#/courses/${lesson.id}/test`);
      await start();
    }
    expect(errors).toEqual([]);
  });
}

/** Идеальная игра: каждое упражнение засчитано, урок пройден. «Жду тебя», чтобы не ждать отсчёта и темпа. */
for (const lesson of lessons) {
  test(`урок «${lesson.title}» проходится до конца без ложных ошибок`, async ({ page }) => {
    test.setTimeout(90_000);
    await fakeMidi(page);
    await midiAllowed(page);
    const songs = Object.fromEntries(exercisesOf(lesson).map((e) => [e.song.id, { mode: 'wait', speed: 150 }]));
    await page.addInitScript((own) => localStorage.setItem('piano-piano/settings', JSON.stringify({ songs: own })), songs);
    await page.goto(`/#/courses/${lesson.id}/1`);
    for (const step of lesson.steps) {
      if (step.type === 'exercise') {
        await page.getByRole('button', { name: 'Играть', exact: true }).click();
        await playAll(page);
        await expect(page.getByText('100%')).toBeVisible();
      }
      await page.getByRole('button', { name: 'Дальше' }).click();
    }
    await expect(page.getByRole('heading', { level: 1, name: 'Урок пройден' })).toBeVisible();
    await page.getByRole('button', { name: 'Все уроки' }).click();
    await expect(page.getByRole('link', { name: lesson.title })).toContainText('Пройден');
  });
}

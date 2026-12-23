// Только для проверки в браузере: прогресс без меню и уроков. В сборку приложения не входит.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { lessonMark, songProgress } from '../../src/core/progress/progress';
import { DataPanel } from '../../src/ui/progress/DataPanel';
import { ExportReminder } from '../../src/ui/progress/ExportReminder';
import { useProgress } from '../../src/ui/progress/useProgress';
import '../../src/ui/styles.css';

const LESSONS = ['a', 'b', 'c'];

function Demo() {
  const { progress, ready, passLesson, skipLesson, resetLesson, recordSong } = useProgress();
  const best = songProgress(progress, 'ode');
  return (
    <main className="list">
      <ExportReminder />
      {ready && (
        <ul>
          {LESSONS.map((id) => (
            <li key={id} data-lesson={id} data-mark={lessonMark(progress, id) ?? 'new'}>
              Урок {id}: {lessonMark(progress, id) ?? 'new'}{' '}
              <button onClick={() => void passLesson(id)}>Пройти {id}</button>
              <button onClick={() => void skipLesson(id)}>Пропустить {id}</button>
              <button onClick={() => void resetLesson(id)}>Сбросить {id}</button>
            </li>
          ))}
        </ul>
      )}
      <button onClick={() => void recordSong('ode', { percent: 84, stars: 2, mode: 'wait' }, { hands: 'right', speed: 80 })}>Сыграть песню</button>
      <output>{best ? `${best.best.percent}% ×${best.plays}` : 'песня не сыграна'}</output>
      <DataPanel />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Demo /></StrictMode>);

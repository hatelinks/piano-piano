import { useState } from 'react';
import { shouldRemind } from '../../core/progress/backup';
import './progress.css';
import { exportToFile, snoozeReminder, useProgress } from './useProgress';

/** Плашка: прогресс давно не сохраняли в файл. Сама решает, когда показаться. Ставится на главный экран меню. */
export function ExportReminder() {
  const { progress, backup, ready } = useProgress();
  const [now] = useState(() => Date.now());
  if (!ready || !shouldRemind(progress, backup, now)) return null;
  return (
    <aside className="export-reminder" role="note">
      <p><strong>Сохрани прогресс в файл.</strong> Он хранится только в браузере, и браузер может его удалить.</p>
      <div className="actions">
        <button className="primary" onClick={() => void exportToFile()}>Сохранить в файл</button>
        <button className="ghost" onClick={() => void snoozeReminder()}>Позже</button>
      </div>
    </aside>
  );
}

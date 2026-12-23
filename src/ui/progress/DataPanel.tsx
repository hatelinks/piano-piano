import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { hasUnsaved, PROBLEM_TEXT } from '../../core/progress/backup';
import { countLessons, hasProgress } from '../../core/progress/progress';
import { install, installState, onInstallChange, type InstallState } from '../../platform/install';
import { offlineState, onOfflineChange, type OfflineState } from '../../platform/offline';
import { askPersistent, type Persistence } from '../../platform/storage';
import './progress.css';
import { exportToFile, importFromText, useProgress } from './useProgress';

const day = (at: number): string => new Date(at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

const STORAGE: Record<Persistence, { text: string; good: boolean }> = {
  persistent: { text: '✓ Браузер хранит прогресс постоянно и сам его не удалит.', good: true },
  temporary: { text: 'Браузер может удалить прогресс, если долго не заходить. Установи приложение и иногда сохраняй прогресс в файл.', good: false },
  unknown: { text: 'Этот браузер не сообщает, хранит ли он прогресс постоянно. Иногда сохраняй прогресс в файл.', good: false },
};

const HOW_TO_INSTALL: Record<Exclude<InstallState, 'installed' | 'ready'>, string> = {
  chrome: 'Нажми значок установки справа в адресной строке Chrome.',
  'safari-mac': 'В Safari открой меню «Файл» и выбери «Добавить в Dock».',
  'safari-ios': 'В Safari нажми «Поделиться» и выбери «На экран „Домой“».',
  other: 'Открой эту страницу в Chrome или Safari: там приложение можно установить.',
};

const OFFLINE: Record<OfflineState, { text: string; good: boolean }> = {
  ready: { text: '✓ Приложение скачано и работает без интернета. Новая версия включается при следующем запуске.', good: true },
  loading: { text: 'Приложение скачивается, чтобы работать без интернета…', good: false },
  unsupported: { text: 'В этом браузере приложение работает только с интернетом.', good: false },
};

/** Прогресс: сохранить в файл, загрузить из файла, хранилище и установка. Вставляется в настройки как есть. */
export function DataPanel() {
  const { progress, backup, ready } = useProgress();
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [storage, setStorage] = useState<Persistence | null>(null);
  const app = useSyncExternalStore(onInstallChange, installState);
  const offline = useSyncExternalStore(onOfflineChange, offlineState);
  const file = useRef<HTMLInputElement>(null);

  // После установки Chrome охотнее даёт постоянное хранилище: спрашиваем заново.
  useEffect(() => {
    let live = true;
    void askPersistent().then((p) => live && setStorage(p));
    return () => {
      live = false;
    };
  }, [app]);

  const lessons = countLessons(progress, Object.keys(progress.lessons));
  const songs = Object.keys(progress.songs).length;

  const save = async (): Promise<void> => {
    await exportToFile();
    setMessage({ text: 'Файл сохранён в «Загрузки». Положи его в надёжное место.' });
  };
  const load = async (picked: File | undefined): Promise<void> => {
    if (!picked) return;
    const result = await importFromText(await picked.text().catch(() => ''));
    if (!result.ok) return setMessage({ text: PROBLEM_TEXT[result.problem], bad: true });
    setMessage({ text: `Загружено из файла: уроков ${result.lessons}, песен ${result.songs}.${result.settings ? ' Настройки тоже взяты из файла.' : ''} То, что было здесь, не стёрто.` });
  };

  return (
    <div className="data-panel">
      <section>
        <h2>Прогресс</h2>
        {!ready ? <p className="muted">Читаю прогресс…</p> : hasProgress(progress) ? (
          <p>Уроков пройдено: {lessons.passed}, пропущено: {lessons.skipped}. Песен сыграно: {songs}.</p>
        ) : <p className="muted">Прогресса пока нет. Он появится после первого урока или песни.</p>}
        {ready && hasProgress(progress) && (
          <p className={hasUnsaved(progress, backup) ? 'warn' : 'ok'}>
            {backup.exportedAt === null ? 'В файл ещё не сохранялся.' : hasUnsaved(progress, backup) ? `В файле прогресс от ${day(backup.exportedAt)}, с тех пор есть новое.` : `✓ Сохранён в файл ${day(backup.exportedAt)}.`}
          </p>
        )}
        <p className="muted">Прогресс хранится только на этом устройстве. Файл нужен, чтобы не потерять его и перенести на другое устройство.</p>
        <div className="actions">
          <button className="primary" disabled={!ready} onClick={() => void save()}>Сохранить в файл</button>
          <button disabled={!ready} onClick={() => file.current?.click()}>Загрузить из файла</button>
          <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Файл с прогрессом"
            onChange={(e) => {
              void load(e.target.files?.[0]);
              e.target.value = '';
            }} />
        </div>
        {message && <p role="status" className={message.bad ? 'bad' : 'ok'}>{message.text}</p>}
      </section>
      <section>
        <h2>Хранилище</h2>
        {storage && <p className={STORAGE[storage].good ? 'ok' : undefined}>{STORAGE[storage].text}</p>}
      </section>
      <section>
        <h2>Приложение на экране «Домой»</h2>
        {app === 'installed' ? <p className="ok">✓ Приложение установлено.</p> : (
          <>
            <p className="muted">Установленное приложение открывается одним нажатием, как обычная программа, и браузер бережнее хранит его данные.</p>
            {app === 'ready' ? <div className="actions"><button onClick={() => void install()}>Установить приложение</button></div> : <p>{HOW_TO_INSTALL[app]}</p>}
          </>
        )}
      </section>
      <section>
        <h2>Без интернета</h2>
        <p className={OFFLINE[offline].good ? 'ok' : undefined}>{OFFLINE[offline].text}</p>
      </section>
    </div>
  );
}

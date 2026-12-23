import { NO_BACKUP, parseBackupState, type BackupState } from '../core/progress/backup';
import { parseProgress } from '../core/progress/progress';
import { EMPTY_PROGRESS, type Progress } from '../core/progress/types';

const DB = 'piano-piano';
const STORE = 'kv';
type Key = 'progress' | 'backup';

/** Если IndexedDB недоступна (частный режим, запрет), прогресс живёт до закрытия вкладки. */
const memory = new Map<Key, unknown>();
let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((done) => {
    try {
      const request = indexedDB.open(DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => {
        const db = request.result;
        // Другая вкладка обновляет базу или браузер её закрыл: откроем заново при следующем обращении.
        db.onversionchange = db.onclose = () => {
          db.close();
          opening = null;
        };
        done(db);
      };
      request.onerror = request.onblocked = () => done(null);
    } catch {
      done(null);
    }
  });
  return opening;
}

/** Читает и пишет в одной транзакции: вторая вкладка не затрёт изменение. */
async function update<T>(key: Key, parse: (raw: unknown) => T, edit?: (old: T) => T): Promise<T> {
  const db = await open();
  const inMemory = (): T => {
    const old = parse(memory.get(key));
    if (!edit) return old;
    const next = edit(old);
    memory.set(key, next);
    return next;
  };
  if (!db) return inMemory();
  return new Promise<T>((done) => {
    let result: T;
    try {
      const tx = db.transaction(STORE, edit ? 'readwrite' : 'readonly');
      const store = tx.objectStore(STORE);
      const get = store.get(key);
      get.onsuccess = () => {
        result = parse(get.result);
        if (!edit) return;
        const next = edit(result);
        if (next !== result) store.put(next, key);
        result = next;
      };
      tx.oncomplete = () => done(result);
      tx.onerror = tx.onabort = () => done(inMemory());
    } catch {
      done(inMemory());
    }
  });
}

export const loadProgress = (): Promise<Progress> => update('progress', parseProgress);
export const updateProgress = (edit: (p: Progress) => Progress): Promise<Progress> => update('progress', parseProgress, edit);
export const loadBackupState = (): Promise<BackupState> => update('backup', parseBackupState);
export const updateBackupState = (edit: (s: BackupState) => BackupState): Promise<BackupState> => update('backup', parseBackupState, edit);

/** Сообщает другим вкладкам, что прогресс изменился. */
const channel: BroadcastChannel | null = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('piano-piano/progress');
export const announceChange = (): void => channel?.postMessage('changed');
export function onOtherTabChange(listener: () => void): () => void {
  channel?.addEventListener('message', listener);
  return () => channel?.removeEventListener('message', listener);
}

export const EMPTY = { progress: EMPTY_PROGRESS, backup: NO_BACKUP };

import { parseStored, type StoredSettings } from '../core/settings';

const KEY = 'piano-piano/settings';
/** Если хранилище недоступно, настройки живут до закрытия вкладки. */
let memory: string | null = null;

export function loadSettings(): StoredSettings {
  try {
    return parseStored(memory ?? localStorage.getItem(KEY));
  } catch {
    return parseStored(memory);
  }
}

export function saveSettings(stored: StoredSettings): void {
  const text = JSON.stringify(stored);
  try {
    localStorage.setItem(KEY, text);
    memory = null;
  } catch {
    memory = text;
  }
}

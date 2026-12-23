/** persistent: браузер обещал не удалять данные сам. unknown: браузер не говорит. */
export type Persistence = 'persistent' | 'temporary' | 'unknown';

export async function persistence(): Promise<Persistence> {
  try {
    if (!navigator.storage?.persisted) return 'unknown';
    return (await navigator.storage.persisted()) ? 'persistent' : 'temporary';
  } catch {
    return 'unknown';
  }
}

/**
 * Просит постоянное хранилище. Chrome решает сам, без вопроса: обычно соглашается,
 * когда приложение установлено или им часто пользуются. Поэтому просить можно много раз.
 */
export async function askPersistent(): Promise<Persistence> {
  try {
    if (!navigator.storage?.persist) return 'unknown';
    return (await navigator.storage.persist()) ? 'persistent' : 'temporary';
  } catch {
    return 'unknown';
  }
}

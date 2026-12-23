const KEY = 'piano-piano/played';

/** Какие упражнения сыграны в этой вкладке: после перезагрузки урок можно продолжить. */
export function loadPlayed(): ReadonlySet<string> {
  try {
    const list: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
    return new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function savePlayed(played: ReadonlySet<string>): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...played]));
  } catch {
    // Без хранилища список живёт до перезагрузки.
  }
}

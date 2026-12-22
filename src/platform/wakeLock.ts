/** Не даёт экрану погаснуть. Если браузер не умеет, тихо ничего не делает. */
export async function keepAwake(): Promise<() => void> {
  try {
    const lock = await navigator.wakeLock?.request('screen');
    return () => void lock?.release();
  } catch {
    return () => undefined;
  }
}

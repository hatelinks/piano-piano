/**
 * Не даёт экрану погаснуть, пока не вызвали возвращённую функцию.
 * Браузер снимает запрет, когда вкладку скрыли, поэтому при возврате просим снова.
 * Если браузер не умеет или отказал, тихо ничего не делает.
 */
export function keepAwake(): () => void {
  let stopped = false;
  let lock: WakeLockSentinel | undefined;
  const release = (l?: WakeLockSentinel): void => void l?.release().catch(() => undefined);

  const acquire = async (): Promise<void> => {
    if (stopped || document.visibilityState !== 'visible') return;
    try {
      const fresh = await navigator.wakeLock?.request('screen');
      if (stopped) return release(fresh);
      release(lock);
      lock = fresh;
    } catch {
      // Отказ не мешает играть.
    }
  };
  const onVisible = (): void => void acquire();

  document.addEventListener('visibilitychange', onVisible);
  void acquire();
  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', onVisible);
    release(lock);
  };
}

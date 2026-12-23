import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepAwake } from '../src/platform/wakeLock';

/** Браузер: снимает блокировку, когда вкладка скрыта, как требует стандарт. */
function browser() {
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const locks: { released: boolean; release(): Promise<void> }[] = [];
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', {
    wakeLock: {
      request: async () => {
        if (doc.visibilityState !== 'visible') throw new Error('NotAllowedError');
        const lock = { released: false, release: async () => void (lock.released = true) };
        locks.push(lock);
        return lock;
      },
    },
  });
  return {
    awake: () => locks.filter((l) => !l.released).length,
    show(visible: boolean) {
      doc.visibilityState = visible ? 'visible' : 'hidden';
      if (!visible) for (const l of locks) l.released = true;
      doc.dispatchEvent(new Event('visibilitychange'));
    },
  };
}
const settle = () => new Promise((r) => setTimeout(r));
afterEach(() => vi.unstubAllGlobals());

describe('экран не гаснет', () => {
  it('держит экран, пока не остановили', async () => {
    const b = browser();
    const stop = keepAwake();
    await settle();
    expect(b.awake()).toBe(1);
    stop();
    await settle();
    expect(b.awake()).toBe(0);
  });

  it('после возврата на вкладку снова держит экран', async () => {
    const b = browser();
    const stop = keepAwake();
    await settle();
    b.show(false);
    expect(b.awake()).toBe(0);
    b.show(true);
    await settle();
    expect(b.awake()).toBe(1);
    stop();
  });

  it('остановка до ответа браузера не оставляет экран включённым', async () => {
    const b = browser();
    keepAwake()();
    await settle();
    expect(b.awake()).toBe(0);
  });

  it('после остановки возврат на вкладку ничего не включает', async () => {
    const b = browser();
    keepAwake()();
    b.show(false);
    b.show(true);
    await settle();
    expect(b.awake()).toBe(0);
  });

  it('без поддержки в браузере ничего не ломается', async () => {
    browser();
    vi.stubGlobal('navigator', {});
    const stop = keepAwake();
    await settle();
    expect(stop).not.toThrow();
  });
});

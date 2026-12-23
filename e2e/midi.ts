import type { Page } from '@playwright/test';

/** Подставная MIDI-клавиатура: тот же интерфейс, что у браузера. */
export async function fakeMidi(page: Page, clock: 'usb' | 'bluetooth' = 'usb'): Promise<void> {
  await page.addInitScript((kind) => {
    let sent = 0;
    const input: Record<string, unknown> = { id: 'usb', name: 'SMK-37 Pro', state: 'connected', onmidimessage: null };
    const inputs = new Map([['usb', input]]);
    const access = { inputs, outputs: new Map(), onstatechange: null as null | (() => void) };
    Object.assign(navigator, { requestMIDIAccess: async () => access });
    Object.assign(window, {
      send: (...data: number[]) => (input.onmidimessage as (e: unknown) => void)?.({ data: Uint8Array.from(data), timeStamp: performance.now() - (kind === 'bluetooth' ? 15000 + (sent++ % 5) * 4000 : 0) }),
      plug: (on: boolean) => {
        input.state = on ? 'connected' : 'disconnected';
        access.onstatechange?.();
      },
    });
  }, clock);
}
export const send = (page: Page, ...data: number[]) => page.evaluate((d) => (window as unknown as { send(...x: number[]): void }).send(...d), data);
export const plug = (page: Page, on: boolean) => page.evaluate((x) => (window as unknown as { plug(x: boolean): void }).plug(x), on);
export const tap = async (page: Page, midi: number) => {
  await send(page, 0x90, midi, 90);
  await send(page, 0x80, midi, 0);
};

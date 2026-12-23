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

/** Слушает то, что страница отдаёт в колонки: window.peak() даёт громкость сейчас. */
export async function hear(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode) {
      if (to instanceof AudioDestinationNode) {
        const probe = this.context.createAnalyser();
        connect.call(this, probe);
        Object.assign(window, { peak: () => {
          const b = new Float32Array(probe.fftSize);
          probe.getFloatTimeDomainData(b);
          return Math.max(...b);
        } });
      }
      return connect.call(this, to);
    } as typeof AudioNode.prototype.connect;
  });
  return () => page.evaluate(() => (window as unknown as { peak(): number }).peak());
}

/** Доступ к MIDI разрешён в прошлый раз. */
export const midiAllowed = (page: Page) => page.addInitScript(() => {
  const query = navigator.permissions.query.bind(navigator.permissions);
  navigator.permissions.query = (async (d: PermissionDescriptor) => ((d.name as string) === 'midi' ? { state: 'granted' } : query(d))) as typeof query;
});

/** Сколько раз клавиша рояля начинала звучать: window.starts. */
export async function countStarts(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const w = window as unknown as { starts: number; audio?: AudioContext };
    w.starts = 0;
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        w.audio = this;
      }
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      w.starts++;
      return start.apply(this, args as []);
    };
  });
  return () => page.evaluate(() => (window as unknown as { starts: number }).starts);
}

/** Браузер включил звук. До этого слишком короткое нажатие по замыслу не звучит. Нужен countStarts. */
export const awake = (page: Page) => page.waitForFunction(() => (window as unknown as { audio?: AudioContext }).audio?.state === 'running');

/** «Жду тебя»: играет то, что подсвечено, до экрана итога. */
export async function playAll(page: Page): Promise<void> {
  const target = page.locator('.staff [data-state=now]').first();
  const result = page.getByRole('button', { name: 'Сыграть ещё раз' });
  let last = '';
  while (!(await result.isVisible())) {
    const id = await target.getAttribute('data-id', { timeout: 200 }).catch(() => null);
    if (id && id !== last) {
      await tap(page, Number(await target.getAttribute('data-midi')));
      last = id;
    } else await page.waitForTimeout(20);
  }
}

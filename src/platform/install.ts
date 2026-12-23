/**
 * installed: открыто как приложение. ready: браузер готов установить по кнопке.
 * Остальное: как установить вручную в этом браузере.
 */
export type InstallState = 'installed' | 'ready' | 'chrome' | 'safari-mac' | 'safari-ios' | 'other';

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let offer: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = (): void => listeners.forEach((l) => l());

// Chrome сообщает о готовности один раз, вскоре после загрузки: ловим сразу, до появления экрана.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    offer = e as InstallEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    offer = null;
    installed = true;
    changed();
  });
}

function standalone(): boolean {
  return matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function installState(): InstallState {
  if (installed || standalone()) return 'installed';
  if (offer) return 'ready';
  const ua = navigator.userAgent;
  // iPad представляется как Mac, отличается касаниями.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return 'safari-ios';
  if (/Chrome\//.test(ua) && !/Edg\/|OPR\//.test(ua)) return 'chrome';
  if (/Safari\//.test(ua) && /Macintosh/.test(ua) && !/Chrome\/|Chromium\//.test(ua)) return 'safari-mac';
  return 'other';
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener);
  const mode = matchMedia('(display-mode: standalone)');
  mode.addEventListener('change', listener);
  return () => {
    listeners.delete(listener);
    mode.removeEventListener('change', listener);
  };
}

/** Показывает окно установки браузера. true: установили. */
export async function install(): Promise<boolean> {
  const event = offer;
  if (!event) return false;
  // Окно можно показать один раз.
  offer = null;
  const { outcome } = await event.prompt();
  if (outcome === 'accepted') installed = true;
  changed();
  return outcome === 'accepted';
}

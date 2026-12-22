export type MicProblem = 'denied' | 'missing' | 'busy' | 'insecure' | 'unknown';

export class MicError extends Error {
  constructor(readonly problem: MicProblem, detail = '') {
    super(detail || problem);
  }
}

export const MIC_HELP: Record<MicProblem, { title: string; todo: string }> = {
  denied: { title: 'Нет доступа к микрофону', todo: 'Разреши микрофон для этого сайта. На iPhone: Настройки → Приложения → Safari → Микрофон. Затем обнови страницу.' },
  missing: { title: 'Микрофон не найден', todo: 'Подключи микрофон или отсоедини гарнитуру без микрофона и попробуй ещё раз.' },
  busy: { title: 'Микрофон занят', todo: 'Закрой звонок, диктофон и другие вкладки, которые используют микрофон, и попробуй ещё раз.' },
  insecure: { title: 'Браузер не даёт микрофон на этой странице', todo: 'Открой страницу по адресу, который начинается с https, в Safari или Chrome.' },
  unknown: { title: 'Микрофон не включился', todo: 'Обнови страницу и попробуй ещё раз. Если не поможет, перезапусти браузер.' },
};

export interface MicReport {
  label: string;
  sampleRate: number;
  bluetooth: boolean;
  /** Что устройство само говорит об обработке: true включена, false выключена, null не сообщает. */
  processing: { echoCancellation: boolean | null; noiseSuppression: boolean | null; autoGainControl: boolean | null };
}

export interface MicSession {
  report: MicReport;
  /** Вызывается, если звук прервался: звонок, отключение, блокировка экрана. */
  onInterrupted: (() => void) | null;
  onBlock: ((samples: Float32Array) => void) | null;
  close(): Promise<void>;
}

const flag = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : typeof v === 'string' ? v !== 'none' : null);
/** Название устройства выдаёт беспроводную гарнитуру не всегда, это только подсказка. */
export const looksBluetooth = (label: string): boolean => /bluetooth|airpods|hands-?free|headset \(|buds|beats|wh-1000|wf-1000/i.test(label);

export async function openMicrophone(): Promise<MicSession> {
  if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === 'undefined') throw new MicError('insecure');
  // Контекст создаём до ожидания разрешения: иначе Safari не считает это действием пользователя.
  const context = new AudioContext({ latencyHint: 'interactive' });
  const resumed = context.resume().catch(() => undefined);
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
  } catch (e) {
    void context.close();
    const name = e instanceof DOMException ? e.name : '';
    throw new MicError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : name === 'NotReadableError' || name === 'AbortError' ? 'busy' : 'unknown', String(e));
  }
  const track = stream.getAudioTracks()[0]!;
  try {
    await resumed;
    await context.audioWorklet.addModule(`${import.meta.env.BASE_URL}worklets/capture.js`);
    const source = context.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(context, 'capture', { numberOfOutputs: 1 });
    // Без пути к выходу некоторые браузеры не запускают обработку. Узел отдаёт тишину.
    source.connect(node).connect(context.destination);
    const settings = track.getSettings() as MediaTrackSettings & Record<string, unknown>;
    let closed = false;
    const session: MicSession = {
      report: {
        label: track.label,
        sampleRate: context.sampleRate,
        bluetooth: looksBluetooth(track.label),
        processing: {
          echoCancellation: flag(settings.echoCancellation),
          noiseSuppression: flag(settings.noiseSuppression),
          autoGainControl: flag(settings.autoGainControl),
        },
      },
      onBlock: null,
      onInterrupted: null,
      async close() {
        if (closed) return;
        closed = true;
        node.port.onmessage = null;
        track.stop();
        source.disconnect();
        await context.close().catch(() => undefined);
      },
    };
    node.port.onmessage = (e: MessageEvent<{ samples: Float32Array }>) => session.onBlock?.(e.data.samples);
    const lost = (): void => {
      if (!closed) session.onInterrupted?.();
    };
    track.addEventListener('ended', lost);
    track.addEventListener('mute', lost);
    context.addEventListener('statechange', () => {
      if (context.state !== 'running') lost();
    });
    return session;
  } catch (e) {
    track.stop();
    void context.close();
    throw new MicError('unknown', String(e));
  }
}

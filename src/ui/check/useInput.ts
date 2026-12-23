import { useCallback, useEffect, useRef, useState } from 'react';
import { NoteTracker } from '../../core/input/noteTracker';
import type { NoteEvent, NoteListener } from '../../core/input/types';
import { MidiConnection, MidiError, type MidiProblem, type MidiState } from '../../platform/midi';
import { loadSettings } from '../../platform/settingsStore';
import { Sound } from '../../platform/sound';

/** Столько ждём, прежде чем просить нажать на страницу: разрешённый звук просыпается быстрее. */
const BLOCKED_AFTER_MS = 300;

export interface Input {
  midi: MidiState | null;
  problem: MidiProblem | null;
  /** Инструмент играл и пропал. */
  lost: boolean;
  held: ReadonlySet<number>;
  latencies: readonly number[];
  presses: readonly NoteEvent[];
  /** Браузер не даёт звучать, пока человек не нажмёт на страницу. */
  blocked: boolean;
  sound: boolean;
  setSound(on: boolean): void;
  /** Весь звук приложения, один на всех. Первый раз звать по нажатию кнопки. */
  audio(): Sound;
  connect(): Promise<boolean>;
  press(midi: number): void;
  release(midi: number): void;
  /** Подписчик получает каждое событие сразу, не дожидаясь перерисовки. */
  listen(listener: NoteListener | null): void;
  forget(): void;
}

/** Инструмент и звук всего приложения. Вызывать один раз, в App: второй вызов удвоил бы звук клавиш. */
export function useInput(): Input {
  const [midi, setMidi] = useState<MidiState | null>(null);
  const [problem, setProblem] = useState<MidiProblem | null>(null);
  const [lost, setLost] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [held, setHeld] = useState<ReadonlySet<number>>(new Set());
  const [sound, setSoundState] = useState(true);
  const soundRef = useRef(true);
  const connection = useRef<MidiConnection | null>(null);
  const audio = useRef<Sound | null>(null);
  const listener = useRef<NoteListener | null>(null);
  const screen = useRef(new NoteTracker('screen'));
  const latencies = useRef<number[]>([]);
  const presses = useRef<NoteEvent[]>([]);
  const active = useRef<string | null>(null);
  /** Номер последнего подключения: опоздавшее закрываем, иначе клавиши звучали бы дважды. */
  const attempt = useRef(0);

  const getAudio = useCallback((): Sound => {
    if (audio.current) return audio.current;
    const created = new Sound();
    audio.current = created;
    created.setVolumes(loadSettings().volumes);
    const check = (): void => {
      if (audio.current === created) setBlocked(!created.running);
    };
    setTimeout(() => {
      check();
      created.context.addEventListener('statechange', check);
    }, BLOCKED_AFTER_MS);
    return created;
  }, []);

  const handle = useCallback((e: NoteEvent): void => {
    if (e.off === null) {
      if (soundRef.current) getAudio().keyDown(e.id, e.midi, e.velocity);
      presses.current.push(e);
      // Кадр уходит на экран сразу после requestAnimationFrame: меряем до этого момента.
      if (e.source === 'midi' && document.visibilityState === 'visible') {
        requestAnimationFrame(() => {
          const { port1, port2 } = new MessageChannel();
          port1.onmessage = () => {
            latencies.current.push(performance.now() - e.on);
            port1.close();
          };
          port2.postMessage(0);
        });
      }
    } else audio.current?.keyUp(e.id);
    setHeld((old) => {
      const next = new Set(old);
      if (e.off === null) next.add(e.midi);
      else next.delete(e.midi);
      return next;
    });
    listener.current?.(e);
  }, [getAudio]);

  const connect = useCallback(async (): Promise<boolean> => {
    const mine = ++attempt.current;
    getAudio();
    connection.current?.close();
    connection.current = null;
    setProblem(null);
    try {
      const c = await MidiConnection.open();
      if (mine !== attempt.current) {
        c.close();
        return false;
      }
      connection.current = c;
      c.onNote = handle;
      c.onState = (s) => {
        if (active.current && !s.active) setLost(true);
        if (s.active) setLost(false);
        active.current = s.active;
        setMidi(s);
      };
      setMidi(c.state);
      return true;
    } catch (e) {
      if (mine === attempt.current) setProblem(e instanceof MidiError ? e.problem : 'failed');
      return false;
    }
  }, [handle, getAudio]);

  useEffect(() => {
    let here = true;
    void MidiConnection.allowed().then((yes) => {
      if (yes && here && !connection.current) void connect();
    });
    const wake = (): void => audio.current?.wake();
    const gestures = ['pointerdown', 'pointerup', 'keydown'] as const;
    for (const g of gestures) window.addEventListener(g, wake, true);
    return () => {
      here = false;
      for (const g of gestures) window.removeEventListener(g, wake, true);
    };
  }, [connect]);

  useEffect(() => () => {
    attempt.current++;
    connection.current?.close();
    audio.current?.close();
    connection.current = null;
    audio.current = null;
  }, []);

  return {
    midi, problem, lost, held, blocked, sound,
    latencies: latencies.current,
    presses: presses.current,
    setSound: useCallback((on: boolean) => {
      soundRef.current = on;
      setSoundState(on);
    }, []),
    audio: getAudio,
    connect,
    press: (m) => screen.current.press(m, 0.7, performance.now()).forEach(handle),
    release: (m) => screen.current.release(m, performance.now()).forEach(handle),
    listen: useCallback((l: NoteListener | null) => {
      listener.current = l;
    }, []),
    forget: () => {
      latencies.current.length = 0;
      presses.current.length = 0;
    },
  };
}

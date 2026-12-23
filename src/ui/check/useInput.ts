import { useCallback, useEffect, useRef, useState } from 'react';
import { NoteTracker } from '../../core/input/noteTracker';
import type { NoteEvent, NoteListener } from '../../core/input/types';
import { MidiConnection, MidiError, type MidiProblem, type MidiState } from '../../platform/midi';
import { Sound } from '../../platform/sound';

export interface Input {
  midi: MidiState | null;
  problem: MidiProblem | null;
  /** Инструмент играл и пропал. */
  lost: boolean;
  held: ReadonlySet<number>;
  latencies: readonly number[];
  presses: readonly NoteEvent[];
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

export function useInput(): Input {
  const [midi, setMidi] = useState<MidiState | null>(null);
  const [problem, setProblem] = useState<MidiProblem | null>(null);
  const [lost, setLost] = useState(false);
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

  const handle = useCallback((e: NoteEvent): void => {
    if (e.off === null) {
      if (soundRef.current) (audio.current ??= new Sound()).keyDown(e.id, e.midi, e.velocity);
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
  }, []);

  const connect = useCallback(async (): Promise<boolean> => {
    audio.current ??= new Sound();
    connection.current?.close();
    connection.current = null;
    setProblem(null);
    try {
      const c = await MidiConnection.open();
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
      setProblem(e instanceof MidiError ? e.problem : 'failed');
      return false;
    }
  }, [handle]);

  useEffect(() => () => {
    connection.current?.close();
    audio.current?.close();
    connection.current = null;
    audio.current = null;
  }, []);

  return {
    midi, problem, lost, held, sound,
    latencies: latencies.current,
    presses: presses.current,
    setSound: (on) => {
      soundRef.current = on;
      setSoundState(on);
    },
    audio: useCallback(() => (audio.current ??= new Sound()), []),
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

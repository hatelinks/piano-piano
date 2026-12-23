import { useCallback, useEffect, useRef, useState } from 'react';
import { SongClock } from '../../core/game/clock';
import type { Feedback, GameSession, NoteState, PlaySettings, Volumes } from '../../core/game/types';
import { WaitSession } from '../../core/game/waitSession';
import { rangeBeats, type BarRange, type Hand, type Part, type Song } from '../../core/score/types';
import type { Input } from '../check/useInput';

/** Что игре нужно от звука. Время в секундах AudioContext. */
export interface GameSound {
  now(): number;
  /** Что слышно в этот миг performance.now, за вычетом задержки вывода. */
  heardAt(ms: number): number;
  /** Песня зазвучит по часам. Вызов заменяет прежний. */
  follow(song: Song, clock: SongClock, parts: readonly Part[], range: BarRange, metronome?: boolean): void;
  stop(): void;
  setVolumes(v: Volumes): void;
}

/** Послушать: вся песня или только своя партия. */
export type Listen = 'song' | 'part';
export type Phase = 'playing' | 'listening' | 'paused' | 'done';
/** Как создать проход «В темпе». */
export type TempoFactory = (song: Song, clock: SongClock, settings: PlaySettings, range: BarRange) => GameSession;

interface Options {
  song: Song;
  settings: PlaySettings;
  range: BarRange;
  /** Фрагмент повторяется по кругу. */
  looped: boolean;
  input: Input;
  sound: GameSound;
  tempo: TempoFactory;
}

const handsOf = (s: PlaySettings): Hand[] => (s.hands === 'both' ? ['right', 'left'] : [s.hands]);

export function useGame({ song, settings, range, looped, input, sound, tempo }: Options) {
  const [phase, setPhaseState] = useState<Phase>('paused');
  const [version, setVersion] = useState(0);
  const [feedback, setFeedback] = useState<{ value: Feedback } | null>(null);
  const [bar, setBar] = useState(range.from);
  /** Счёт перед началом: 1, 2, 3, 4. 0: песня идёт. */
  const [countIn, setCountIn] = useState(0);
  /** Ноты, которые играет приложение при прослушивании. */
  const [sounding, setSounding] = useState<readonly string[]>([]);
  const [pass, setPass] = useState(1);
  const clock = useRef(new SongClock(song.bpm));
  const session = useRef<GameSession | null>(null);
  const listen = useRef<Listen | null>(null);
  const phaseRef = useRef<Phase>('paused');
  const moving = useRef<SVGGElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const follow = useRef<() => void>(() => undefined);
  const shift = useRef<(beat: number) => string>(() => '');
  const latest = useRef({ settings, range, looped, tempo });
  latest.current = { settings, range, looped, tempo };

  const setPhase = useCallback((p: Phase): void => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const run = useCallback((beat: number | null): void => {
    const { settings: s, range: r } = latest.current;
    const c = clock.current;
    const now = sound.now();
    c.setSpeed(s.speed, now);
    const from = beat ?? rangeBeats(song, r).start;
    const game = session.current;
    if (game instanceof WaitSession) game.begin(now, from);
    // Отсчёт в один такт. Перед прослушиванием он не нужен.
    else c.start(from, now + (game ? song.beatsPerBar * c.beatSeconds : 0) + 0.1);
    const hands = handsOf(s);
    const parts: Part[] = listen.current === 'part' ? hands
      : listen.current === 'song' ? ['right', 'left', 'backing']
      : [...(['right', 'left'] as const).filter((h) => !hands.includes(h)), 'backing'];
    follow.current = () => sound.follow(song, c, parts, r, game !== null && s.mode === 'tempo');
    follow.current();
    setPhase(game ? 'playing' : 'listening');
  }, [song, sound, setPhase]);

  /** Новый проход с начала фрагмента. */
  const start = useCallback((what: Listen | null = null): void => {
    const { settings: s, range: r } = latest.current;
    const c = clock.current;
    listen.current = what;
    session.current = what ? null
      : s.mode === 'wait' ? new WaitSession(song, c, { hands: s.hands, range: r, outputDelay: () => sound.now() - sound.heardAt(performance.now()) })
      : latest.current.tempo(song, c, s, r);
    setFeedback(null);
    setSounding([]);
    setVersion((v) => v + 1);
    run(null);
  }, [song, sound, run]);

  const pause = useCallback((): void => {
    if (phaseRef.current !== 'playing' && phaseRef.current !== 'listening') return;
    clock.current.pause(sound.heardAt(performance.now()));
    sound.stop();
    setCountIn(0);
    setPhase('paused');
  }, [sound, setPhase]);

  /** Продолжить с того же места. */
  const resume = useCallback((): void => {
    if (!session.current && !listen.current) return start();
    run(clock.current.beatAt(sound.now()));
  }, [run, start, sound]);

  // Скорость меняется на ходу, остальное начинает новый проход.
  useEffect(() => clock.current.setSpeed(settings.speed, sound.now()), [settings.speed, sound]);

  const { listen: subscribe } = input;
  useEffect(() => {
    subscribe((e) => {
      const game = session.current;
      if (!game || phaseRef.current !== 'playing') return;
      const f = game.play(e, sound.heardAt(e.off ?? e.on));
      if (!f) return;
      // «Жду тебя»: песня тронулась, пусть зазвучит вместе с клавишей.
      if (f.type === 'hit') follow.current();
      setFeedback({ value: f });
      setVersion((v) => v + 1);
    });
    return () => subscribe(null);
  }, [subscribe, sound]);

  useEffect(() => {
    if (phase !== 'playing' && phase !== 'listening') return;
    let frame = 0;
    const { start: first, end } = rangeBeats(song, latest.current.range);
    const tick = (): void => {
      frame = requestAnimationFrame(tick);
      const c = clock.current;
      const heard = sound.heardAt(performance.now());
      const beat = c.beatAt(heard);
      moving.current?.setAttribute('transform', shift.current(beat));
      if (progress.current) progress.current.style.width = `${(100 * (beat - first)) / (end - first)}%`;
      setBar(Math.min(latest.current.range.to, Math.floor(beat / song.beatsPerBar) + 1));
      const game = session.current;
      if (!game) {
        const list = song.notes.filter((n) => n.beat <= beat && beat < n.beat + n.beats - 0.08 && (listen.current === 'song' || handsOf(latest.current.settings).includes(n.hand))).map((n) => n.id);
        setSounding((old) => (old.join() === list.join() ? old : list));
        if (beat >= end) {
          sound.stop();
          setPhase('paused');
          listen.current = null;
        }
        return;
      }
      const startsAt = c.timeOf(c.beatAt(-Infinity));
      const left = game instanceof WaitSession || startsAt === null ? 0 : Math.ceil((startsAt - heard) / c.beatSeconds);
      setCountIn(left > 0 ? Math.max(1, song.beatsPerBar - left + 1) : 0);
      const news = game.advance(heard);
      if (news.length) {
        setFeedback({ value: news.at(-1)! });
        setVersion((v) => v + 1);
      }
      // Последняя нота и сопровождение дозвучат до конца такта.
      if (!game.finished || beat < end) return;
      if (latest.current.looped) {
        setPass((n) => n + 1);
        start();
      } else {
        sound.stop();
        setPhase('done');
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, song, sound, start, setPhase]);

  // Вкладку спрятали или клавиатура пропала: ждать нечего, останавливаемся.
  useEffect(() => {
    const hide = (): void => {
      if (document.hidden) pause();
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [pause]);
  useEffect(() => {
    if (input.lost) pause();
  }, [input.lost, pause]);
  useEffect(() => () => sound.stop(), [sound]);

  const states: readonly NoteState[] = session.current?.states ?? [];
  const target: readonly NoteState[] = session.current?.target ?? [];
  return { phase, version, feedback, bar, countIn, pass, sounding, states, target, moving, progress, shift, start, pause, resume, clock: clock.current };
}

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Feedback, NoteState, PlaySettings } from '../../core/game/types';
import { explain } from '../../core/grading/stepJudge';
import { nameBoth } from '../../core/pitch';
import type { BarRange, Song } from '../../core/score/types';
import { bpmOf } from '../../core/settings';
import type { Input } from '../check/useInput';
import { Keyboard, type KeyMark } from '../Keyboard';
import { FallingView, fallingShift } from './FallingView';
import { StaffView, staffShift } from './StaffView';
import { useGame, type GameSound, type TempoFactory } from './useGame';
import './play.css';

interface Props {
  song: Song;
  settings: PlaySettings;
  range: BarRange;
  looped: boolean;
  keyboard: { low: number; high: number };
  input: Input;
  sound: GameSound;
  tempo: TempoFactory;
  onView(view: PlaySettings['view']): void;
  /** Панель паузы и итог поверх игры. */
  overlay(game: ReturnType<typeof useGame>): ReactNode;
}

/** Сколько видна подсказка в темпе. */
const NOTICE_MS = 1100;
const HANDS = { right: 'правая рука', left: 'левая рука', both: 'обе руки' } as const;

export function PlayScreen({ song, settings, range, looped, keyboard, input, sound, tempo, onView, overlay }: Props) {
  const game = useGame({ song, settings, range, looped, input, sound, tempo });
  const { phase, feedback, start, version } = game;
  const falling = settings.view === 'falling';
  game.shift.current = falling ? fallingShift : staffShift;

  useEffect(() => start(), [start]);

  // Новый вид ставим на место сразу, не дожидаясь кадра: на паузе кадров нет.
  useEffect(() => {
    game.moving.current?.setAttribute('transform', game.shift.current(game.clock.beatAt(sound.heardAt(performance.now()))));
  }, [falling, game.moving, game.shift, game.clock, sound]);

  const states = useMemo(() => new Map(game.states.map((s) => [s.note.id, s])), [game.states]);
  const current = phase === 'listening' ? song.notes.filter((n) => game.sounding.includes(n.id)) : game.target.map((s) => s.note);
  const targetKey = current.map((n) => n.id).join();
  const target = useMemo(() => new Set(targetKey.split(',')), [targetKey]);
  // «Жду тебя» держит подсказку об ошибке до верной ноты, в темпе она быстро гаснет.
  const [expired, setExpired] = useState<unknown>(null);
  useEffect(() => {
    if (!feedback || settings.mode === 'wait') return;
    const t = setTimeout(() => setExpired(feedback), NOTICE_MS);
    return () => clearTimeout(t);
  }, [feedback, settings.mode]);
  const fresh = feedback && expired !== feedback ? feedback.value : null;
  const wrong = fresh?.type === 'wrong' ? fresh.mistake.played : null;

  const marks = new Map<number, KeyMark>(current.map((n) => [n.midi, 'now']));
  if (wrong !== null) marks.set(wrong, 'bad');
  const view = { song, range, states, target, names: settings.names, wrong, moving: game.moving, version };
  const strip = stripOf(fresh, game.target, phase === 'listening', game.countIn);

  return (
    <main className="play">
      <header>
        <button className="pause" onClick={game.pause} aria-label="Пауза"><i /><i /></button>
        <div className="title">
          <h1>{song.title}</h1>
          <small>{phase === 'listening' ? 'Прослушивание' : `${settings.mode === 'wait' ? 'Жду тебя' : 'В темпе'} · ${HANDS[settings.hands]}`}</small>
        </div>
        <div className="song-progress"><div ref={game.progress} /></div>
        <span className="bar-count">Такт {game.bar} из {song.bars}{looped && ` · круг ${game.pass}`}</span>
        <span className="speed">Темп {bpmOf(settings.speed, song.bpm)}</span>
        <button className="ghost view" onClick={() => onView(falling ? 'staff' : 'falling')}>{falling ? 'Показать стан' : 'Показать падающие ноты'}</button>
      </header>
      <div className={`strip ${strip.kind}`} role="status">
        <span className="icon" aria-hidden>{strip.icon}</span><strong>{strip.text}</strong><span>{strip.hint}</span>
      </div>
      <div className="song-stage">
        {falling ? <FallingView {...view} from={keyboard.low} to={keyboard.high} /> : <StaffView {...view} />}
        {game.countIn > 0 && <div className="count-in" aria-hidden>{game.countIn}</div>}
      </div>
      <Keyboard from={keyboard.low} to={keyboard.high} marks={marks} names left={new Set(current.filter((n) => n.hand === 'left').map((n) => n.midi))}
        fingers={new Map(current.map((n) => [n.midi, n.finger]))} onPress={input.press} onRelease={input.release} />
      {overlay(game)}
    </main>
  );
}

interface Strip { kind: 'wait' | 'good' | 'bad' | 'late'; icon: string; text: string; hint: string }

function stripOf(f: Feedback | null, target: readonly NoteState[], listening: boolean, countIn: number): Strip {
  if (listening) return { kind: 'wait', icon: '♪', text: 'Слушай', hint: 'Клавиши подсвечены, играть не нужно' };
  if (countIn) return { kind: 'wait', icon: '♪', text: 'Приготовься', hint: 'Начинаем после отсчёта' };
  if (f?.type === 'wrong') return { kind: 'bad', icon: '✕', text: explain(f.mistake), hint: '' };
  if (f?.type === 'missed') return { kind: 'late', icon: '–', text: 'Пропуск', hint: 'Догоняй, песня идёт дальше' };
  if (f?.type === 'hit' && f.timing) return { kind: 'good', icon: '✓', text: f.timing === 'onTime' ? 'Верно' : `Верно, чуть ${f.timing === 'early' ? 'рано' : 'поздно'}`, hint: '' };
  if (!target.length) return { kind: 'good', icon: '✓', text: 'Все ноты сыграны', hint: '' };
  return { kind: 'wait', icon: '♪', text: `Сыграй ${target.map((s) => nameBoth(s.note.midi)).join(' и ')}`, hint: target.length > 1 ? `пальцы ${target.map((s) => s.note.finger).join(' и ')}` : `палец ${target[0]!.note.finger}` };
}

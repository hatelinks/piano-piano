import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { summarize } from '../../core/game/result';
import { TempoSession } from '../../core/game/tempoSession';
import type { GameResult, Loop, PlaySettings } from '../../core/game/types';
import type { Song } from '../../core/score/types';
import type { OwnSettings } from '../../core/settings';
import { keepAwake } from '../../platform/wakeLock';
import type { Input } from '../check/useInput';
import { PausePanel, type Piece } from './PausePanel';
import { PlayScreen } from './PlayScreen';
import { ResultScreen } from './ResultScreen';
import type { TempoFactory } from './useGame';
import { usePlaySettings, type SongSettings } from './usePlaySettings';

const KEYBOARD = { low: 48, high: 84 };
const tempo: TempoFactory = (song, clock, { hands, strictness }, range) => new TempoSession(song, clock, { hands, strictness, range });

interface Props {
  song: Song;
  input: Input;
  /** Урок задаёт свою руку и режим. Объект должен быть постоянным. */
  hint?: OwnSettings | undefined;
  /** «К песням» или «К уроку». */
  exit?: string;
  piece?: Piece;
  onExit(): void;
  /** Сыграно целиком, без выбранных тактов. Зовётся один раз за проход. */
  onDone(result: GameResult, settings: PlaySettings): void;
  /** Что предложить на экране итога, кроме повтора. whole: сыграно целиком, а не выбранные такты. */
  next?(result: GameResult, settings: PlaySettings, whole: boolean): NonNullable<ComponentProps<typeof ResultScreen>['next']>;
}

/** Одна песня или упражнение урока: игра, пауза и итог. */
export function SongGame({ song, input, hint, exit = 'К песням', piece = 'song', onExit, onDone, next }: Props) {
  const stored = usePlaySettings(song.id, hint);
  const oneHand = useMemo(() => new Set(song.notes.map((n) => n.hand)).size < 2, [song]);
  const [loop, setLoop] = useState<Loop>(null);
  /** Темп «Повторить в темпе 60»: действует, пока его не поменяют, в настройки не пишется. */
  const [once, setOnce] = useState<number | null>(null);
  /** Новый проход: экран игры создаётся заново. */
  const [run, setRun] = useState(0);
  const again = useCallback(() => setRun((n) => n + 1), []);
  const [sound] = useState(() => input.audio());

  useEffect(() => keepAwake(), []);
  useEffect(() => sound.setVolumes(stored.volumes), [sound, stored.volumes]);

  const settings = useMemo(() => (once === null ? stored.settings : { ...stored.settings, speed: once }), [stored.settings, once]);
  const panel: SongSettings = {
    ...stored,
    settings,
    change: (c) => {
      if (c.speed !== undefined) setOnce(null);
      stored.change(c);
    },
  };
  /** Проход, результат которого уже записан: итог рисуется много раз, записать нужно один. */
  const saved = useRef(-1);
  const range = useMemo(() => loop ?? { from: 1, to: song.bars }, [loop, song]);

  return (
    <PlayScreen key={run} song={song} settings={settings} range={range} looped={loop !== null} keyboard={KEYBOARD} input={input} sound={sound} tempo={tempo}
      onView={(view) => stored.change({ view })}
      overlay={(game) => (
        game.phase === 'paused' ? (
          <PausePanel song={panel} loop={loop} barCount={song.bars} bpm={song.bpm} currentBar={game.bar} onLoop={setLoop} onContinue={game.resume} onRestart={again} onListenSong={() => game.start('song')} onListenPart={() => game.start('part')} onExit={onExit} exit={exit} oneHand={oneHand} piece={piece} />
        ) : game.phase === 'done' ? (
          <div className="result-over">
            <OnShow run={() => {
              // Засчитываем только песню целиком: повтор тактов это тренировка.
              if (loop !== null || saved.current === run || !game.states.length) return;
              saved.current = run;
              onDone(summarize(game.states, settings.mode, song), settings);
            }} />
            <ResultScreen title={song.title} bpm={song.bpm} result={summarize(game.states, settings.mode, song)} settings={settings} loop={loop}
              onRepeat={(bars, speed) => {
                setLoop(bars);
                setOnce(speed);
                again();
              }}
              onAgain={() => {
                setOnce(null);
                again();
              }}
              onExit={onExit} exit={exit} next={next?.(summarize(game.states, settings.mode, song), settings, loop === null)} />
          </div>
        ) : null
      )} />
  );
}

function OnShow({ run }: { run(): void }) {
  useEffect(run, []);
  return null;
}

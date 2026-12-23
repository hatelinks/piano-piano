import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { summarize } from '../../core/game/result';
import { TempoSession } from '../../core/game/tempoSession';
import type { Loop } from '../../core/game/types';
import type { Song } from '../../core/score/types';
import { keepAwake } from '../../platform/wakeLock';
import type { Input } from '../check/useInput';
import { recordSong } from '../progress/useProgress';
import { PausePanel } from './PausePanel';
import { PlayScreen } from './PlayScreen';
import { ResultScreen } from './ResultScreen';
import type { TempoFactory } from './useGame';
import { usePlaySettings, type SongSettings } from './usePlaySettings';

const KEYBOARD = { low: 48, high: 84 };
const tempo: TempoFactory = (song, clock, { hands, strictness }, range) => new TempoSession(song, clock, { hands, strictness, range });

/** Одна песня: игра, пауза и итог. */
export function SongGame({ song, input, onSongs }: { song: Song; input: Input; onSongs(): void }) {
  const stored = usePlaySettings(song.id);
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
          <PausePanel song={panel} loop={loop} barCount={song.bars} bpm={song.bpm} currentBar={game.bar} onLoop={setLoop} onContinue={game.resume} onRestart={again} onListenSong={() => game.start('song')} onListenPart={() => game.start('part')} onSongs={onSongs} />
        ) : game.phase === 'done' ? (
          <div className="result-over">
            <OnShow run={() => {
              // В прогресс идёт только песня целиком: повтор тактов это тренировка.
              if (loop !== null || saved.current === run || !game.states.length) return;
              saved.current = run;
              void recordSong(song.id, summarize(game.states, settings.mode, song), settings);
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
              onSongs={onSongs} />
          </div>
        ) : null
      )} />
  );
}

function OnShow({ run }: { run(): void }) {
  useEffect(run, []);
  return null;
}

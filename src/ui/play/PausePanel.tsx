import { useEffect, useRef, useState } from 'react';
import type { Loop } from '../../core/game/types';
import { SettingsFields } from './SettingsFields';
import type { SongSettings } from './usePlaySettings';

interface Props {
  song: SongSettings;
  loop: Loop;
  barCount: number;
  /** Темп песни, ударов в минуту. */
  bpm: number;
  /** Такт, на котором остановились. */
  currentBar: number;
  onLoop(loop: Loop): void;
  onContinue(): void;
  /** Начать проход заново, уже с новыми настройками. */
  onRestart(): void;
  onListenSong(): void;
  onListenPart(): void;
  onExit(): void;
  /** Куда ведёт выход. */
  exit?: string;
  /** Партия только для одной руки: выбирать руку незачем. */
  oneHand?: boolean;
  /** «песня» или «упражнение» в подписях. */
  piece?: Piece;
}

export type Piece = 'song' | 'exercise';

const WORDS: Record<Piece, { of: string; within: string; whole: string; listen: string }> = {
  song: { of: 'этой песни', within: 'в этой песне', whole: 'Всю песню', listen: 'Послушать песню' },
  exercise: { of: 'этого упражнения', within: 'в этом упражнении', whole: 'Всё упражнение', listen: 'Послушать упражнение' },
};

/** Окно паузы поверх экрана игры. Показывай, пока игра стоит: при открытии запоминает, с чем играли. */
export function PausePanel({ song, loop, barCount, bpm, currentBar, onLoop, onContinue, onRestart, onListenSong, onListenPart, onExit, exit = 'К песням', oneHand = false, piece = 'song' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const words = WORDS[piece];
  const pass = `${song.settings.mode} ${song.settings.hands} ${loop?.from}-${loop?.to}`;
  const [startedWith] = useState(pass);
  // Другой режим, рука или фрагмент: старый проход продолжить нельзя.
  const fresh = pass !== startedWith;
  const go = fresh ? onRestart : onContinue;

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    main.current?.focus();
    return () => el.close();
  }, []);

  return (
    <dialog ref={dialog} className="play-pause" aria-labelledby="play-pause-title" onCancel={(e) => {
      e.preventDefault();
      go();
    }}>
      <header>
        <div>
          <h1 id="play-pause-title">Пауза</h1>
          <button type="button" className="ghost" onClick={onExit}>{exit}</button>
        </div>
        {song.own
          ? <p>Настройки только для {words.of}. <button type="button" className="play-link" onClick={song.reset}>Вернуть общие</button> <button type="button" className="play-link" onClick={song.makeDefault}>Сделать общими</button></p>
          : <p>Сейчас общие настройки. Изменения останутся {words.within}.</p>}
      </header>
      <SettingsFields settings={song.settings} volumes={song.volumes} loop={loop} barCount={barCount} bpm={bpm} currentBar={currentBar} oneHand={oneHand} whole={words.whole}
        onChange={song.change} onVolumes={song.changeVolumes} onLoop={onLoop} />
      <footer>
        <button type="button" ref={main} className="primary play-main" onClick={go}>{fresh ? 'Начать' : 'Продолжить'}</button>
        {!fresh && <button type="button" className="ghost" onClick={onRestart}>С начала</button>}
        <button type="button" className="ghost" onClick={onListenSong}>{words.listen}</button>
        {!oneHand && <button type="button" className="ghost" onClick={onListenPart}>Послушать мою партию</button>}
      </footer>
    </dialog>
  );
}

// Только для проверки в браузере: панели без экрана игры. В сборку приложения не входит.
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { GameResult, Loop } from '../../src/core/game/types';
import type { ScoreNote } from '../../src/core/score/types';
import { PausePanel } from '../../src/ui/play/PausePanel';
import { ResultScreen } from '../../src/ui/play/ResultScreen';
import { usePlaySettings } from '../../src/ui/play/usePlaySettings';
import '../../src/ui/styles.css';

const query = new URLSearchParams(location.search);
const missed: ScoreNote = { id: 'n', midi: 60, beat: 24, beats: 1, hand: 'right', finger: 1 };
const result: GameResult = {
  mode: 'tempo', total: 30, clean: 28, percent: 93, stars: 2, held: null, rhythm: { early: 1, onTime: 25, late: 2 },
  hardBars: [{ bar: 4, missed: [], mistakes: [{ needed: 62, played: 64, kind: 'neighbour' }] }, { bar: 7, missed: [missed], mistakes: [] }],
};
const perfect: GameResult = { mode: 'wait', total: 30, clean: 30, percent: 100, stars: 3, held: null, rhythm: null, hardBars: [] };

function Demo() {
  const song = usePlaySettings(query.get('song') ?? 'ode');
  const [loop, setLoop] = useState<Loop>(null);
  const [log, setLog] = useState('');
  const [open, setOpen] = useState(true);
  const say = (text: string) => () => {
    setLog(text);
    setOpen(false);
  };
  const screen = query.get('screen');
  return (
    <>
      {screen === 'pause'
        ? open && <PausePanel song={song} loop={loop} barCount={16} bpm={100} currentBar={3} onLoop={setLoop} onContinue={say('продолжить')} onRestart={say('заново')} onListenSong={say('песня')} onListenPart={say('партия')} onSongs={say('песни')} />
        : <ResultScreen title="Ода к радости" bpm={100} result={screen === 'perfect' ? perfect : result} settings={{ ...song.settings, mode: screen === 'perfect' ? 'wait' : 'tempo' }} loop={null}
            onRepeat={(l, speed) => setLog(`повтор ${l.from}-${l.to} на ${speed}`)} onAgain={say('ещё раз')} onSongs={say('песни')} />}
      <output>{log}</output>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Demo /></StrictMode>);

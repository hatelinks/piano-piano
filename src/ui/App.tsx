import { useState } from 'react';
import { odeToJoy } from '../core/score/odeToJoy';
import type { MidiProblem } from '../platform/midi';
import { CheckApp } from './check/CheckApp';
import { useInput, type Input } from './check/useInput';
import { SongGame } from './play/SongGame';

type Screen = 'home' | 'play' | 'check';

export function App() {
  const input = useInput();
  const [screen, setScreen] = useState<Screen>('home');
  return (
    <>
      {input.lost && <div className="banner" role="alert">Клавиатура отключилась. Проверь кабель или Bluetooth. Когда она вернётся, продолжай играть.</div>}
      {screen === 'home' && <Home input={input} onPlay={() => setScreen('play')} onCheck={() => setScreen('check')} />}
      {screen === 'play' && <SongGame song={odeToJoy} input={input} onSongs={() => setScreen('home')} />}
      {screen === 'check' && <CheckApp input={input} onHome={() => setScreen('home')} />}
    </>
  );
}

const HELP: Record<MidiProblem, string> = {
  unsupported: 'Этот браузер не умеет MIDI. Открой страницу в Chrome на Mac.',
  denied: 'Доступ к MIDI запрещён. Нажми на значок слева от адреса страницы и разреши «MIDI-устройства».',
  failed: 'MIDI не включился. Подключи клавиатуру заново и перезапусти Chrome.',
};

/** Временная главная: каркас с тремя разделами появится на этапе 3. */
function Home({ input, onPlay, onCheck }: { input: Input; onPlay(): void; onCheck(): void }) {
  const devices = input.midi?.devices ?? [];
  const play = async (): Promise<void> => {
    if (!input.midi && !(await input.connect())) return;
    onPlay();
  };
  return (
    <main className="list center">
      <h1>Piano Piano</h1>
      <section className="song-card">
        <div>
          <h2>{odeToJoy.title}</h2>
          <p className="muted">{odeToJoy.author}, {odeToJoy.bars} тактов, простая</p>
        </div>
        <button className="primary" onClick={() => void play()}>Играть</button>
      </section>
      {devices.length > 0 && <p className="ok">✓ {input.midi?.active ?? devices.join(', ')}</p>}
      {input.midi && !devices.length && <p>Клавиатура не найдена. Включи её и подключи кабелем или по Bluetooth. Без неё можно играть мышкой или пальцами на экране.</p>}
      {input.problem && <div className="alert" role="alert"><p>{HELP[input.problem]}</p><button onClick={onPlay}>Играть на экране</button></div>}
      {!input.midi && !input.problem && <p className="muted">Chrome спросит разрешение на MIDI. Данные остаются на этом компьютере.</p>}
      <button className="ghost" onClick={onCheck}>Проверить клавиатуру</button>
      <p className="muted">Не слышно нот? Проверь, что звук Mac не выводится на саму клавиатуру.</p>
      <p className="muted"><small>Рояль: <a href="https://sfzinstruments.github.io/pianos/salamander/">Salamander Grand Piano</a>, Alexander Holm, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a></small></p>
    </main>
  );
}

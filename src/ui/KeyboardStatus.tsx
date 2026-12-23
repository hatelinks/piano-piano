import type { MidiProblem } from '../platform/midi';
import type { Input } from './check/useInput';

const HELP: Record<MidiProblem, string> = {
  unsupported: 'Этот браузер не умеет MIDI. Открой страницу в Chrome на Mac.',
  denied: 'Доступ к MIDI запрещён. Нажми на значок слева от адреса страницы и разреши «MIDI-устройства».',
  failed: 'MIDI не включился. Подключи клавиатуру заново и перезапусти Chrome.',
};

/** Поверх любого экрана: клавиатура пропала или браузер не даёт звучать. */
export function KeyboardBanner({ input }: { input: Input }) {
  if (input.lost) return <div className="banner" role="alert">Клавиатура отключилась. Проверь кабель или Bluetooth. Когда она вернётся, продолжай играть.</div>;
  if (input.blocked) return <div className="banner over" role="status">Нажми в любом месте страницы, чтобы включить звук</div>;
  return null;
}

/** Подключение инструмента в меню. Без инструмента всё работает с экрана. */
export function KeyboardStatus({ input }: { input: Input }) {
  const { midi, problem } = input;
  const connect = <div><button onClick={() => void input.connect()}>Подключить клавиатуру</button></div>;
  if (problem) return <div className="alert" role="alert"><p>{HELP[problem]} Без инструмента можно играть на экране.</p>{problem !== 'unsupported' && connect}</div>;
  if (!midi) return <>{connect}<p className="muted">Chrome спросит разрешение на MIDI. Данные остаются на этом компьютере.</p></>;
  if (!midi.devices.length) return <p>Клавиатура не найдена. Включи её и подключи кабелем или по Bluetooth. Без неё можно играть мышкой или пальцами на экране.</p>;
  return (
    <div>
      <p className="ok">✓ {midi.active ?? midi.devices.join(', ')}</p>
      <p className="muted">Нажми любую клавишу, она звучит. Не слышно? Проверь, что звук Mac не выводится на саму клавиатуру.</p>
    </div>
  );
}

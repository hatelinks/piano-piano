import type { MidiProblem } from '../../platform/midi';
import type { Input } from '../check/useInput';

const HELP: Record<MidiProblem, string> = {
  unsupported: 'Этот браузер не умеет MIDI. Открой страницу в Chrome на Mac.',
  denied: 'Доступ к MIDI запрещён. Нажми на значок слева от адреса страницы и разреши «MIDI-устройства».',
  failed: 'MIDI не включился. Подключи клавиатуру заново и перезапусти Chrome.',
};

/** Видна ли клавиатура и что делать, если нет. */
export function MidiStatus({ input }: { input: Input }) {
  const devices = input.midi?.devices ?? [];
  if (input.problem) return <p className="alert" role="alert">{HELP[input.problem]}</p>;
  if (!input.midi) return <p className="muted">Chrome спросит разрешение на MIDI. Данные остаются на этом компьютере.</p>;
  if (!devices.length) return <p>Клавиатура не найдена. Включи её и подключи кабелем или по Bluetooth. Без неё можно играть мышкой или пальцами на экране.</p>;
  return <p className="ok">✓ {input.midi.active ?? devices.join(', ')}</p>;
}

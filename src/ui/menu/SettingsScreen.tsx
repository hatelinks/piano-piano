import type { Input } from '../check/useInput';
import { MidiStatus } from './MidiStatus';

export function SettingsScreen({ input, onCheck }: { input: Input; onCheck(): void }) {
  return (
    <>
      <h1>Настройки</h1>
      <section className="panel">
        <h2>Клавиатура</h2>
        <MidiStatus input={input} />
        <p className="muted">Не слышно нот? Проверь, что звук Mac не выводится на саму клавиатуру.</p>
        <div><button onClick={onCheck}>Проверить клавиатуру</button></div>
      </section>
      <section className="panel">
        <h2>О приложении</h2>
        <p>Рояль: <a href="https://sfzinstruments.github.io/pianos/salamander/">Salamander Grand Piano</a>, Alexander Holm, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a></p>
      </section>
    </>
  );
}

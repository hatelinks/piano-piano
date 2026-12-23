import type { Input } from '../check/useInput';
import { DataPanel } from '../progress/DataPanel';
import { KeyboardStatus } from '../KeyboardStatus';

export function SettingsScreen({ input, onCheck }: { input: Input; onCheck(): void }) {
  return (
    <>
      <h1>Настройки</h1>
      <section className="panel">
        <h2>Клавиатура</h2>
        <KeyboardStatus input={input} />
        <div><button onClick={onCheck}>Проверить клавиатуру</button></div>
      </section>
      <DataPanel />
      <section className="panel">
        <h2>О приложении</h2>
        <p>Рояль: <a href="https://sfzinstruments.github.io/pianos/salamander/">Salamander Grand Piano</a>, Alexander Holm, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a></p>
      </section>
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { bundle } from '../../core/recording/bundle';
import { KEYBOARDS, buildScript, partSeconds, type Part, type Setup, type Split } from '../../core/recording/script';
import { clearRecordings, loadPart, recordedIds } from '../../storage/recordings';
import { TakeScreen } from './TakeScreen';

const KEY = 'piano-piano-recorder-setup';

function readSetup(): Setup | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Setup | null;
    return s && typeof s.low === 'number' && typeof s.high === 'number' ? s : null;
  } catch {
    return null;
  }
}

export function RecorderApp() {
  const [setup, setSetup] = useState<Setup | null>(readSetup);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<{ part: number; take: number } | null>(null);
  const parts = useMemo(() => (setup ? buildScript(setup) : []), [setup]);
  const refresh = (): void => void recordedIds().then(setDone);
  useEffect(refresh, []);

  if (!setup) {
    return <SetupScreen onReady={(s) => {
      localStorage.setItem(KEY, JSON.stringify(s));
      void navigator.storage?.persist?.();
      setSetup(s);
    }} />;
  }
  if (open) {
    const part = parts[open.part]!;
    const take = part.takes[open.take]!;
    return (
      <TakeScreen
        key={take.id} take={take} partId={part.id} setup={setup}
        position={`${part.title} · шаг ${open.take + 1} из ${part.takes.length}`}
        onSaved={refresh} onBack={() => setOpen(null)}
        onNext={() => setOpen(open.take + 1 < part.takes.length ? { ...open, take: open.take + 1 } : null)}
      />
    );
  }
  return (
    <main className="list">
      <h1>Запись для проверки</h1>
      <p className="lead">Записывай по одной части, можно в разные дни. Звук остаётся на этом устройстве, пока ты сам не выгрузишь файл.</p>
      <ul className="tips">
        <li>Поставь устройство на пюпитр, как при занятиях.</li>
        <li>Выбери тембр фортепиано и не меняй его. Выключи автоаккомпанемент, эхо и метроном.</li>
        <li>Звук должен идти из динамиков синтезатора. Отключи Bluetooth-гарнитуру.</li>
      </ul>
      <ol className="parts">
        {parts.map((part, i) => (
          <PartCard key={part.id} part={part} setup={setup} done={done}
            onOpen={() => {
              const first = part.takes.findIndex((t) => !done.has(t.id));
              setOpen({ part: i, take: Math.max(0, first) });
            }}
            onTake={(take) => setOpen({ part: i, take })} />
        ))}
      </ol>
      <Footer count={done.size} onClear={() => void clearRecordings().then(refresh)} onSetup={() => setSetup(null)} />
    </main>
  );
}

function PartCard({ part, setup, done, onOpen, onTake }: { part: Part; setup: Setup; done: Set<string>; onOpen(): void; onTake(i: number): void }) {
  const ready = part.takes.filter((t) => done.has(t.id)).length;
  const complete = ready === part.takes.length;
  return (
    <li className={complete ? 'part complete' : 'part'}>
      <div className="head">
        <div>
          <h2>{part.title}</h2>
          <p>{part.about}</p>
          <small>Около {Math.max(1, Math.round(partSeconds(part) / 60))} мин звука · готово {ready} из {part.takes.length}</small>
        </div>
        <button className={complete ? '' : 'primary'} onClick={onOpen}>{complete ? 'Открыть' : ready ? 'Продолжить' : 'Начать'}</button>
      </div>
      <div className="chips">
        {part.takes.map((t, i) => <button key={t.id} className="chip" onClick={() => onTake(i)}>{done.has(t.id) ? '✓ ' : ''}{t.title}</button>)}
      </div>
      {ready > 0 && (
        <div className="export">
          <Export part={part} setup={setup} split="tune" label="Выгрузить для настройки" />
          <Export part={part} setup={setup} split="holdout" label="Выгрузить отложенные" />
        </div>
      )}
    </li>
  );
}

function Export({ part, setup, split, label }: { part: Part; setup: Setup; split: Split; label: string }) {
  const [note, setNote] = useState('');
  const run = async (): Promise<void> => {
    setNote('Собираю…');
    try {
      const zip = bundle(await loadPart(part.id), split, setup);
      if (!zip) return setNote('Нет записей этого вида');
      const file = new File([zip], `piano-${part.id}-${split}.zip`, { type: 'application/zip' });
      setNote(`${(zip.length / 1e6).toFixed(1)} МБ`);
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === 'AbortError') return;
        }
      }
      const url = URL.createObjectURL(file);
      const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setNote('Не получилось. Перезагрузи страницу и попробуй ещё раз, записи сохранены.');
    }
  };
  return <span><button onClick={() => void run()}>{label}</button> <small>{note}</small></span>;
}

function Footer({ count, onClear, onSetup }: { count: number; onClear(): void; onSetup(): void }) {
  const [sure, setSure] = useState(false);
  return (
    <footer>
      <button className="ghost" onClick={onSetup}>Изменить клавиатуру</button>
      {count > 0 && (sure
        ? <span>Удалить все записи с устройства? <button className="danger" onClick={() => { setSure(false); onClear(); }}>Удалить</button> <button className="ghost" onClick={() => setSure(false)}>Нет</button></span>
        : <button className="ghost" onClick={() => setSure(true)}>Удалить записи</button>)}
    </footer>
  );
}

function SetupScreen({ onReady }: { onReady(s: Setup): void }) {
  const [keys, setKeys] = useState(61);
  const [pedal, setPedal] = useState<boolean>(false);
  return (
    <main className="list setup">
      <h1>Piano Piano: запись</h1>
      <p className="lead">Два вопроса про инструмент, и можно начинать.</p>
      <fieldset>
        <legend>Сколько клавиш, вместе с чёрными?</legend>
        {KEYBOARDS.map((k) => <label key={k.keys}><input type="radio" name="keys" checked={keys === k.keys} onChange={() => setKeys(k.keys)} />{k.keys}{k.keys === 61 ? ' ⭐ чаще всего у синтезаторов' : ''}</label>)}
      </fieldset>
      <fieldset>
        <legend>Есть педаль, которая продлевает звук?</legend>
        <label><input type="radio" name="pedal" checked={!pedal} onChange={() => setPedal(false)} />Нет</label>
        <label><input type="radio" name="pedal" checked={pedal} onChange={() => setPedal(true)} />Да</label>
      </fieldset>
      <button className="primary" onClick={() => {
        const k = KEYBOARDS.find((x) => x.keys === keys)!;
        onReady({ low: k.low, high: k.high, pedal });
      }}>Дальше</button>
    </main>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { countDoubles, latencyOf, reportText, type TaskResult } from '../../core/check/report';
import { buildTasks } from '../../core/check/tasks';
import { nameBoth, nameShort } from '../../core/pitch';
import type { MidiProblem } from '../../platform/midi';
import { Keyboard, type KeyMark } from '../Keyboard';
import { TaskScreen } from './TaskScreen';
import type { Input } from './useInput';

const HELP: Record<MidiProblem, { title: string; todo: string }> = {
  unsupported: { title: 'Этот браузер не умеет MIDI', todo: 'Открой страницу в Chrome на Mac. Safari MIDI не поддерживает.' },
  denied: { title: 'Доступ к MIDI запрещён', todo: 'Нажми на значок слева от адреса страницы, разреши «MIDI-устройства» и нажми «Подключить» ещё раз.' },
  failed: { title: 'MIDI не включился', todo: 'Отсоедини и снова подключи кабель, перезапусти Chrome и попробуй ещё раз.' },
};

type Screen = { at: 'start' } | { at: 'range'; low: number | null } | { at: 'home' } | { at: 'task'; index: number } | { at: 'report' };

export function CheckApp({ input, onHome }: { input: Input; onHome(): void }) {
  const [screen, setScreen] = useState<Screen>({ at: 'start' });
  const [range, setRange] = useState({ low: 48, high: 84 });
  const [results, setResults] = useState<TaskResult[]>([]);
  const tasks = useMemo(() => buildTasks(range.low, range.high), [range]);
  const { listen, setSound } = input;

  // Выключатель звука только для проверки: в остальных окнах клавиши звучат всегда.
  useEffect(() => () => setSound(true), [setSound]);

  useEffect(() => {
    if (screen.at !== 'range') return;
    listen((e) => {
      if (e.off !== null) return;
      if (screen.low === null) setScreen({ at: 'range', low: e.midi });
      else if (e.midi - screen.low >= 24) {
        setRange({ low: screen.low, high: e.midi });
        setResults([]);
        setScreen({ at: 'home' });
      }
    });
    return () => listen(null);
  }, [screen, listen]);

  const save = (r: TaskResult): void => setResults((old) => [...old.filter((x) => x.task !== r.task), r]);

  return (
    <>
      {screen.at === 'start' && <Start input={input} onHome={onHome} onReady={() => setScreen({ at: 'range', low: null })} onScreen={() => {
        setRange({ low: 48, high: 84 });
        setScreen({ at: 'home' });
      }} />}
      {screen.at === 'range' && (
        <main className="list center">
          <h1>{screen.low === null ? 'Нажми самую левую клавишу' : 'Теперь самую правую'}</h1>
          <p className="lead">{screen.low === null ? 'Так я узнаю диапазон твоей клавиатуры.' : `Слева ${nameShort(screen.low)}. Нажми крайнюю клавишу справа.`}</p>
          <Status input={input} />
          <div className="actions">
            {screen.low !== null && <button onClick={() => setScreen({ at: 'range', low: null })}>Начать заново</button>}
            <button className="ghost" onClick={() => setScreen({ at: 'start' })}>Назад</button>
          </div>
        </main>
      )}
      {screen.at === 'home' && <Home input={input} onHome={onHome} range={range} tasks={tasks} results={results} onTask={(index) => setScreen({ at: 'task', index })} onReport={() => setScreen({ at: 'report' })} onRange={() => setScreen({ at: 'range', low: null })} />}
      {screen.at === 'task' && (
        <TaskScreen key={tasks[screen.index]!.id} task={tasks[screen.index]!} range={range} input={input} onBack={() => setScreen({ at: 'home' })}
          onDone={(r) => {
            save(r);
            setScreen(screen.index + 1 < tasks.length ? { at: 'task', index: screen.index + 1 } : { at: 'report' });
          }} />
      )}
      {screen.at === 'report' && <ReportScreen input={input} range={range} results={results} onBack={() => setScreen({ at: 'home' })} />}
    </>
  );
}

function Status({ input }: { input: Input }) {
  const { midi } = input;
  if (!midi) return null;
  if (!midi.devices.length) return <p className="alert">Клавиатура не найдена. Подключи её кабелем USB-C и включи. По Bluetooth: «Настройка Audio-MIDI» → «Окно» → «Показать студию MIDI» → значок Bluetooth → «Подключить».</p>;
  return <p className="ok">✓ {midi.active ? `Играет: ${midi.active}` : `Найдено: ${midi.devices.join(', ')}`}</p>;
}

function Start({ input, onHome, onReady, onScreen }: { input: Input; onHome(): void; onReady(): void; onScreen(): void }) {
  return (
    <main className="list">
      <h1>Piano Piano: проверка клавиатуры</h1>
      <p className="lead">Проверим, что приложение видит каждую клавишу и быстро отвечает. Займёт около пяти минут.</p>
      <ul className="tips">
        <li>Подключи клавиатуру к Mac кабелем USB-C и включи её.</li>
        <li>Выключи на ней арпеджиатор, режимы аккордов и гамм: они добавляют лишние ноты.</li>
        <li>Ноты сыграет сама страница. В «Системные настройки» → «Звук» → «Выход» выбери динамики Mac или свои наушники, а не SMK-37 Pro: клавиатура подключается по Bluetooth ещё и как наушники, и звук уйдёт в неё.</li>
      </ul>
      {input.problem && <div className="alert" role="alert"><strong>{HELP[input.problem].title}</strong><p>{HELP[input.problem].todo}</p></div>}
      <div className="actions">
        <button className="primary" onClick={() => void input.connect().then((ok) => ok && onReady())}>Подключить</button>
        <button className="ghost" onClick={onScreen}>Попробовать без клавиатуры</button>
        <button className="ghost" onClick={onHome}>В меню</button>
      </div>
      <p className="muted">Chrome спросит разрешение на MIDI. Данные остаются на этом компьютере.</p>
    </main>
  );
}

function Home({ input, onHome, range, tasks, results, onTask, onReport, onRange }: {
  input: Input; onHome(): void; range: { low: number; high: number }; tasks: ReturnType<typeof buildTasks>; results: TaskResult[];
  onTask(i: number): void; onReport(): void; onRange(): void;
}) {
  const last = input.presses.at(-1);
  const lat = latencyOf(input.latencies);
  const next = tasks.findIndex((t) => !results.some((r) => r.task === t.id));
  return (
    <main className="list wide">
      <h1>Поиграй и посмотри</h1>
      <Status input={input} />
      <Keyboard from={range.low} to={range.high} marks={new Map<number, KeyMark>([...input.held].map((m) => [m, 'now']))} onPress={input.press} onRelease={input.release} />
      <dl className="facts">
        <div><dt>Последняя нота</dt><dd>{last ? nameBoth(last.midi) : 'нет'}</dd></div>
        <div><dt>Сила</dt><dd>{last ? Math.round(last.velocity * 127) : 0} из 127</dd></div>
        <div><dt>До экрана</dt><dd>{lat ? `${lat.median.toFixed(0)} мс` : 'нет данных'}</dd></div>
        <div><dt>Клавиш</dt><dd>{range.high - range.low + 1}</dd></div>
      </dl>
      <label className="switch"><input type="checkbox" checked={input.sound} onChange={(e) => input.setSound(e.target.checked)} />Звук со страницы</label>
      <p className="muted">Не слышно нот? Проверь, что звук Mac не выводится на саму клавиатуру.</p>
      <div className="chips">
        {tasks.map((t, i) => {
          const r = results.find((x) => x.task === t.id);
          return <button key={t.id} className="chip" onClick={() => onTask(i)}>{r ? (r.skipped ? '– ' : '✓ ') : ''}{t.title}</button>;
        })}
      </div>
      <div className="actions">
        {next >= 0 && <button className="primary" onClick={() => onTask(next)}>{results.length ? 'Продолжить задания' : 'Начать задания'}</button>}
        {results.length > 0 && <button onClick={onReport}>Отчёт</button>}
        {input.midi && <button className="ghost" onClick={onRange}>Указать диапазон заново</button>}
        <button className="ghost" onClick={onHome}>В меню</button>
      </div>
    </main>
  );
}

function ReportScreen({ input, range, results, onBack }: { input: Input; range: { low: number; high: number }; results: TaskResult[]; onBack(): void }) {
  const [copied, setCopied] = useState('');
  const text = reportText({
    device: input.midi?.active ?? input.midi?.devices[0] ?? 'экранная клавиатура', browser: navigator.userAgent, ...range,
    reliableClock: input.midi?.reliableClock ?? true,
    latency: latencyOf(input.latencies), doubles: countDoubles(input.presses), tasks: results,
  });
  return (
    <main className="list">
      <h1>Отчёт</h1>
      <p className="lead">Скопируй его и пришли в чат.</p>
      <pre className="report">{text}</pre>
      <div className="actions">
        <button className="primary" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied('Скопировано'), () => setCopied('Не вышло, выдели текст вручную'))}>Скопировать отчёт</button>
        <button onClick={onBack}>К заданиям</button>
        <span role="status">{copied}</span>
      </div>
    </main>
  );
}

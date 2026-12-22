import { useEffect, useMemo, useRef, useState } from 'react';
import { encodeWav16, toPcm16 } from '../../core/input/wav';
import { nameBoth, octaveName } from '../../core/pitch';
import { keyWindow, type Setup, type Take } from '../../core/recording/script';
import { MIC_HELP, MicError, openMicrophone, type MicReport, type MicSession } from '../../platform/microphone';
import { keepAwake } from '../../platform/wakeLock';
import { loadRecording, saveRecording } from '../../storage/recordings';
import { KeyMap, Keyboard, type KeyMark } from '../Keyboard';

interface Props {
  take: Take;
  partId: string;
  setup: Setup;
  position: string;
  onSaved(): void;
  onNext(): void;
  onBack(): void;
}

type State =
  | { at: 'idle' }
  | { at: 'opening' }
  | { at: 'recording' }
  | { at: 'review'; seconds: number; peak: number; mic: MicReport }
  | { at: 'error'; title: string; todo: string };

/** Сколько секунд клавиша горит как «играй сейчас». */
const glow = (step: number): number => Math.min(1.4, step * 0.6);

export function TakeScreen({ take, partId, setup, position, onSaved, onNext, onBack }: Props) {
  const [state, setState] = useState<State>({ at: 'idle' });
  const [time, setTime] = useState(0);
  const [level, setLevel] = useState(0);
  const [playing, setPlaying] = useState(false);
  const session = useRef<MicSession | null>(null);
  const release = useRef<(() => void) | null>(null);
  const player = useRef<{ audio: HTMLAudioElement; url: string } | null>(null);
  const alive = useRef(true);

  const stopPlayer = (): void => {
    player.current?.audio.pause();
    if (player.current) URL.revokeObjectURL(player.current.url);
    player.current = null;
    setPlaying(false);
  };
  const closeMic = async (): Promise<void> => {
    const s = session.current;
    session.current = null;
    release.current?.();
    release.current = null;
    await s?.close();
  };

  useEffect(() => {
    alive.current = true;
    void loadRecording(take.id).then((r) => {
      if (r && alive.current) setState({ at: 'review', seconds: r.pcm.byteLength / 2 / r.sampleRate, peak: r.peak, mic: r.mic });
    });
    return () => {
      alive.current = false;
      stopPlayer();
      void closeMic();
    };
  }, [take.id]);

  const record = async (): Promise<void> => {
    stopPlayer();
    setTime(0);
    setLevel(0);
    setState({ at: 'opening' });
    let mic: MicSession;
    try {
      mic = await openMicrophone();
    } catch (e) {
      const help = MIC_HELP[e instanceof MicError ? e.problem : 'unknown'];
      if (alive.current) setState({ at: 'error', ...help });
      return;
    }
    if (!alive.current) return void mic.close();
    session.current = mic;
    void keepAwake().then((r) => (session.current === mic ? (release.current = r) : r()));
    const need = Math.round(take.duration * mic.report.sampleRate);
    const pcm = new Int16Array(need);
    let got = 0;
    let peak = 0;
    let done = false;
    mic.onInterrupted = () => {
      if (done) return;
      done = true;
      void closeMic();
      setState({ at: 'error', title: 'Запись прервалась', todo: 'Микрофон отключился: звонок, блокировка экрана или другая вкладка. Закрой их и запиши этот шаг ещё раз.' });
    };
    // Подсказки идут по числу записанных отсчётов, поэтому время в записи и на экране одно.
    mic.onBlock = (block) => {
      if (done) return;
      const part = block.subarray(0, need - got);
      pcm.set(toPcm16(part), got);
      got += part.length;
      let p = 0;
      for (const v of part) p = Math.max(p, Math.abs(v));
      peak = Math.max(peak, p);
      setLevel((old) => Math.max(p, old * 0.85));
      setTime(got / mic.report.sampleRate);
      if (got >= need) {
        done = true;
        void closeMic();
        saveRecording({ takeId: take.id, partId, createdAt: new Date().toISOString(), sampleRate: mic.report.sampleRate, pcm: pcm.buffer, peak, take, mic: mic.report, device: navigator.userAgent }).then(
          () => {
            onSaved();
            if (alive.current) setState({ at: 'review', seconds: need / mic.report.sampleRate, peak, mic: mic.report });
          },
          () => alive.current && setState({ at: 'error', title: 'Запись не сохранилась', todo: 'Похоже, на устройстве мало места. Выгрузи готовые части, удали записи и попробуй ещё раз.' }),
        );
      }
    };
    setState({ at: 'recording' });
  };

  const cancel = async (): Promise<void> => {
    await closeMic();
    setState({ at: 'idle' });
  };

  const listen = async (): Promise<void> => {
    if (player.current) return stopPlayer();
    const r = await loadRecording(take.id);
    if (!r) return;
    // Для прослушивания поднимаем громкость, сам файл не меняем.
    const source = new Int16Array(r.pcm);
    const gain = r.peak > 0.001 ? Math.min(30, 0.9 / r.peak) : 1;
    const loud = source.map((v) => Math.max(-32767, Math.min(32767, v * gain)));
    const url = URL.createObjectURL(new Blob([encodeWav16(loud, r.sampleRate)], { type: 'audio/wav' }));
    const audio = new Audio(url);
    player.current = { audio, url };
    audio.onended = stopPlayer;
    setPlaying(true);
    await audio.play().catch(stopPlayer);
  };

  const { prompts } = take;
  const step = prompts.length > 1 ? prompts[1]!.at - prompts[0]!.at : 2;
  const index = state.at === 'recording' ? prompts.findLastIndex((p) => p.at <= time) : -1;
  const isNow = index >= 0 && time - prompts[index]!.at < glow(step);
  const shown = isNow ? index : Math.min(index + 1, prompts.length - 1);
  const finished = index === prompts.length - 1 && !isNow;
  const prompt = finished ? undefined : prompts[shown];
  const windowOf = useMemo(() => (prompt ? keyWindow(prompt.play, setup.low, setup.high) : null), [prompt, setup]);
  const marks = new Map<number, KeyMark>(prompt?.play.map((m) => [m, isNow ? 'now' : 'next']));
  const names = (list: number[]): string => list.map(nameBoth).join(' + ');

  return (
    <main className="take">
      <header>
        <button className="round" onClick={onBack} aria-label="Назад к списку">←</button>
        <div>
          <h1>{take.title}</h1>
          <small>{position}</small>
        </div>
        {state.at === 'recording' && <button className="ghost" onClick={() => void cancel()}>Остановить</button>}
      </header>

      {state.at === 'recording' ? (
        <section className="stage" aria-live="off">
          <div className="progress"><div style={{ width: `${(100 * time) / take.duration}%` }} /></div>
          {prompt ? (
            <>
              <p className={`cue ${isNow ? 'now' : ''}`}>
                <span>{isNow ? 'Играй' : index < 0 ? `Приготовься: ${Math.max(1, Math.ceil(prompt.at - time))}` : 'Дальше'}</span>
                <strong>{names(prompt.play)}</strong>
                <em>{prompt.play.length === 1 ? octaveName(prompt.play[0]!) : ''} · {shown + 1} из {prompts.length}</em>
              </p>
              {prompt.written && <p className="written">В нотах написано {names(prompt.written)}, но сейчас нажми подсвеченную.</p>}
              <Keyboard from={windowOf!.from} to={windowOf!.to} marks={marks} left={new Set(prompt.left)} />
              <KeyMap low={setup.low} high={setup.high} {...windowOf!} />
            </>
          ) : (
            <p className="cue"><span>{prompts.length ? 'Готово, подожди секунду' : take.how}</span><strong>{Math.max(0, Math.ceil(take.duration - time))}</strong></p>
          )}
          <Meter level={level} />
        </section>
      ) : (
        <section className="stage">
          <p className="how">{take.how}</p>
          {prompts.length > 0 && <p className="muted">{prompts.length} {plural(prompts.length, 'нажатие', 'нажатия', 'нажатий')}, {Math.round(take.duration)} секунд. Экран сам покажет, когда играть.</p>}
          {state.at === 'error' && <div className="alert" role="alert"><strong>{state.title}</strong><p>{state.todo}</p></div>}
          {state.at === 'review' && <Review state={state} silent={take.kind === 'silence'} />}
          <div className="actions">
            {state.at === 'review' ? (
              <>
                <button className="primary" onClick={onNext}>Дальше</button>
                <button onClick={() => void listen()}>{playing ? 'Стоп' : 'Прослушать'}</button>
                <button onClick={() => void record()}>Переписать</button>
              </>
            ) : (
              <button className="primary record" disabled={state.at === 'opening'} onClick={() => void record()}>
                {state.at === 'opening' ? 'Включаю микрофон…' : 'Записать'}
              </button>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

function Meter({ level }: { level: number }) {
  const db = 20 * Math.log10(level + 1e-5);
  return <div className="meter" aria-hidden><div className={level > 0.98 ? 'hot' : ''} style={{ width: `${Math.max(0, Math.min(100, ((db + 60) / 60) * 100))}%` }} /></div>;
}

function Review({ state, silent }: { state: Extract<State, { at: 'review' }>; silent: boolean }) {
  const on = Object.entries({ эхоподавление: state.mic.processing.echoCancellation, шумоподавление: state.mic.processing.noiseSuppression, автоусиление: state.mic.processing.autoGainControl })
    .filter(([, v]) => v === true).map(([k]) => k);
  return (
    <div className="review">
      <p className="ok">✓ Записано, {Math.round(state.seconds)} с</p>
      {state.peak >= 0.99 && <p className="warn">Слишком громко, звук искажён. Убавь синтезатор или отодвинь телефон и перепиши.</p>}
      {!silent && state.peak < 0.01 && <p className="warn">Очень тихо. Прибавь синтезатор или придвинь телефон и перепиши.</p>}
      {state.mic.bluetooth && <p className="warn">Похоже, пишет микрофон Bluetooth-гарнитуры. Отключи её и перепиши.</p>}
      {on.length > 0 && <p className="warn">Устройство не отключило: {on.join(', ')}. Записывай дальше, я учту это.</p>}
      <p className="muted">Микрофон: {state.mic.label || 'без названия'}, {state.mic.sampleRate} Гц</p>
    </div>
  );
}

export function plural(n: number, one: string, few: string, many: string): string {
  const d = n % 10;
  const h = n % 100;
  return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}

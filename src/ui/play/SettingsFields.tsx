import { useId, useState } from 'react';
import type { Loop, PlaySettings, Volumes } from '../../core/game/types';
import { bpmText, MODE_TEXT, rangeText } from '../../core/resultText';
import { bpmOf, MAX_SPEED, MIN_SPEED, speedOf, type OwnSettings } from '../../core/settings';
import './play-panels.css';

interface Props {
  settings: PlaySettings;
  volumes: Volumes;
  loop: Loop;
  barCount: number;
  /** Темп песни, ударов в минуту. */
  bpm: number;
  /** С этого такта предлагаем фрагмент. */
  currentBar: number;
  oneHand: boolean;
  /** «Всю песню» */
  whole: string;
  onChange(c: OwnSettings): void;
  onVolumes(c: Partial<Volumes>): void;
  onLoop(loop: Loop): void;
}

export function SettingsFields({ settings: s, volumes, loop, barCount, bpm, currentBar, oneHand, whole, onChange, onVolumes, onLoop }: Props) {
  const volume = (title: string, key: keyof Volumes) => (
    <Slider title={title} value={Math.round(volumes[key] * 100)} onSet={(n) => onVolumes({ [key]: n / 100 })} />
  );
  return (
    <div className="play-fields">
      <Choice title="Режим" value={s.mode} onPick={(mode) => onChange({ mode })} options={[['wait', MODE_TEXT.wait], ['tempo', MODE_TEXT.tempo]]} />
      <Choice title="Вид" value={s.view} onPick={(view) => onChange({ view })} options={[['staff', 'Нотный стан'], ['falling', 'Падающие ноты']]} />
      {!oneHand && <Choice title="Рука" value={s.hands} onPick={(hands) => onChange({ hands })} options={[['right', 'Правая'], ['left', 'Левая'], ['both', 'Обе']]} />}
      <Bars whole={whole} value={loop} count={barCount} current={currentBar} onChange={onLoop} />
      <Choice title="Строгость" value={s.strictness} onPick={(strictness) => onChange({ strictness })} options={[['soft', 'Мягко'], ['normal', 'Обычно'], ['strict', 'Строго']]} />
      <Choice title="Названия нот" value={s.names ? 'on' : 'off'} onPick={(v) => onChange({ names: v === 'on' })} options={[['on', 'Показывать'], ['off', 'Скрыть']]} />
      <Tempo songBpm={bpm} speed={s.speed} onSet={(speed) => onChange({ speed })} />
      {volume('Метроном', 'metronome')}
      {volume('Громкость песни', 'song')}
      {volume('Громкость моих клавиш', 'keys')}
    </div>
  );
}

function Choice<T extends string>({ title, value, options, onPick }: { title: string; value: T; options: [T, string][]; onPick(v: T): void }) {
  const id = useId();
  return (
    <div>
      <div className="play-label" id={id}>{title}</div>
      <div className="play-choice" role="group" aria-labelledby={id}>
        {options.map(([key, text]) => <button key={key} type="button" aria-pressed={key === value} onClick={() => onPick(key)}>{text}</button>)}
      </div>
    </div>
  );
}

function Bars({ whole, value, count, current, onChange }: { whole: string; value: Loop; count: number; current: number; onChange(loop: Loop): void }) {
  const id = useId();
  const [picking, setPicking] = useState(false);
  const pick = (): void => {
    setPicking(!picking);
    if (!value) onChange({ from: current, to: Math.min(count, current + 1) });
  };
  const select = (label: string, at: number, set: (n: number) => void) => (
    <label>{label}
      <select value={at} onChange={(e) => set(Number(e.target.value))}>
        {Array.from({ length: count }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
      </select>
    </label>
  );
  return (
    <div>
      <div className="play-label" id={id}>Что играть</div>
      <div className="play-choice" role="group" aria-labelledby={id}>
        <button type="button" aria-pressed={!value} onClick={() => {
          setPicking(false);
          onChange(null);
        }}>{whole}</button>
        {value && <button type="button" aria-pressed onClick={() => setPicking(true)}>{rangeText(value)}</button>}
        <button type="button" aria-expanded={picking} onClick={pick}>Выбрать…</button>
      </div>
      {picking && value && (
        <div className="play-range">
          {select('С такта', value.from, (from) => onChange({ from, to: Math.max(from, value.to) }))}
          {select('по такт', value.to, (to) => onChange({ from: Math.min(value.from, to), to }))}
        </div>
      )}
    </div>
  );
}

function Tempo({ songBpm, speed, onSet }: { songBpm: number; speed: number; onSet(speed: number): void }) {
  const [min, max, value] = [MIN_SPEED, MAX_SPEED, speed].map((s) => bpmOf(s, songBpm)) as [number, number, number];
  const set = (bpm: number): void => onSet(speedOf(bpm, songBpm));
  return (
    <div className="play-slider">
      <span><span>Темп</span><span>{bpmText(value)}</span></span>
      <div className="play-tempo">
        <button type="button" aria-label="Медленнее" disabled={value <= min} onClick={() => set(value - 1)}>−</button>
        <input type="range" aria-label="Темп" aria-valuetext={bpmText(value)} min={min} max={max} value={value} onChange={(e) => set(Number(e.target.value))} />
        <button type="button" aria-label="Быстрее" disabled={value >= max} onClick={() => set(value + 1)}>+</button>
      </div>
    </div>
  );
}

function Slider({ title, value, onSet }: { title: string; value: number; onSet(n: number): void }) {
  return (
    <label className="play-slider">
      <span><span>{title}</span><span>{value === 0 ? 'выкл.' : `${value}%`}</span></span>
      <input type="range" aria-label={title} min={0} max={100} step={5} value={value} onChange={(e) => onSet(Number(e.target.value))} />
    </label>
  );
}

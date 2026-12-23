import type { GameResult, Loop, PlaySettings } from '../../core/game/types';
import { barsPhrase, describeBar, plural, repeatSpeed, setupPhrase } from '../../core/resultText';
import type { BarRange } from '../../core/score/types';
import { bpmOf } from '../../core/settings';
import './play-panels.css';

interface Props {
  title: string;
  /** Темп песни, ударов в минуту. */
  bpm: number;
  result: GameResult;
  /** С чем играли. */
  settings: PlaySettings;
  loop: Loop;
  /** Повтор разовый: скорость в настройки песни не записывай. */
  onRepeat(loop: BarRange, speed: number): void;
  onAgain(): void;
  onExit(): void;
  exit?: string;
  /** В уроке: что сказать об итоге и куда идти дальше. */
  next?: { text: string; note?: string; go(): void } | undefined;
}

const STAR = 'M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7L12 17.7 5.7 21.1l1.3-7L1.8 9.2l7.1-.9z';
const STARS_TEXT = { 1: 'Одна звезда из трёх', 2: 'Две звезды из трёх', 3: 'Три звезды из трёх' };
const MAX_HARD = 3;

export function ResultScreen({ title, bpm, result: r, settings, loop, onRepeat, onAgain, onExit, exit = 'К песням', next }: Props) {
  const speed = repeatSpeed(settings.speed);
  const slower = `в темпе ${bpmOf(speed, bpm)}`;
  const misses = r.total - r.clean;
  const hard = r.hardBars.slice(0, MAX_HARD);
  return (
    <main className="play-result">
      <header>
        <div>
          <h1>{title}: итог</h1>
          <p>{setupPhrase(settings, loop, bpm)}</p>
        </div>
        <div className="play-stars" role="img" aria-label={STARS_TEXT[r.stars]}>
          {[1, 2, 3].map((n) => <svg key={n} viewBox="0 0 24 24" aria-hidden className={n <= r.stars ? 'on' : ''}><path d={STAR} /></svg>)}
        </div>
      </header>
      <div className="play-stats">
        <Stat big={`${r.percent}%`} name="верных нот" more={`${r.clean} из ${r.total}`} />
        {r.rhythm && <Stat big={r.rhythm.onTime} name="вовремя" more={`${r.rhythm.early} рано, ${r.rhythm.late} поздно`} />}
        <Stat big={misses} name={plural(misses, 'промах', 'промаха', 'промахов')} more={barsPhrase(r.hardBars.map((h) => h.bar))} />
      </div>
      <section>
        <h2>{hard.length ? 'Трудные такты' : 'Трудных тактов нет'}</h2>
        <ul>
          {hard.map((h) => (
            <li key={h.bar}>
              <div>
                <strong>Такт {h.bar}</strong>
                <p>{describeBar(h)}</p>
              </div>
              <button type="button" aria-label={`Повторить такт ${h.bar} ${slower}`} onClick={() => onRepeat({ from: h.bar, to: h.bar }, speed)}>Повторить {slower}</button>
            </li>
          ))}
        </ul>
      </section>
      <footer>
        {next?.note && <p>{next.note}</p>}
        {next && <button type="button" className="primary play-main" onClick={next.go}>{next.text}</button>}
        <button type="button" className={next ? 'ghost' : 'primary play-main'} onClick={onAgain}>Сыграть ещё раз</button>
        <button type="button" className="ghost" onClick={onExit}>{exit}</button>
      </footer>
    </main>
  );
}

function Stat({ big, name, more }: { big: string | number; name: string; more: string }) {
  return <div><strong>{big}</strong><span>{name}</span><small>{more}</small></div>;
}

import { isBlack } from '../pitch';

/** tune: можно использовать при настройке; holdout: отложено до итоговой проверки. */
export type Split = 'tune' | 'holdout';
export type TakeKind =
  | 'silence' | 'speech' | 'single' | 'repeat' | 'chord2' | 'chord3' | 'chord4plus'
  | 'hands' | 'pedal' | 'wrong-neighbour' | 'wrong-octave' | 'speech-notes';

export interface Prompt {
  /** Когда играть, секунды от начала записи. */
  at: number;
  play: number[];
  /** Что «написано в нотах», если просим сыграть нарочно не то. */
  written?: number[];
  /** Ноты левой руки, остальные играет правая. */
  left?: number[];
}

export interface Take {
  id: string;
  title: string;
  how: string;
  kind: TakeKind;
  dynamics: 'normal' | 'quiet' | 'loud';
  split: Split;
  prompts: Prompt[];
  duration: number;
}

export interface Part { id: string; title: string; about: string; takes: Take[] }

export interface Setup { low: number; high: number; pedal: boolean }

export const KEYBOARDS = [
  { keys: 49, low: 36, high: 84 },
  { keys: 61, low: 36, high: 96 },
  { keys: 76, low: 28, high: 103 },
  { keys: 88, low: 21, high: 108 },
] as const;

const LEAD_IN = 3;
const TAIL = 2;

type Draft = Omit<Take, 'id' | 'split' | 'duration' | 'prompts' | 'dynamics'> & { dynamics?: Take['dynamics'] };

function take(id: string, split: Split, step: number, draft: Draft, plays: Omit<Prompt, 'at'>[]): Take {
  const prompts = plays.map((p, i) => ({ ...p, at: LEAD_IN + i * step }));
  return { dynamics: 'normal', ...draft, id: `${id}-${split === 'tune' ? 'a' : 'b'}`, split, prompts, duration: LEAD_IN + plays.length * step + TAIL };
}

/** Два дубля: первый для настройки, второй откладывается. Ноты в дублях разные, если задан свой список. */
function pair(id: string, step: number, draft: Draft, a: Omit<Prompt, 'at'>[], b: Omit<Prompt, 'at'>[]): Take[] {
  return [
    take(id, 'tune', step, { ...draft, title: `${draft.title}, дубль 1` }, a),
    take(id, 'holdout', step, { ...draft, title: `${draft.title}, дубль 2` }, b),
  ];
}

const still = (id: string, split: Split, kind: TakeKind, title: string, how: string, duration: number): Take =>
  ({ id: `${id}-${split === 'tune' ? 'a' : 'b'}`, title, how, kind, dynamics: 'normal', split, prompts: [], duration });

const notes = (...list: number[]): Omit<Prompt, 'at'>[] => list.map((m) => ({ play: [m] }));
const chords = (...list: number[][]): Omit<Prompt, 'at'>[] => list.map((play) => ({ play }));

const CHORDS = {
  two: [
    [[60, 64], [62, 65], [64, 67], [60, 67], [65, 69], [67, 72], [55, 60], [60, 72]],
    [[62, 67], [65, 67], [64, 72], [57, 60], [67, 71], [69, 72], [53, 57], [55, 67]],
  ],
  three: [
    [[60, 64, 67], [62, 65, 69], [65, 69, 72], [55, 59, 62], [57, 60, 64], [60, 65, 69], [64, 67, 72], [48, 52, 55]],
    [[64, 67, 71], [67, 71, 74], [57, 62, 65], [59, 62, 67], [60, 63, 67], [53, 57, 60], [62, 66, 69], [52, 55, 60]],
  ],
  four: [
    [[60, 64, 67, 72], [57, 60, 64, 69], [55, 59, 62, 67], [53, 57, 60, 65], [60, 64, 67, 71], [55, 59, 62, 65], [48, 52, 55, 60, 64]],
    [[62, 65, 69, 74], [64, 67, 71, 76], [52, 55, 60, 64], [57, 60, 65, 69], [57, 60, 64, 67], [50, 53, 57, 60], [53, 57, 60, 65, 69]],
  ],
} as const;

const HANDS: { left: number[]; right: number[] }[][] = [
  [
    { left: [48], right: [64] }, { left: [48, 55], right: [67] }, { left: [53], right: [69, 72] },
    { left: [43, 50], right: [71] }, { left: [48, 52, 55], right: [72] }, { left: [45, 52], right: [69] },
    { left: [41, 48], right: [65, 69] }, { left: [36], right: [60, 64, 67] },
  ],
  [
    { left: [50], right: [65] }, { left: [45, 52], right: [72] }, { left: [55], right: [67, 71] },
    { left: [41, 48], right: [69] }, { left: [43, 47, 50], right: [74] }, { left: [48, 55], right: [76] },
    { left: [40, 47], right: [64, 67] }, { left: [38], right: [62, 65, 69] },
  ],
];

/** Сценарий записи. Каждая часть укладывается в пять минут звука. */
export function buildScript({ low, high, pedal }: Setup): Part[] {
  const all = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  const quietTip = 'Если клавиши не чувствуют силу удара, убавь громкость синтезатора.';
  const loudTip = 'Если клавиши не чувствуют силу удара, прибавь громкость синтезатора.';
  const repeat = (list: number[], slow: boolean): Omit<Prompt, 'at'>[] => list.flatMap((m) => Array.from({ length: slow ? 5 : 8 }, () => ({ play: [m] })));
  const wrong = (list: [written: number, played: number][]): Omit<Prompt, 'at'>[] => list.map(([w, p]) => ({ written: [w], play: [p] }));

  const parts: Part[] = [
    {
      id: 'warmup', title: 'Тишина и разминка', about: 'Как звучит комната и несколько нот для калибровки.',
      takes: [
        still('silence', 'tune', 'silence', 'Тишина, дубль 1', 'Ничего не играй и не говори. Синтезатор включён.', 15),
        still('silence', 'holdout', 'silence', 'Тишина, дубль 2', 'Ещё раз тишина: ничего не играй и не говори.', 15),
        ...pair('calibration', 2.5, { title: 'Восемь нот', how: 'Нажимай подсвеченную клавишу и держи, пока она светится.', kind: 'single' },
          notes(48, 52, 55, 60, 64, 67, 72, 76), notes(76, 72, 67, 64, 60, 55, 52, 48)),
      ],
    },
    {
      id: 'single', title: 'Все клавиши подряд', about: 'Обычная громкость, снизу вверх, белые и чёрные.',
      takes: pair('single-normal', 1.55, { title: 'Все клавиши', how: 'Иди подряд, не пропуская чёрные. Ритм задаёт экран.', kind: 'single' }, notes(...all), notes(...all)),
    },
    {
      id: 'dynamics', title: 'Тихо и громко', about: 'Каждая вторая клавиша: сначала тихо, потом громко.',
      takes: [
        ...pair('single-quiet', 1.55, { title: 'Тихо', how: `Нажимай мягко, но так, чтобы звук был слышен. ${quietTip}`, kind: 'single', dynamics: 'quiet' },
          notes(...all.filter((_, i) => i % 2 === 0)), notes(...all.filter((_, i) => i % 2 === 1))),
        ...pair('single-loud', 1.55, { title: 'Громко', how: `Нажимай уверенно и сильно. ${loudTip}`, kind: 'single', dynamics: 'loud' },
          notes(...all.filter((_, i) => i % 2 === 1)), notes(...all.filter((_, i) => i % 2 === 0))),
      ],
    },
    {
      id: 'repeat', title: 'Повтор одной ноты', about: 'Одна и та же клавиша несколько раз: медленно и быстро.',
      takes: [
        ...pair('repeat-slow', 1, { title: 'Медленный повтор', how: 'По пять ударов на клавишу. Каждый раз отпускай её полностью.', kind: 'repeat' }, repeat([60, 48, 72], true), repeat([64, 55, 76], true)),
        ...pair('repeat-fast', 0.45, { title: 'Быстрый повтор', how: 'По восемь ударов на клавишу, быстро. Если не успеваешь, это не страшно: играй ровно, как получается, и перепиши при желании.', kind: 'repeat' }, repeat([60, 48, 72], false), repeat([64, 55, 76], false)),
      ],
    },
    {
      id: 'chords', title: 'Аккорды из 2 и 3 нот', about: 'Нажимай все подсвеченные клавиши вместе.',
      takes: [
        ...pair('chord-2', 4.5, { title: 'Две ноты', how: 'Приготовь пальцы заранее и нажми обе клавиши одновременно.', kind: 'chord2' }, chords(...CHORDS.two[0]!.map((c) => [...c])), chords(...CHORDS.two[1]!.map((c) => [...c]))),
        ...pair('chord-3', 5, { title: 'Три ноты', how: 'Приготовь пальцы заранее и нажми три клавиши одновременно.', kind: 'chord3' }, chords(...CHORDS.three[0]!.map((c) => [...c])), chords(...CHORDS.three[1]!.map((c) => [...c]))),
      ],
    },
    {
      id: 'big', title: 'Большие аккорды и две руки', about: 'От 4 нот сразу, затем левая и правая рука вместе.',
      takes: [
        ...pair('chord-4', 7, { title: 'Четыре и пять нот', how: 'Можно двумя руками. Нажми все клавиши одновременно.', kind: 'chord4plus' }, chords(...CHORDS.four[0]!.map((c) => [...c])), chords(...CHORDS.four[1]!.map((c) => [...c]))),
        ...pair('hands', 7, { title: 'Две руки', how: 'Оранжевые клавиши играет левая рука, голубые правая. Нажимай вместе.', kind: 'hands' },
          ...(HANDS.map((h) => h.map(({ left, right }) => ({ play: [...left, ...right], left }))) as [Omit<Prompt, 'at'>[], Omit<Prompt, 'at'>[]])),
      ],
    },
    ...(pedal ? [{
      id: 'pedal', title: 'Педаль', about: 'Ноты накладываются друг на друга.',
      takes: pair('pedal', 2, { title: 'С педалью', how: 'Нажми правую педаль и держи её всю запись. Играй подсвеченные клавиши.', kind: 'pedal' },
        notes(60, 64, 67, 72, 67, 64, 62, 65, 69, 65, 60, 48, 55, 60), notes(57, 60, 64, 69, 64, 60, 59, 62, 67, 71, 67, 62, 60, 72)),
    }] : []),
    {
      id: 'wrong', title: 'Ошибки нарочно', about: 'Играй то, что подсвечено, а не то, что написано. Так я проверю, что ошибка будет замечена.',
      takes: [
        ...pair('wrong-neighbour', 3.5, { title: 'Соседняя клавиша', how: 'Нажимай подсвеченную клавишу. Она нарочно не та, что в нотах.', kind: 'wrong-neighbour' },
          wrong([[60, 61], [62, 64], [64, 65], [65, 64], [67, 69], [69, 68], [71, 72], [72, 71], [55, 57], [48, 50]]),
          wrong([[60, 62], [62, 61], [64, 63], [65, 67], [67, 66], [69, 71], [71, 69], [72, 74], [53, 52], [50, 48]])),
        ...pair('wrong-octave', 3.5, { title: 'Не та октава', how: 'Нажимай подсвеченную клавишу. Нота с тем же названием, но октавой выше или ниже.', kind: 'wrong-octave' },
          wrong([[60, 72], [64, 52], [67, 79], [65, 53], [72, 60], [62, 74], [69, 57], [48, 60]]),
          wrong([[60, 48], [64, 76], [67, 55], [65, 77], [72, 84], [62, 50], [69, 81], [55, 67]])),
      ],
    },
    {
      id: 'speech', title: 'Речь и шум', about: 'Чтобы приложение не принимало голос за ноты.',
      takes: [
        still('speech', 'tune', 'speech', 'Только голос, дубль 1', 'Не играй. Говори обычным голосом: считай, читай вслух.', 20),
        still('speech', 'holdout', 'speech', 'Только голос, дубль 2', 'Не играй. Говори, пошурши бумагой, подвигай стул.', 20),
        ...pair('speech-notes', 2.5, { title: 'Ноты под голос', how: 'Играй подсвеченные клавиши и одновременно говори, например считай вслух.', kind: 'speech-notes' },
          notes(60, 64, 67, 65, 62, 72, 69, 55, 57, 60, 71, 67), notes(62, 65, 69, 67, 64, 74, 71, 57, 53, 59, 72, 60)),
      ],
    },
  ];
  // Клавиатура может быть короче сценария: недоступные ноты просто не просим.
  return parts.map((p) => ({ ...p, takes: p.takes.map((t) => ({ ...t, prompts: t.prompts.filter((q) => q.play.every((m) => m >= low && m <= high)) })) }));
}

export const partSeconds = (part: Part): number => part.takes.reduce((s, t) => s + t.duration, 0);

/** Сколько клавиш показать крупно: целыми октавами вокруг нужных нот. */
export function keyWindow(play: readonly number[], low: number, high: number): { from: number; to: number } {
  const min = Math.min(...play);
  const max = Math.max(...play);
  let from = Math.floor((min - 2) / 12) * 12;
  let to = Math.max(from + 24, Math.ceil((max + 2) / 12) * 12);
  from = Math.max(low, from);
  to = Math.min(high, to);
  if (to - from < 24) from = Math.max(low, to - 24);
  while (isBlack(from) && from > low) from--;
  while (isBlack(to) && to < high) to++;
  return { from, to };
}

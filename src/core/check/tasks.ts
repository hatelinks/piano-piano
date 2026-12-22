export interface CheckStep {
  /** Что нажать. */
  play: number[];
  /** Что «написано в нотах», если просим ошибиться нарочно. */
  written?: number[];
  left?: number[];
}
export interface CheckTask {
  id: 'all' | 'dynamics' | 'repeat' | 'chords' | 'hands' | 'mistakes' | 'pedal';
  title: string;
  how: string;
  steps: CheckStep[];
}

const single = (m: number): CheckStep => ({ play: [m] });

/** Задания для клавиатуры с диапазоном low…high. Нужно не меньше двух октав. */
export function buildTasks(low: number, high: number): CheckTask[] {
  // Все задания строим от первого До не ниже левого края.
  const c = low + ((12 - (low % 12)) % 12);
  const at = (...offsets: number[]): number[] => offsets.map((o) => c + o);
  const wrong = (written: number, play: number): CheckStep => ({ written: [c + written], play: [c + play] });
  const hands = (left: number[], right: number[]): CheckStep => ({ play: [...at(...left), ...at(...right)], left: at(...left) });
  const tasks: CheckTask[] = [
    { id: 'all', title: 'Все клавиши подряд', how: 'Нажимай подсвеченную клавишу. Белые и чёрные, слева направо.', steps: Array.from({ length: high - low + 1 }, (_, i) => single(low + i)) },
    { id: 'dynamics', title: 'Тихо и громко', how: 'Первые пять нот нажимай очень мягко, следующие пять сильно.', steps: [0, 2, 4, 5, 7, 7, 5, 4, 2, 0].map((o) => single(c + 12 + o)) },
    { id: 'repeat', title: 'Быстрый повтор', how: 'Десять быстрых ударов по одной клавише.', steps: Array.from({ length: 10 }, () => single(c + 12)) },
    { id: 'chords', title: 'Аккорды', how: 'Нажимай все подсвеченные клавиши вместе. Две, три и четыре ноты.', steps: [[0, 4], [2, 5], [4, 7], [0, 12], [0, 4, 7], [2, 5, 9], [0, 5, 9], [0, 4, 7, 12], [2, 5, 9, 14], [4, 7, 12, 16]].map((o) => ({ play: at(...o) })) },
    { id: 'hands', title: 'Две руки', how: 'Оранжевые клавиши играет левая рука, голубые правая.', steps: [hands([0], [16]), hands([0, 7], [19]), hands([5], [17, 21]), hands([0, 4, 7], [24]), hands([2, 9], [17]), hands([0, 7], [16, 19, 24])] },
    { id: 'mistakes', title: 'Ошибки нарочно', how: 'Нажимай подсвеченную клавишу, хотя в нотах написана другая. Приложение должно заметить ошибку.', steps: [wrong(12, 13), wrong(14, 12), wrong(16, 17), wrong(17, 16), wrong(12, 0), wrong(4, 16), wrong(19, 7), wrong(7, 12)] },
    { id: 'pedal', title: 'Педаль', how: 'Если есть педаль: нажми её, держи и играй подсвеченные клавиши. Если нет, пропусти задание.', steps: [0, 4, 7, 12].map((o) => single(c + 12 + o)) },
  ];
  return tasks.map((t) => ({ ...t, steps: t.steps.filter((s) => [...s.play, ...(s.written ?? [])].every((m) => m >= low && m <= high)) }));
}

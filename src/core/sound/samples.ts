/** Записи рояля: три силы удара, от ля контроктавы до до четвёртой октавы через каждые три полутона. */
export type Layer = 4 | 8 | 12;
export interface SampleKey {
  layer: Layer;
  /** Записанная нота, MIDI. */
  note: number;
}
export interface SampleChoice extends SampleKey {
  /** Скорость воспроизведения: 1 без сдвига высоты. */
  rate: number;
  gain: number;
}

/** upTo: до какой силы берём слой. level: насколько запись тише самой громкой, дБ. */
const LAYERS: readonly { layer: Layer; upTo: number; level: number }[] = [
  { layer: 4, upTo: 50 / 127, level: -7 },
  { layer: 8, upTo: 80 / 127, level: -3.5 },
  { layer: 12, upTo: Infinity, level: 0 },
];
const NOTES: readonly number[] = Array.from({ length: 22 }, (_, i) => 33 + i * 3);
/** Чужой слой хуже, чем сдвиг высоты на столько полутонов. */
const LAYER_COST = 3;
/** Громкость растёт как сила в этой степени. */
const CURVE = 1.3;

export function pickSample(midi: number, velocity: number, has: (key: SampleKey) => boolean): SampleChoice | null {
  const want = LAYERS.findIndex((l) => velocity <= l.upTo);
  let best: { note: number; index: number } | null = null;
  let bestCost = Infinity;
  LAYERS.forEach(({ layer }, index) => {
    for (const note of NOTES) {
      const cost = Math.abs(midi - note) + LAYER_COST * Math.abs(index - want);
      if (cost < bestCost && has({ layer, note })) {
        best = { note, index };
        bestCost = cost;
      }
    }
  });
  if (!best) return null;
  const { note, index } = best as { note: number; index: number };
  const { layer, level } = LAYERS[index]!;
  return { layer, note, rate: 2 ** ((midi - note) / 12), gain: Math.min(1, Math.max(0, velocity)) ** CURVE * 10 ** (-level / 20) };
}

/** Сначала редкая сетка среднего слоя: с ней уже можно играть, остальное догружается. */
export function loadOrder(): SampleKey[] {
  const sparse = (note: number): boolean => note % 12 === 0 || note % 12 === 6;
  const middle = NOTES.map((note): SampleKey => ({ layer: 8, note }));
  const near = (a: SampleKey, b: SampleKey): number => Math.abs(a.note - 66) - Math.abs(b.note - 66);
  return [
    ...middle.filter((k) => sparse(k.note)).sort(near),
    ...middle.filter((k) => !sparse(k.note)).sort(near),
    ...([4, 12] as const).flatMap((layer) => NOTES.map((note): SampleKey => ({ layer, note })).sort(near)),
  ];
}

/** Удар начинается там, где звук дорос до этой доли самого громкого места. */
const ATTACK = 0.04;

/**
 * Секунда, с которой играть запись. До удара молоточка в ней слышен тихий стук клавиши до 12 мс,
 * а ещё браузеры по-разному добавляют тишину в начало MP3. И то и другое было бы лишней задержкой.
 */
export function onsetOf(channels: readonly Float32Array[], sampleRate: number): number {
  let peak = 0;
  for (const c of channels) for (let i = 0; i < c.length && i < sampleRate / 2; i++) peak = Math.max(peak, Math.abs(c[i]!));
  if (peak === 0) return 0;
  const length = channels[0]!.length;
  let i = 0;
  while (i < length && channels.every((c) => Math.abs(c[i]!) < peak * ATTACK)) i++;
  return Math.max(0, i / sampleRate - 0.001);
}

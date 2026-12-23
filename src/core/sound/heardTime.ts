export interface AudioNow {
  currentTime: number;
  /** Сколько секунд звук идёт до колонок или наушников. */
  outputLatency: number;
  /** performance.now в тот же миг. */
  nowMs: number;
  /** AudioContext.getOutputTimestamp: что звучало в колонках и когда. */
  stamp: { contextTime: number; performanceTime: number } | null;
}

/** Расхождение отметки с расчётом, после которого ей не верим, секунды. */
const TRUST = 0.1;

/** Время AudioContext, которое ученик слышал в момент ms по performance.now. */
export function heardTime(ms: number, { currentTime, outputLatency, nowMs, stamp }: AudioNow): number {
  const simple = currentTime - outputLatency + (ms - nowMs) / 1000;
  if (!stamp || stamp.performanceTime <= 0) return simple;
  const exact = stamp.contextTime + (ms - stamp.performanceTime) / 1000;
  return Math.abs(exact - simple) < TRUST ? exact : simple;
}

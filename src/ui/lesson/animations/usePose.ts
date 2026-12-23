import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const query = () => matchMedia('(prefers-reduced-motion: reduce)');
const subscribe = (changed: () => void) => {
  const q = query();
  q.addEventListener('change', changed);
  return () => q.removeEventListener('change', changed);
};
export const useReducedMotion = (): boolean => useSyncExternalStore(subscribe, () => query().matches);

export type Point = readonly [number, number];
/** Именованные точки рисунка: суставы, сдвиги, прозрачность. */
export type Pose = Record<string, Point>;

const MOVE_MS = 600;
const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** Плавно ведёт точки к новой позе, even: с одной скоростью. При уменьшенном движении ставит сразу. */
export function usePose<P extends Pose>(target: P, { ms = MOVE_MS, even = false }: { ms?: number; even?: boolean } = {}): P {
  const still = useReducedMotion();
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  const goal = useRef(target);
  goal.current = target;
  const key = JSON.stringify(target);
  useEffect(() => {
    const from = current.current;
    const to = goal.current;
    if (still || JSON.stringify(from) === key) {
      current.current = to;
      return;
    }
    const start = performance.now();
    let id = 0;
    const move = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      const k = even ? t : ease(t);
      const next = Object.fromEntries(Object.entries(to).map(([name, [x, y]]) => {
        const [fx, fy] = from[name] ?? [x, y];
        return [name, [fx + (x - fx) * k, fy + (y - fy) * k]];
      })) as unknown as P;
      current.current = next;
      setShown(next);
      if (t < 1) id = requestAnimationFrame(move);
    };
    id = requestAnimationFrame(move);
    return () => cancelAnimationFrame(id);
  }, [key, still, ms, even]);
  return still ? target : shown;
}

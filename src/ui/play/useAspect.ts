import { useLayoutEffect, useRef, useState } from 'react';

/** Ширина, делённая на высоту: рисунок занимает всё место без искажений. */
export function useAspect<T extends Element>() {
  const ref = useRef<T>(null);
  const [aspect, setAspect] = useState(3.6);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => {
      const { width, height } = el.getBoundingClientRect();
      if (width && height) setAspect(width / height);
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return { ref, aspect };
}

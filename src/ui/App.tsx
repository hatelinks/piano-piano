import { useMemo, useState } from 'react';
import { DEFAULT_SETTINGS } from '../core/game/types';
import { odeToJoy } from '../core/score/odeToJoy';
import { useInput } from './check/useInput';
import { PlayScreen } from './play/PlayScreen';
export function App() {
  const input = useInput();
  const [s, set] = useState({ ...DEFAULT_SETTINGS });
  const [go, setGo] = useState(false);
  const sound = useMemo(() => { const c = new AudioContext(); return { now: () => c.currentTime, heardAt: (ms: number) => c.currentTime - (performance.now() - ms) / 1000, follow() {}, stop() {}, c }; }, []);
  const range = useMemo(() => ({ from: 1, to: 16 }), []);
  if (!go) return <button onClick={() => { void sound.c.resume(); setGo(true); }}>Играть</button>;
  return <PlayScreen song={odeToJoy} settings={s} range={range} looped={false} keyboard={{ low: 48, high: 84 }} input={input} sound={sound} tempo={() => { throw 1; }} onView={(view) => set({ ...s, view })}
    overlay={(g) => g.phase === 'paused' ? <button style={{ position: 'absolute', inset: '40%' }} onClick={g.resume}>Продолжить</button> : null} />;
}

// Только для проверки в браузере: анимации без экрана урока. В сборку приложения не входит.
import '@fontsource-variable/nunito/wght.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { LessonAnimation as Animation } from '../../src/core/course/animations';
import { LessonAnimation } from '../../src/ui/lesson/animations/LessonAnimation';
import '../../src/ui/styles.css';

const all: Record<string, Animation> = {
  posture: { id: 'posture' },
  'hand-shape': { id: 'hand-shape' },
  'finger-numbers': { id: 'finger-numbers', hand: 'both' },
  'finger-numbers-right': { id: 'finger-numbers', hand: 'right' },
  'finger-keys': { id: 'finger-keys', hand: 'right', notes: [{ midi: 60, finger: 1 }, { midi: 62, finger: 2 }, { midi: 64, finger: 3 }] },
  'finger-keys-left': { id: 'finger-keys', hand: 'left', notes: [{ midi: 48, finger: 5 }, { midi: 50, finger: 4 }, { midi: 52, finger: 3 }, { midi: 54, finger: 2 }] },
  'finger-keys-black': { id: 'finger-keys', hand: 'right', notes: [{ midi: 60, finger: 1 }, { midi: 63, finger: 2 }, { midi: 66, finger: 4 }, { midi: 67, finger: 5 }] },
  'finger-keys-down': { id: 'finger-keys', hand: 'left', notes: [{ midi: 60, finger: 1 }, { midi: 59, finger: 2 }, { midi: 57, finger: 3 }, { midi: 55, finger: 4 }] },
  'key-groups': { id: 'key-groups' },
  'rhythm-long': { id: 'rhythm', pattern: [{ beats: 1 }, { beats: 1 }, { beats: 2 }] },
  'rhythm-rest': { id: 'rhythm', pattern: [{ beats: 1 }, { beats: 1, rest: true }, { beats: 1 }, { beats: 1, rest: true }] },
  'rhythm-eighths': { id: 'rhythm', pattern: [{ beats: 1 }, { beats: 0.5 }, { beats: 0.5 }, { beats: 1 }, { beats: 0.5, rest: true }, { beats: 0.5 }] },
  'hands-turns': { id: 'hands-turns' },
};
const animation = all[new URLSearchParams(location.search).get('animation') ?? 'posture']!;

createRoot(document.getElementById('root')!).render(
  <StrictMode><main style={{ maxWidth: '46rem', margin: '0 auto', padding: '1rem' }}><LessonAnimation animation={animation} /></main></StrictMode>,
);

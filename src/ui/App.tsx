import { tabOf, type Route } from '../core/nav';
import { findSong } from '../core/score/songs';
import { CheckApp } from './check/CheckApp';
import { useInput, type Input } from './check/useInput';
import { KeyboardBanner } from './KeyboardStatus';
import { CoursesScreen } from './menu/CoursesScreen';
import { LessonScreen } from './menu/LessonScreen';
import { Menu } from './menu/Menu';
import { SettingsScreen } from './menu/SettingsScreen';
import { SheetScreen } from './menu/SheetScreen';
import { SongsScreen } from './menu/SongsScreen';
import { TrainingsScreen } from './menu/TrainingsScreen';
import { SongGame } from './play/SongGame';
import { recordSong, useProgress } from './progress/useProgress';
import { useRoute } from './useRoute';

/** Ввод и звук одни на всё приложение: экраны получают input и сами их не создают. */
export function App() {
  const input = useInput();
  const [route, go] = useRoute();
  return (
    <>
      <KeyboardBanner input={input} />
      <Screen route={route} go={go} input={input} />
    </>
  );
}

function Screen({ route, go, input }: { route: Route; go(to: Route): void; input: Input }) {
  const { progress, skipLesson, resetLesson } = useProgress();
  if (route.at === 'check') return <CheckApp input={input} onHome={() => go({ at: 'settings' })} />;
  const song = route.at === 'song' || route.at === 'sheet' ? findSong(route.id) : undefined;
  if (song && route.at === 'song') return <SongGame key={song.id} song={song} input={input} onExit={() => go({ at: 'songs' })} onDone={(result, settings) => void recordSong(song.id, result, settings)} />;
  return (
    <Menu route={route}>
      {route.at === 'courses' && <CoursesScreen progress={progress} />}
      {route.at === 'lesson' && <LessonScreen id={route.id} progress={progress} onSkip={skipLesson} onReset={resetLesson} />}
      {route.at === 'trainings' && <TrainingsScreen />}
      {song && <SheetScreen song={song} />}
      {!song && tabOf(route) === 'songs' && <SongsScreen input={input} progress={progress} onPlay={(id) => go({ at: 'song', id })} />}
      {route.at === 'settings' && <SettingsScreen input={input} onCheck={() => go({ at: 'check' })} />}
    </Menu>
  );
}

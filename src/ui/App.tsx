import { findLesson } from '../core/course/types';
import { findSong } from '../core/score/songs';
import { firstCourse } from '../core/course/firstCourse';
import { isDraft } from '../core/course/run';
import { lessonMark } from '../core/progress/progress';
import { routeHash, tabOf, type Route } from '../core/nav';
import { CheckApp } from './check/CheckApp';
import { useInput, type Input } from './check/useInput';
import { KeyboardBanner } from './KeyboardStatus';
import { CoursesScreen } from './menu/CoursesScreen';
import { LessonPlayer } from './lesson/LessonPlayer';
import { LessonScreen, NoLesson } from './lesson/LessonScreen';
import { usePlayed } from './lesson/usePlayed';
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
  const { progress, passLesson, skipLesson, resetLesson } = useProgress();
  const [played, markPlayed] = usePlayed();
  if (route.at === 'check') return <CheckApp input={input} onHome={() => go({ at: 'settings' })} />;
  const song = route.at === 'song' || route.at === 'sheet' ? findSong(route.id) : undefined;
  if (song && route.at === 'song') return <SongGame key={song.id} song={song} input={input} onExit={() => go({ at: 'songs' })} onDone={(result, settings) => void recordSong(song.id, result, settings)} />;
  const place = route.at === 'lesson' ? findLesson(firstCourse, route.id) : null;
  if (place && route.at === 'lesson' && route.step !== undefined && !isDraft(place.lesson)) {
    return (
      <LessonPlayer key={routeHash(route)} place={place} step={route.step} input={input} mark={lessonMark(progress, place.lesson.id)} played={played} go={go}
        onPlayed={({ song: played }, result, settings) => {
          markPlayed(played.id);
          // Пьеса из «Песен», сыгранная в уроке, это та же песня: звёзды общие.
          if (findSong(played.id)) void recordSong(played.id, result, settings);
        }}
        onPass={passLesson} onSkip={skipLesson} />
    );
  }
  return (
    <Menu route={route}>
      {route.at === 'courses' && <CoursesScreen input={input} progress={progress} />}
      {route.at === 'lesson' && (place ? <LessonScreen place={place} played={played} progress={progress} onSkip={skipLesson} onReset={resetLesson} /> : <NoLesson />)}
      {route.at === 'trainings' && <TrainingsScreen />}
      {song && <SheetScreen song={song} />}
      {!song && tabOf(route) === 'songs' && <SongsScreen input={input} progress={progress} onPlay={(id) => go({ at: 'song', id })} />}
      {route.at === 'settings' && <SettingsScreen input={input} onCheck={() => go({ at: 'check' })} />}
    </Menu>
  );
}

import type { Route } from '../core/nav';
import { findSong } from '../core/score/songs';
import { CheckApp } from './check/CheckApp';
import { useInput, type Input } from './check/useInput';
import { CoursesScreen } from './menu/CoursesScreen';
import { Menu } from './menu/Menu';
import { SettingsScreen } from './menu/SettingsScreen';
import { SongsScreen } from './menu/SongsScreen';
import { TrainingsScreen } from './menu/TrainingsScreen';
import { SongGame } from './play/SongGame';
import { useRoute } from './useRoute';

/** Ввод и звук одни на всё приложение: экраны получают input и сами их не создают. */
export function App() {
  const input = useInput();
  const [route, go] = useRoute();
  return (
    <>
      {input.lost && <div className="banner" role="alert">Клавиатура отключилась. Проверь кабель или Bluetooth. Когда она вернётся, продолжай играть.</div>}
      <Screen route={route} go={go} input={input} />
    </>
  );
}

function Screen({ route, go, input }: { route: Route; go(to: Route): void; input: Input }) {
  if (route.at === 'check') return <CheckApp input={input} onHome={() => go({ at: 'settings' })} />;
  const song = route.at === 'song' ? findSong(route.id) : undefined;
  if (song) return <SongGame key={song.id} song={song} input={input} onSongs={() => go({ at: 'songs' })} />;
  return (
    <Menu route={route}>
      {route.at === 'courses' && <CoursesScreen />}
      {route.at === 'trainings' && <TrainingsScreen />}
      {(route.at === 'songs' || route.at === 'song') && <SongsScreen input={input} onPlay={(id) => go({ at: 'song', id })} />}
      {route.at === 'settings' && <SettingsScreen input={input} onCheck={() => go({ at: 'check' })} />}
    </Menu>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { parseRoute, routeHash, START, type Route } from '../core/nav';

/** Песня звучит только после нажатия на странице, поэтому с её адреса начинаем со списка песен. */
function first(): Route {
  const route = parseRoute(location.hash);
  const start: Route = route.at === 'song' ? { at: 'songs' } : location.hash ? route : START;
  if (location.hash !== routeHash(start)) history.replaceState(null, '', routeHash(start));
  return start;
}

/** Экран и переход на другой. Экран записан в адресе, поэтому «Назад» браузера работает. */
export function useRoute(): [Route, (to: Route) => void] {
  const [route, setRoute] = useState(first);
  useEffect(() => {
    const read = (): void => setRoute(parseRoute(location.hash));
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  return [route, useCallback((to: Route) => {
    location.hash = routeHash(to);
  }, [])];
}

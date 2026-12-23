import type { ReactNode } from 'react';
import { routeHash, tabOf, TABS, type Route, type Tab } from '../../core/nav';
import { ExportReminder } from '../progress/ExportReminder';
import './menu.css';

const TITLES: Record<Tab, string> = { courses: 'Курсы', trainings: 'Тренировки', songs: 'Песни', settings: 'Настройки' };
const ICONS: Record<Tab, ReactNode> = {
  courses: <><path d="M2 9.5 12 5l10 4.5L12 14z" /><path d="M6 12v4.5c3 2.5 9 2.5 12 0V12M22 9.5V15" /></>,
  trainings: <path d="M8 12h8M5.5 7v10M8.5 5.5v13M15.5 5.5v13M18.5 7v10M2.5 10v4M21.5 10v4" />,
  songs: <><path d="M9 18V5.5L20 3v12.5" /><circle cx="6.2" cy="18" r="2.8" /><circle cx="17.2" cy="15.5" r="2.8" /></>,
  settings: <path d="M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5" />,
};

/** Каркас: разделы слева, на узком экране снизу. */
export function Menu({ route, children }: { route: Route; children: ReactNode }) {
  const current = tabOf(route);
  return (
    <div className="menu">
      <nav className="menu-nav" aria-label="Разделы">
        {TABS.map((tab) => (
          <a key={tab} href={routeHash({ at: tab })} aria-current={tab === current ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden>{ICONS[tab]}</svg>
            {TITLES[tab]}
          </a>
        ))}
      </nav>
      <main key={routeHash(route)} className="menu-page"><ExportReminder />{children}</main>
    </div>
  );
}

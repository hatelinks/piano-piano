import type { ReactNode } from 'react';

const TRAININGS: readonly (readonly [title: string, about: string, color: string, icon: ReactNode])[] = [
  ['Чтение на скорость', 'Прочитай ноту и нажми клавишу', '#6a35d9', <path d="M3 8h18M3 12h18M3 16h18M10 16V6l5-1" />],
  ['Найди клавишу', 'Где на клавиатуре эта нота', '#b8237a', <path d="M3 6h18v12H3zM9 6v12M15 6v12M7.5 6v6h3V6M13.5 6v6h3V6" />],
  ['Назови ноту', 'Учим названия нот', '#177a48', <path d="M9 17V5l8 2M9 17a3 2.2 0 1 1-6 0 3 2.2 0 1 1 6 0M18 13v3M18 19.5v.1" />],
  ['Карточки', 'Трудное повторяется чаще', '#7a4a00', <path d="M7 7h13v13H7zM4 17V4h13" />],
  ['Найди пару', 'Соедини ноты и клавиши', '#0b6b76', <path d="M3 5h7v7H3zM14 12h7v7h-7zM10 8.5h7.5V12M14 15.5H6.5V12" />],
  ['Ритм', 'Повтори ритм', '#c02f26', <path d="M8.5 4h7l3.5 16H5zM7 14h10M12 14l5-8" />],
  ['Сольфеджио', 'Послушай и сыграй', '#1b66b5', <path d="M4 10v4h4l5 4V6L8 10zM16 9q2 3 0 6M19 7q3.5 5 0 10" />],
];

export function TrainingsScreen() {
  return (
    <>
      <h1>Тренировки</h1>
      <p>Тренировки ещё готовятся. Вот какие будут:</p>
      <ul className="tiles">
        {TRAININGS.map(([title, about, color, icon]) => <li key={title} style={{ background: color }}><svg viewBox="0 0 24 24" aria-hidden>{icon}</svg><h2>{title}</h2><p>{about}</p></li>)}
      </ul>
    </>
  );
}

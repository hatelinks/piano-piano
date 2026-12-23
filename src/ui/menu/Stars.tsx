const WORDS = ['Ещё не сыграна', 'Одна звезда из трёх', 'Две звезды из трёх', 'Три звезды из трёх'];

export function Stars({ count }: { count: 0 | 1 | 2 | 3 }) {
  return <span className="stars" role="img" aria-label={WORDS[count]}>{[1, 2, 3].map((n) => <span key={n} className={n <= count ? 'on' : ''}>{n <= count ? '★' : '☆'}</span>)}</span>;
}

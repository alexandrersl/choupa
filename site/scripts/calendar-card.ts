/**
 * The calendar card of a team stays open until the visitor uses one of its buttons; after that it is folded to its
 * title on every page, since the subscription is done.
 */
const KEY = 'volley37-agenda';

function subscribed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

/**
 * On a phone, the agenda is almost always the phone's own: one button for it, the others behind « Un autre agenda ».
 * Elsewhere, and without JavaScript, the four buttons.
 */
function phoneAgenda(): 'apple' | 'google' | null {
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return 'apple';
  if (/Android/.test(agent)) return 'google';
  return null;
}

function setUp(card: HTMLDetailsElement): void {
  const agenda = phoneAgenda();
  const main = card.querySelector<HTMLAnchorElement>('[data-agenda-main]');
  const others = card.querySelector<HTMLButtonElement>('[data-agenda-others]');
  if (!agenda || !main || !others) return;
  main.href = main.dataset[agenda]!;
  if (agenda === 'google') main.rel = 'noopener';
  main.hidden = false;
  others.hidden = false;
  card.classList.add('is-phone');
  others.addEventListener('click', () => {
    const open = card.classList.toggle('shows-all');
    others.setAttribute('aria-expanded', String(open));
  });
}

function fold(): void {
  const teams = subscribed();
  for (const card of document.querySelectorAll<HTMLDetailsElement>('[data-calendar-card]:not([data-seen])')) {
    card.dataset.seen = '';
    setUp(card);
    if (teams.includes(card.dataset.calendarCard!)) card.open = false;
  }
}

document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest<HTMLElement>('[data-calendar-card] a');
  const team = link?.closest<HTMLElement>('[data-calendar-card]')?.dataset.calendarCard;
  if (!team) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...subscribed(), team])]));
  } catch {
    // Private browsing: the card simply stays open.
  }
});

fold();
document.addEventListener('volley37:content', fold);

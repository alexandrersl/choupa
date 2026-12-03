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

function fold(): void {
  const teams = subscribed();
  for (const card of document.querySelectorAll<HTMLDetailsElement>('[data-calendar-card]:not([data-seen])')) {
    card.dataset.seen = '';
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

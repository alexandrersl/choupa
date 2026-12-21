import { eveningTitle, parisDay, relativeWhen } from '../lib/dates.ts';

/**
 * Fills `[data-when]` labels (« Ce soir », « Dans 4 jours ») and the title of the home page's evening recap
 * (« La soirée d’hier ») from the visitor's clock, and puts the home page's
 * upcoming matches before the latest results on a match day.
 */
function update(): void {
  const now = new Date();
  for (const label of document.querySelectorAll<HTMLElement>('[data-when]')) {
    const text = relativeWhen(label.dataset.when!, now, label.dataset.whenPending !== 'off');
    label.textContent = text ?? '';
    label.hidden = text === null;
    label.classList.toggle('is-soon', text === 'Ce soir' || text === 'Aujourd’hui');
  }
  for (const title of document.querySelectorAll<HTMLElement>('[data-evening]')) {
    title.textContent = eveningTitle(title.dataset.evening!, parisDay(now));
  }
  const upcoming = document.querySelector<HTMLElement>('[data-home-upcoming]');
  const results = document.querySelector<HTMLElement>('[data-home-results]');
  const firstDay = upcoming?.querySelector<HTMLElement>('[data-day]')?.dataset.day;
  if (upcoming && results && firstDay === parisDay(now) && upcoming.nextElementSibling !== results) {
    results.before(upcoming);
  }
}

update();
document.addEventListener('volley37:content', update);

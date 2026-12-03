/// <reference lib="dom" />
/**
 * Followed team, kept in the browser (localStorage). The home page shows its block and it is
 * highlighted in standings, match lists and the clubs page. It is chosen from the team picker
 * (dialog) or the button of a team page. Without JavaScript nothing changes and
 * the "choose my team" links lead to the clubs page.
 */
import { followedTeam } from '../lib/followed.ts';

const KEY = 'volley37-team';

/** Pool and club of each team of the current season, written in every page by the team picker. */
const teamIndex: Record<string, [string, string]> = JSON.parse(
  document.querySelector('script[data-team-index]')?.textContent || '{}',
);

function stored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function read(): string | null {
  const teamId = followedTeam(stored(), teamIndex);
  if (teamId !== stored()) write(teamId);
  return teamId;
}

function write(teamId: string | null): void {
  try {
    if (teamId) localStorage.setItem(KEY, teamId);
    else localStorage.removeItem(KEY);
  } catch {
    // Private browsing: the choice lasts for this page only.
  }
}

/** Puts an element before its first sibling of the same kind, so that a heading above them stays in place. */
function moveFirst(element: HTMLElement, key: string): void {
  const parent = element.parentElement;
  const first = parent ? [...parent.children].find((child) => child instanceof HTMLElement && key in child.dataset) : undefined;
  if (parent && first && first !== element) parent.insertBefore(element, first);
}

/**
 * Marks the followed team, its pool and its club. Not in archived seasons: a team of the same name
 * in an earlier season is not necessarily the same team, and pools change every season.
 */
function highlight(followed: string | null): void {
  const teamId = 'archive' in document.documentElement.dataset ? null : followed;
  for (const el of document.querySelectorAll<HTMLElement>('.is-mine')) el.classList.remove('is-mine');
  if (teamId) {
    for (const el of document.querySelectorAll<HTMLElement>('[data-team], [data-teams]')) {
      const ids = (el.dataset.teams ?? el.dataset.team ?? '').split(' ');
      if (ids.includes(teamId)) el.classList.add('is-mine');
    }
  }

  // The followed team's pool and club are marked ("Ma poule", "Mon club") and, in lists, moved first.
  // Elements with data-keep-place (titles, the A-F switch) are only marked.
  const [pool, club] = (teamId && teamIndex[teamId]) || [];
  const mark = (selector: string, value: string | undefined, key: 'poolGroup' | 'clubGroup', className: string): void => {
    for (const group of document.querySelectorAll<HTMLElement>(selector)) {
      const mine = value !== undefined && group.dataset[key] === value;
      group.classList.toggle(className, mine);
      if (mine && !('keepPlace' in group.dataset)) {
        moveFirst(group, key);
        const town = group.parentElement?.closest<HTMLElement>('[data-town-group]');
        if (town) moveFirst(town, 'townGroup');
      }
    }
  };
  mark('[data-pool-group]', pool, 'poolGroup', 'is-my-pool');
  mark('[data-club-group]', club, 'clubGroup', 'is-my-club');
}

/**
 * The home page loads the "my team" block of the followed team (one static file per team). A team
 * without a block (404) is forgotten and the general home page comes back.
 */
async function loadMyTeam(slot: HTMLElement, teamId: string): Promise<void> {
  if (slot.dataset.loaded === teamId) return;
  slot.dataset.loaded = teamId;
  try {
    const response = await fetch(`${slot.dataset.src}${encodeURIComponent(teamId)}/`);
    if (slot.dataset.loaded !== teamId) return;
    if (response.status === 404) {
      choose(null);
      return;
    }
    if (!response.ok) throw new Error(String(response.status));
    const html = await response.text();
    if (slot.dataset.loaded !== teamId) return;
    slot.innerHTML = html;
    document.dispatchEvent(new Event('volley37:content'));
  } catch {
    if (slot.dataset.loaded !== teamId) return;
    slot.dataset.loaded = '';
    slot.innerHTML =
      '<p class="mine-loading">Impossible d’afficher votre équipe pour le moment. <a href="">Réessayer</a> · ' +
      '<button type="button" class="link-button" data-open-picker>Changer d’équipe</button></p>';
  }
  highlight(teamId);
}

function render(teamId: string | null): void {
  highlight(teamId);
  if (teamId) document.documentElement.dataset.hasTeam = '';
  else delete document.documentElement.dataset.hasTeam;

  for (const slot of document.querySelectorAll<HTMLElement>('[data-my-team-slot]')) {
    if (teamId) void loadMyTeam(slot, teamId);
    else {
      slot.dataset.loaded = '';
      slot.replaceChildren();
    }
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-follow]')) {
    const followed = button.dataset.follow === teamId;
    button.setAttribute('aria-pressed', String(followed));
    const label = button.querySelector<HTMLElement>('[data-follow-label]');
    if (label) label.textContent = followed ? 'Mon équipe' : 'Choisir comme mon équipe';
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-pick]')) {
    if (button.dataset.pick) button.setAttribute('aria-pressed', String(button.dataset.pick === teamId));
  }
  for (const foot of document.querySelectorAll<HTMLElement>('[data-picker-unfollow]')) foot.hidden = !teamId;
}

function choose(teamId: string | null): void {
  write(teamId);
  render(teamId);
}

const picker = document.querySelector<HTMLDialogElement>('dialog[data-team-picker]');
const search = picker?.querySelector<HTMLInputElement>('[data-picker-search]');

const comparable = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

function filter(query: string): void {
  if (!picker) return;
  const words = comparable(query).split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const club of picker.querySelectorAll<HTMLElement>('[data-picker-club]')) {
    let visible = 0;
    for (const item of club.querySelectorAll<HTMLElement>('li[data-search]')) {
      const match = words.every((word) => (item.dataset.search ?? '').includes(word));
      item.hidden = !match;
      if (match) visible += 1;
    }
    club.hidden = visible === 0;
    shown += visible;
  }
  const empty = picker.querySelector<HTMLElement>('[data-picker-empty]');
  if (empty) empty.hidden = shown > 0;
}

let listLoaded: Promise<void> | null = null;

/** Loads the teams of the picker once; a failure is shown in the picker and retried at the next opening. */
function loadList(): Promise<void> {
  const list = picker?.querySelector<HTMLElement>('[data-picker-list]');
  const status = picker?.querySelector<HTMLElement>('[data-picker-status]');
  if (!list?.dataset.src || !status) return Promise.resolve();
  listLoaded ??= fetch(list.dataset.src)
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.text();
    })
    .then((html) => {
      status.insertAdjacentHTML('beforebegin', html);
      status.remove();
      render(read());
    })
    .catch(() => {
      status.textContent = 'Impossible de charger la liste des équipes. Vérifiez la connexion et réessayez.';
      listLoaded = null;
    });
  return listLoaded;
}

async function openPicker(): Promise<void> {
  if (!picker) return;
  if (!picker.open) picker.showModal();
  await loadList();
  if (search) search.value = '';
  filter('');
  const current = picker.querySelector<HTMLElement>('button[data-pick][aria-pressed="true"]');
  current?.scrollIntoView({ block: 'center' });
  // On phones, focusing the search field would open the keyboard over the list.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) search?.focus();
  else picker.focus();
}

search?.addEventListener('input', () => filter(search.value));

document.addEventListener('click', (event) => {
  const target = event.target as Element;
  const opener = target.closest('[data-open-picker]');
  if (opener && picker) {
    event.preventDefault();
    void openPicker();
    return;
  }
  const pick = target.closest<HTMLButtonElement>('button[data-pick]');
  if (pick) {
    choose(pick.dataset.pick || null);
    picker?.close();
    if (document.querySelector('[data-my-team-slot]')) window.scrollTo({ top: 0 });
    return;
  }
  const follow = target.closest<HTMLButtonElement>('button[data-follow]');
  if (follow) {
    const teamId = follow.dataset.follow ?? null;
    choose(read() === teamId ? null : teamId);
    return;
  }
  if (target.closest('[data-close-picker]') || target === picker) picker?.close();
});

for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-follow]')) button.hidden = false;
// Content added to a page after it loaded, such as a week of the matches page.
document.addEventListener('volley37:content', () => highlight(read()));
render(read());

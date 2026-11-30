/// <reference lib="dom" />
/**
 * Followed team, kept in the browser (localStorage). The home page shows its block and it is
 * highlighted in standings and match lists. It is chosen from the team picker (dialog), the
 * stars of the clubs page or the button of a team page. Without JavaScript nothing changes and
 * the "choose my team" links lead to the clubs page.
 */
const KEY = 'volley37-team';

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function write(teamId: string | null): void {
  try {
    if (teamId) localStorage.setItem(KEY, teamId);
    else localStorage.removeItem(KEY);
  } catch {
    // Private browsing: the choice lasts for this page only.
  }
}

function highlight(teamId: string | null): void {
  for (const el of document.querySelectorAll<HTMLElement>('.is-mine')) el.classList.remove('is-mine');
  if (teamId) {
    for (const el of document.querySelectorAll<HTMLElement>('[data-team], [data-teams]')) {
      const ids = (el.dataset.teams ?? el.dataset.team ?? '').split(' ');
      if (ids.includes(teamId)) el.classList.add('is-mine');
    }
  }

  // Lists grouped by pool (the matches page) show the followed team's pool first.
  const pool = teamId ? document.querySelector<HTMLElement>(`button[data-pick="${CSS.escape(teamId)}"]`)?.dataset.pool : undefined;
  for (const group of document.querySelectorAll<HTMLElement>('[data-pool-group]')) {
    const mine = group.dataset.poolGroup === pool;
    group.classList.toggle('is-my-pool', mine);
    if (mine) group.parentElement?.prepend(group);
  }
}

/** The home page loads the "my team" block of the followed team (one static file per team). */
async function loadMyTeam(slot: HTMLElement, teamId: string): Promise<void> {
  if (slot.dataset.loaded === teamId) return;
  slot.dataset.loaded = teamId;
  try {
    const response = await fetch(`${slot.dataset.src}${encodeURIComponent(teamId)}/`);
    if (!response.ok) throw new Error(String(response.status));
    const html = await response.text();
    if (slot.dataset.loaded !== teamId) return;
    slot.innerHTML = html;
  } catch {
    slot.dataset.loaded = '';
    slot.innerHTML = '<p class="mine-loading">Impossible d’afficher votre équipe pour le moment. <a href="">Réessayer</a></p>';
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

function openPicker(): void {
  if (!picker) return;
  if (search) search.value = '';
  filter('');
  picker.showModal();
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
    openPicker();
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
render(read());

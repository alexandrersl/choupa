/// <reference lib="dom" />
/**
 * Followed team, kept in the browser (localStorage). It is shown first on the home page
 * and highlighted in standings and match lists. Without JavaScript nothing changes.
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

function render(teamId: string | null): void {
  for (const el of document.querySelectorAll<HTMLElement>('.is-mine')) el.classList.remove('is-mine');
  if (teamId) {
    for (const el of document.querySelectorAll<HTMLElement>('[data-team], [data-teams]')) {
      const ids = (el.dataset.teams ?? el.dataset.team ?? '').split(' ');
      if (ids.includes(teamId)) el.classList.add('is-mine');
    }
  }

  for (const slot of document.querySelectorAll<HTMLElement>('[data-my-team-slot]')) {
    const template = teamId ? document.querySelector<HTMLTemplateElement>(`template[data-my-team="${CSS.escape(teamId)}"]`) : null;
    slot.replaceChildren(...(template ? [template.content.cloneNode(true)] : []));
    slot.hidden = !template;
    for (const empty of document.querySelectorAll<HTMLElement>('[data-my-team-empty]')) empty.hidden = Boolean(template);
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-follow]')) {
    const followed = button.dataset.follow === teamId;
    button.setAttribute('aria-pressed', String(followed));
    const label = button.querySelector<HTMLElement>('[data-follow-label]');
    if (label) label.textContent = followed ? 'Équipe suivie' : 'Suivre cette équipe';
  }
}

for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-follow]')) {
  button.hidden = false;
  button.addEventListener('click', () => {
    const teamId = button.dataset.follow ?? null;
    const next = read() === teamId ? null : teamId;
    write(next);
    render(next);
  });
}

render(read());

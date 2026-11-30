/// <reference lib="dom" />
/**
 * Light / dark / system theme. The choice is kept in the browser (localStorage) and applied
 * before the first paint by the inline script of the layout; "system" follows the device.
 */
type Choice = 'light' | 'dark' | 'system';

const KEY = 'volley37-theme';
const BAR_COLORS = { light: '#f6f6f7', dark: '#000000' };
const root = document.documentElement;
const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];

function apply(choice: Choice): void {
  if (choice === 'system') {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = choice;
  }
  for (const meta of metas) {
    const own = meta.media.includes('dark') ? BAR_COLORS.dark : BAR_COLORS.light;
    meta.content = choice === 'system' ? own : BAR_COLORS[choice];
  }
}

function stored(): Choice {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

const LABELS: Record<Choice, string> = { system: 'appareil', light: 'clair', dark: 'sombre' };
const CYCLE: Choice[] = ['system', 'light', 'dark'];
let current = stored();

function save(choice: Choice): void {
  try {
    if (choice === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Private browsing: the choice lasts for this page only.
  }
}

/** Applies a choice and shows it in both controls: the three-option switch and the one-button cycle. */
function choose(choice: Choice, persist: boolean): void {
  current = choice;
  apply(choice);
  if (persist) save(choice);
  for (const input of document.querySelectorAll<HTMLInputElement>('[data-theme-switch] input[name="theme"]')) {
    input.checked = input.value === choice;
  }
  const next = CYCLE[(CYCLE.indexOf(choice) + 1) % CYCLE.length]!;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme-cycle]')) {
    button.dataset.choice = choice;
    button.setAttribute('aria-label', `Thème : ${LABELS[choice]}. Passer au thème ${LABELS[next]}`);
    button.title = `Thème : ${LABELS[choice]}`;
  }
}

for (const form of document.querySelectorAll<HTMLFieldSetElement>('[data-theme-switch]')) {
  form.hidden = false;
  for (const input of form.querySelectorAll<HTMLInputElement>('input[name="theme"]')) {
    input.addEventListener('change', () => choose(input.value as Choice, true));
  }
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme-cycle]')) {
  button.hidden = false;
  button.addEventListener('click', () => choose(CYCLE[(CYCLE.indexOf(current) + 1) % CYCLE.length]!, true));
}

choose(current, false);

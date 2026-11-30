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

const current = stored();
apply(current);

for (const form of document.querySelectorAll<HTMLFieldSetElement>('[data-theme-switch]')) {
  form.hidden = false;
  for (const input of form.querySelectorAll<HTMLInputElement>('input[name="theme"]')) {
    input.checked = input.value === current;
    input.addEventListener('change', () => {
      const choice = input.value as Choice;
      apply(choice);
      try {
        if (choice === 'system') localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, choice);
      } catch {
        // Private browsing: the choice lasts for this page only.
      }
    });
  }
}

/// <reference lib="dom" />
/**
 * Share menus (details.share-menu): on phones and wherever the browser has a share sheet, the button opens it
 * (every installed messaging app); elsewhere the menu of links stays, with a "copy the link" entry.
 */
const canShare = typeof navigator.share === 'function';

for (const menu of document.querySelectorAll<HTMLDetailsElement>('details.share-menu')) {
  const { shareUrl: url = location.href, shareTitle: title = document.title, shareText: text = '' } = menu.dataset;

  if (canShare) {
    menu.querySelector('summary')!.addEventListener('click', (event) => {
      event.preventDefault();
      navigator.share({ title, text, url }).catch(() => {
        // Closed by the visitor.
      });
    });
  }

  const copy = menu.querySelector<HTMLElement>('[data-copy]');
  const button = copy?.querySelector('button');
  const label = button?.querySelector('span');
  if (copy && button && label && navigator.clipboard) {
    copy.hidden = false;
    button.addEventListener('click', async () => {
      const text = label.textContent;
      try {
        await navigator.clipboard.writeText(url);
        label.textContent = 'Lien copié';
      } catch {
        label.textContent = 'Copie impossible';
      }
      setTimeout(() => {
        label.textContent = text;
        menu.open = false;
      }, 1200);
    });
  }
}

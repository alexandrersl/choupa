import { load } from 'cheerio';
import { StructureError } from './model.ts';

export interface ArchivePool {
  season: number;
  /** Pool number in the address (1 for A, 2 for B…). */
  number: number;
  url: string;
}

/** Archived pools listed in the menu of the source site's home page (?page_id=46&saison=…&poule=…). */
export function parseArchiveMenu(homeHtml: string, sourceUrl: string): ArchivePool[] {
  const $ = load(homeHtml);
  const pools = new Map<string, ArchivePool>();
  for (const link of $('a[href*="page_id=46"]').toArray()) {
    const href = $(link).attr('href') ?? '';
    const match = /[?&]page_id=46&(?:amp;)?saison=(\d{4})&(?:amp;)?poule=(\d+)/.exec(href);
    if (!match) continue;
    const season = Number(match[1]);
    const number = Number(match[2]);
    pools.set(`${season}-${number}`, { season, number, url: `${sourceUrl}?page_id=46&saison=${season}&poule=${number}` });
  }
  if (pools.size === 0) {
    throw new StructureError('Accueil : aucun lien vers les archives de poules');
  }
  return [...pools.values()].sort((a, b) => a.season - b.season || a.number - b.number);
}

/**
 * Archived pools still to collect: those of seasons without a folder in `data/`. A season already in
 * `data/` is only collected again with `force`: archive pages do not say who took a postponement and
 * no longer show original dates, so rewriting the season that just ended would lose them.
 */
export function pendingArchives(archives: ArchivePool[], seasonsInData: ReadonlySet<number>, force: boolean): ArchivePool[] {
  return force ? archives : archives.filter((archive) => !seasonsInData.has(archive.season));
}

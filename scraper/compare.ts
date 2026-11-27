import type { StandingRow } from '../core/standings.ts';
import type { SiteStandingRow } from './model.ts';

const COMPARED = ['rank', 'points', 'played', 'won', 'lost', 'setsWon', 'setsLost', 'pointsWon', 'pointsLost', 'ratioRank'] as const;

/** Differences between our standings and the site's, one readable line each. Empty when identical. */
export function compareWithSite(computed: StandingRow[], site: SiteStandingRow[]): string[] {
  const differences: string[] = [];
  const siteByName = new Map(site.map((row) => [row.name, row]));
  for (const row of computed) {
    const theirs = siteByName.get(row.name);
    if (!theirs) {
      differences.push(`${row.name} : absente du classement du site`);
      continue;
    }
    for (const field of COMPARED) {
      if (row[field] !== theirs[field]) {
        differences.push(`${row.name} : ${field} = ${row[field]} recalculé, ${theirs[field]} sur le site`);
      }
    }
  }
  for (const theirs of site) {
    if (!computed.some((row) => row.name === theirs.name)) {
      differences.push(`${theirs.name} : présente sur le site, absente de nos équipes`);
    }
  }
  return differences;
}

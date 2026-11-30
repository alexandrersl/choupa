import type { StandingRow } from '../core/standings.ts';
import type { SiteStandingRow } from './model.ts';

const COMPARED = ['rank', 'points', 'played', 'won', 'lost', 'setsWon', 'setsLost', 'pointsWon', 'pointsLost'] as const;

export interface Comparison {
  /** Real differences: the collection must stop. One readable line each. */
  differences: string[];
  /** Order of the average ranking among teams tied on its known criteria, which may differ from the site. */
  warnings: string[];
}

/** Points per match and set difference per match: the only average criteria known for sure. */
const averageKey = (row: StandingRow): string =>
  row.played === 0 ? 'none' : `${row.points / row.played}|${(row.setsWon - row.setsLost) / row.played}`;

/**
 * Compares our standings with the site's. The average ranking only has to match up to ties on
 * points and set difference per match: how the site breaks such ties is unknown (ROADMAP.md),
 * so a different order inside a tie is a warning, not a difference.
 */
export function compareWithSite(computed: StandingRow[], site: SiteStandingRow[]): Comparison {
  const differences: string[] = [];
  const warnings: string[] = [];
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

  const tiedGroups = new Map<string, StandingRow[]>();
  for (const row of computed) {
    tiedGroups.set(averageKey(row), [...(tiedGroups.get(averageKey(row)) ?? []), row]);
  }
  for (const group of tiedGroups.values()) {
    const ours = group.map((row) => row.ratioRank).sort((a, b) => a - b);
    const theirs = group.map((row) => siteByName.get(row.name)?.ratioRank ?? -1).sort((a, b) => a - b);
    if (ours.join() !== theirs.join()) {
      for (const row of group) {
        differences.push(`${row.name} : ratioRank = ${row.ratioRank} recalculé, ${siteByName.get(row.name)?.ratioRank} sur le site`);
      }
    } else if (group.some((row) => row.ratioRank !== siteByName.get(row.name)?.ratioRank)) {
      const names = group.map((row) => row.name).join(', ');
      warnings.push(`égalité à la moyenne entre ${names} : le site les départage autrement (règle inconnue)`);
    }
  }
  return { differences, warnings };
}

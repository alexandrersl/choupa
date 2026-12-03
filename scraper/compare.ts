import type { StandingRow } from '../core/standings.ts';
import type { SiteStandingRow } from './model.ts';

const COMPARED = ['points', 'played', 'won', 'lost', 'setsWon', 'setsLost', 'pointsWon', 'pointsLost'] as const;

export interface Comparison {
  /** Real differences: the collection must stop. One readable line each. */
  differences: string[];
  /** Order of teams tied on every known criterion, which may differ from the site. */
  warnings: string[];
}

/** Every criterion of the points ranking: teams equal on all of them, e.g. before the first result, are fully tied. */
const pointsKey = (row: StandingRow): string =>
  `${row.points}|${row.won}|${row.setsWon - row.setsLost}|${row.pointsWon - row.pointsLost}`;

/** Points per match and set difference per match: the only average criteria known for sure. */
const averageKey = (row: StandingRow): string =>
  row.played === 0 ? 'none' : `${row.points / row.played}|${(row.setsWon - row.setsLost) / row.played}`;

/**
 * Compares our standings with the site's. How the site orders teams tied on every known criterion
 * is unknown (ROADMAP.md): for both rankings, a different order inside such a tie is a warning, not a
 * difference, as long as the tied teams hold the same places.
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

  const compareTies = (field: 'rank' | 'ratioRank', key: (row: StandingRow) => string, tie: string): void => {
    const groups = new Map<string, StandingRow[]>();
    for (const row of computed) groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
    for (const group of groups.values()) {
      const ours = group.map((row) => row[field]).sort((a, b) => a - b);
      const theirs = group.map((row) => siteByName.get(row.name)?.[field] ?? -1).sort((a, b) => a - b);
      if (ours.join() !== theirs.join()) {
        for (const row of group) {
          differences.push(`${row.name} : ${field} = ${row[field]} recalculé, ${siteByName.get(row.name)?.[field]} sur le site`);
        }
      } else if (group.some((row) => row[field] !== siteByName.get(row.name)?.[field])) {
        warnings.push(`${tie} entre ${group.map((row) => row.name).join(', ')} : le site les départage autrement (règle inconnue)`);
      }
    }
  };
  compareTies('rank', pointsKey, 'égalité parfaite aux points');
  compareTies('ratioRank', averageKey, 'égalité à la moyenne');
  return { differences, warnings };
}

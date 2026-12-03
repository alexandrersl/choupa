import type { Team } from '../../core/model.ts';

/** Hues spread around the colour wheel, so that neighbouring clubs rarely look alike. */
const HUES = [215, 0, 150, 28, 270, 190, 330, 245, 95, 45, 300];

/** Hue of a club's badge, derived from its name so that it never changes. */
export function clubHue(club: string): number {
  let hash = 0;
  for (const char of club) {
    hash = (hash * 31 + char.codePointAt(0)!) % 1_000_003;
  }
  return HUES[hash % HUES.length]!;
}

/** Name shown for a team: the source adds a federation number to some names, « Volley Azay Club 1 (2058) ». */
export const displayName = (name: string): string => name.replace(/\s*\([^()]*\)$/, '');

const GENERIC_WORDS = new Set(['VB', 'Volley', 'Club']);
const initialOf = (club: string): string => club.charAt(0).toUpperCase();

/** Letters of the part of a club name that tells it apart: « AS Luynes » gives Luynes, « SAS VB » gives SAS. */
function distinctiveLetters(club: string): string {
  let words = club.split(/\s+/).filter((word) => !GENERIC_WORDS.has(word));
  if (words.length === 0) words = club.split(/\s+/);
  if (words.length > 1 && /^[A-Z]{2,4}$/.test(words[0]!)) words = words.slice(1);
  return words.join('').replace(/[^\p{L}]/gu, '');
}

const isAcronym = (club: string): boolean => /^[A-Z]{2,}$/.test(distinctiveLetters(club));

/** Two-letter codes for a club, best first: « AS Luynes » gives Lu. */
function twoLetterCodes(club: string): string[] {
  const letters = [...distinctiveLetters(club)];
  const first = letters[0]!.toUpperCase();
  if (isAcronym(club)) {
    // Acronyms mostly start with AS or US: their third letter tells them apart.
    return [...new Set([...letters.slice(2), letters[1]!].filter(Boolean).map((l) => first + l))];
  }
  return [...new Set(letters.slice(1).map((l) => first + l.toLowerCase()))];
}

/**
 * Badge code of every club of a season. A club keeps its initial unless a club with the same initial plays in one of
 * its pools; those clubs then take two letters of the word that tells them apart (Lu for AS Luynes, Am for Amboise
 * VB), except a lone acronym among them, which keeps the initial (ESO stays E beside Es for Esvres VB). Codes are
 * the same in every pool of the season and never repeat within a pool.
 */
export function clubCodes(pools: { teams: Team[] }[]): Map<string, string> {
  const clubsOf = pools.map((pool) => [...new Set(pool.teams.map((team) => team.club))]);
  const clubs = [...new Set(clubsOf.flat())].sort();
  const code = new Map(clubs.map((club) => [club, initialOf(club)]));
  const clashing = (): Set<string> => {
    const found = new Set<string>();
    for (const poolClubs of clubsOf) {
      const byCode = new Map<string, string[]>();
      for (const club of poolClubs) {
        const key = code.get(club)!.toLowerCase();
        byCode.set(key, [...(byCode.get(key) ?? []), club]);
      }
      for (const group of byCode.values()) if (group.length > 1) group.forEach((club) => found.add(club));
    }
    return found;
  };
  const shared = clashing();
  const step = new Map<string, number>();
  for (const club of shared) {
    const sameInitial = [...shared].filter((other) => initialOf(other) === initialOf(club));
    const acronyms = sameInitial.filter((other) => isAcronym(other));
    if (acronyms.length === 1 && acronyms[0] === club) continue;
    step.set(club, 0);
    code.set(club, twoLetterCodes(club)[0] ?? initialOf(club));
  }
  for (let round = 0; round < 20; round++) {
    const clash = [...clashing()].filter((club) => step.has(club));
    if (clash.length === 0) break;
    for (const club of clash) {
      const codes = twoLetterCodes(club);
      const next = Math.min(step.get(club)! + 1, codes.length - 1);
      step.set(club, next);
      code.set(club, codes[next] ?? initialOf(club));
    }
  }
  return code;
}

const seasonCodes = new WeakMap<Team, string>();
const clubCodesBySeason = new Map<number, Map<string, string>>();

/** Records the badge codes of a season's teams (see `clubCodes`); called once per season when it is built. */
export function registerBadges(pools: { season?: number; teams: Team[] }[]): void {
  const codes = clubCodes(pools);
  const season = pools[0]?.season;
  if (season !== undefined) clubCodesBySeason.set(season, codes);
  for (const pool of pools) for (const team of pool.teams) seasonCodes.set(team, codes.get(team.club)!);
}

/** Badge code of a club in a season: the one its teams show. */
export const clubCode = (season: number, club: string): string => clubCodesBySeason.get(season)?.get(club) ?? initialOf(club);

/** Short label of a team badge: the club code and the team number, e.g. "R4" for RS Saint-Cyr 4. */
export function badgeLabel(team: Team): string {
  const code = seasonCodes.get(team) ?? initialOf(team.club);
  const number = /(\d+)(?:\s*\([^()]*\))?$/.exec(team.name)?.[1];
  return number ? `${code}${number}` : code;
}

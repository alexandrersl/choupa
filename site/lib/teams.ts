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

/** Short label of a team badge: the club initial and the team number, e.g. "R4" for RS Saint-Cyr 4. */
export function badgeLabel(team: Team): string {
  const initial = team.club.charAt(0).toUpperCase();
  const number = /(\d+)(?:\s*\([^()]*\))?$/.exec(team.name)?.[1];
  return number ? `${initial}${number}` : initial;
}

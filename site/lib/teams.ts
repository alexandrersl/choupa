import type { Team } from '../../core/model.ts';

/** Jersey colours, distinct enough to tell clubs apart at a glance, all dark enough for white text. */
const KIT_COLORS = [
  '#1f4fb8', '#c62828', '#2e7d32', '#d84315', '#6a1b9a', '#00838f',
  '#ad1457', '#283593', '#4e7d1f', '#5d4037', '#0277bd',
];

/** Colour of a club's jerseys, derived from its name so that it never changes. */
export function clubColor(club: string): string {
  let hash = 0;
  for (const char of club) {
    hash = (hash * 31 + char.codePointAt(0)!) % 1_000_003;
  }
  return KIT_COLORS[hash % KIT_COLORS.length]!;
}

/** What the jersey badge shows: the team number, or the club initial for a club with a single team. */
export function badgeLabel(team: Team): string {
  const number = /(\d+)(?:\s*\([^()]*\))?$/.exec(team.name)?.[1];
  return number ?? team.club.charAt(0).toUpperCase();
}

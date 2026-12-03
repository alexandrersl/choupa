/**
 * The followed team kept by the browser, if it still plays this season. A team that disappeared (new
 * season, team renamed on the source site) is forgotten: the home page would otherwise stay on an
 * error with no way to choose another team. An empty index (page without it) keeps the stored team.
 */
export function followedTeam(stored: string | null, index: Record<string, unknown>): string | null {
  if (!stored) return null;
  if (Object.keys(index).length === 0) return stored;
  return Object.hasOwn(index, stored) ? stored : null;
}

import type { APIRoute } from 'astro';
import { loadCurrentSeason } from '../../lib/data.ts';
import { matchCard } from '../../lib/share-card.ts';
import { matchImage } from '../../lib/share-image.ts';
import { matchById, venueOf } from '../../lib/views.ts';

export function getStaticPaths() {
  return loadCurrentSeason().pools.flatMap((pool) => pool.matches.map((match) => ({ params: { match: match.id } })));
}

export const GET: APIRoute = async ({ params }) => {
  const season = loadCurrentSeason();
  const { match, pool } = matchById(season, params.match!);
  const teams = new Map(pool.teams.map((t) => [t.id, t]));
  const png = await matchImage(matchCard(match, pool.pool, teams.get(match.home)!, teams.get(match.away)!, venueOf(season, match)));
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};

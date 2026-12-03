import { readFileSync } from 'node:fs';
import type { APIRoute } from 'astro';
import { loadCurrentSeason } from '../../lib/data.ts';
import { cachedImage } from '../../lib/image-cache.ts';
import { matchCard } from '../../lib/share-card.ts';
import { matchImage } from '../../lib/share-image.ts';
import drawing from '../../lib/share-image.ts?raw';
import logo from '../../public/logo.svg?raw';
import { matchById, venueOf } from '../../lib/views.ts';

// Drawing code, logo, and versions of satori, sharp and the fonts: an image is drawn again when one changes.
const DRAWING = [drawing, logo, readFileSync('package-lock.json')];

export function getStaticPaths() {
  return loadCurrentSeason().pools.flatMap((pool) => pool.matches.map((match) => ({ params: { match: match.id } })));
}

export const GET: APIRoute = async ({ params }) => {
  const season = loadCurrentSeason();
  const { match, pool } = matchById(season, params.match!);
  const teams = new Map(pool.teams.map((t) => [t.id, t]));
  const card = matchCard(match, pool.pool, teams.get(match.home)!, teams.get(match.away)!, venueOf(season, match));
  const png = await cachedImage([...DRAWING, JSON.stringify(card)], () => matchImage(card));
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};

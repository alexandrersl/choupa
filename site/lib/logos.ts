import { slugify } from '../../core/slug.ts';

/**
 * Club logos, added by hand: the source site has none (checked 19/12/2026). A file is named after the club's id,
 * `site/assets/logos/rs-saint-cyr.svg` (svg, png or webp); a club without a file keeps its initials.
 */
const files = import.meta.glob<string>('../assets/logos/*.{svg,png,webp}', { eager: true, query: '?url', import: 'default' });

const logos = new Map(
  Object.entries(files).map(([path, url]) => [path.replace(/^.*\//, '').replace(/\.[a-z]+$/, ''), url]),
);

/** URL of a club's logo, or `null` when none was added. */
export const clubLogo = (club: string): string | null => logos.get(slugify(club)) ?? null;

/** Number of a team within its club, shown beside the logo: "4" for RS Saint-Cyr 4. */
export const teamNumber = (name: string): string | null => /(\d+)(?:\s*\([^()]*\))?$/.exec(name)?.[1] ?? null;

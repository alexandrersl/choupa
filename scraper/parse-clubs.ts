import { load } from 'cheerio';
import type { Club, ClubsData, PoolData, Venue, VenuesData } from '../core/model.ts';
import { slugify } from '../core/slug.ts';
import { StructureError } from './model.ts';
import { cleanText } from './text.ts';

export interface TownClubs {
  town: string;
  /** Club names as written on the clubs page, e.g. "Etoile Sportive Oésienne". */
  clubs: string[];
}

/** Clubs page (?page_id=72): towns, each with the clubs listed under it. */
export function parseClubsPage(html: string): TownClubs[] {
  const $ = load(html);
  const block = $('.entry-content div.clubs');
  if (block.length !== 1) {
    throw new StructureError('Page des clubs : bloc « div.clubs » introuvable');
  }
  const towns = block
    .children('h4')
    .toArray()
    .map((h4) => ({
      town: cleanText($(h4).text()),
      clubs: $(h4)
        .next('ul')
        .children('li')
        .toArray()
        .map((li) => cleanText($(li).text())),
    }));
  if (towns.length === 0 || towns.some((t) => !t.town || t.clubs.length === 0)) {
    throw new StructureError('Page des clubs : liste des communes vide ou incomplète');
  }
  return towns;
}

/** Plans page (?page_id=75): town of the hall of each team of the six pools, by team name. */
export function parsePlansPage(html: string): Map<string, string> {
  const $ = load(html);
  const towns = new Map<string, string>();
  const tabs = $('#tabs > div[id^="tabs-"]')
    .toArray()
    .filter((tab) => /^tabs-\d+$/.test($(tab).attr('id') ?? ''));
  if (tabs.length === 0) {
    throw new StructureError('Page des plans : aucun onglet de poule');
  }
  for (const tab of tabs) {
    for (const info of $(tab).find('div.info_plan').toArray()) {
      const team = cleanText($(info).children('strong').text());
      const town = cleanText($(info).children('i').text()).replace(/^\(\s*|\s*\)$/g, '');
      if (!team || !town) {
        throw new StructureError('Page des plans : équipe ou commune manquante dans un bloc « info_plan »');
      }
      towns.set(team, town);
    }
  }
  if (towns.size === 0) {
    throw new StructureError('Page des plans : aucune équipe trouvée');
  }
  return towns;
}

const comparable = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Town and full name of every club of the pools. The plans page gives the towns where a club's
 * teams play; the clubs page decides which of them the club belongs to and how it is spelled
 * (it lists USEAB under Avoine although some of its teams play in Beaumont-en-Véron).
 */
export function buildClubs(pools: PoolData[], townClubs: TownClubs[], teamTowns: Map<string, string>, fetchedAt: string): {
  data: ClubsData;
  warnings: string[];
} {
  const warnings: string[] = [];
  const byClub = new Map<string, string[]>();
  for (const team of pools.flatMap((p) => p.teams)) {
    byClub.set(team.club, [...(byClub.get(team.club) ?? []), team.name]);
  }
  const listedTowns = new Map(townClubs.map((t) => [comparable(t.town), t]));
  const clubsPerTown = new Map<string, string[]>();

  const clubs: Club[] = [...byClub].map(([name, teamNames]) => {
    const candidates = new Map<string, number>();
    for (const teamName of teamNames) {
      const town = teamTowns.get(teamName);
      if (town) candidates.set(town, (candidates.get(town) ?? 0) + 1);
    }
    const ranked = [...candidates].sort((a, b) => b[1] - a[1]).map(([town]) => town);
    const listed = ranked.map((town) => listedTowns.get(comparable(town))).find((t) => t !== undefined);
    const town = listed?.town ?? ranked[0] ?? null;
    if (!listed) {
      warnings.push(
        town ? `${name} : commune « ${town} » absente de la page des clubs` : `${name} : aucune commune trouvée sur la page des plans`,
      );
    }
    if (town) clubsPerTown.set(town, [...(clubsPerTown.get(town) ?? []), name]);
    return { id: slugify(name), name, fullName: null, town };
  });

  // Full names: the only club of a town on both sides, or the same name on both sides.
  for (const club of clubs) {
    const listed = townClubs.find((t) => t.town === club.town);
    if (!listed) continue;
    const ours = clubsPerTown.get(listed.town) ?? [];
    club.fullName =
      listed.clubs.find((full) => comparable(full) === comparable(club.name)) ??
      (ours.length === 1 && listed.clubs.length === 1 ? listed.clubs[0]! : null);
  }

  const seasons = new Set(pools.map((p) => p.season));
  if (seasons.size !== 1) {
    throw new StructureError('Clubs : les poules n’ont pas toutes la même saison');
  }
  return {
    data: { season: pools[0]!.season, fetchedAt, clubs: clubs.sort((a, b) => a.name.localeCompare(b.name, 'fr')) },
    warnings,
  };
}

/**
 * Halls of the plans page (?page_id=75), in every tab (pools, beach volley, other halls):
 * each `a.lk_plan[data-gymnase]` link is followed by its town in brackets.
 */
export function parseVenues(html: string): Venue[] {
  const $ = load(html);
  const venues = new Map<number, Venue>();
  for (const link of $('#tabs a.lk_plan[data-gymnase]').toArray()) {
    const id = Number($(link).attr('data-gymnase'));
    const name = cleanText($(link).text());
    const town = cleanText($(link).nextAll('i, strong').first().text()).replace(/^\(\s*|\s*\)$/g, '');
    if (!Number.isInteger(id) || !name || !town) {
      throw new StructureError(`Page des plans : gymnase incomplet (« ${name || '?'} »)`);
    }
    const known = venues.get(id);
    if (known && (known.name !== name || known.town !== town)) {
      throw new StructureError(`Page des plans : le gymnase ${id} a deux noms ou deux communes`);
    }
    venues.set(id, { id, name, town });
  }
  if (venues.size === 0) {
    throw new StructureError('Page des plans : aucun gymnase trouvé');
  }
  return [...venues.values()].sort((a, b) => a.id - b.id);
}

/** Halls file of the season, with a warning for every hall used by a match but absent from the plans page. */
export function buildVenues(pools: PoolData[], venues: Venue[], fetchedAt: string): { data: VenuesData; warnings: string[] } {
  const known = new Set(venues.map((v) => v.id));
  const missing = new Map<number, string>();
  for (const match of pools.flatMap((p) => p.matches)) {
    if (match.venueId !== null && !known.has(match.venueId)) missing.set(match.venueId, match.venue);
  }
  return {
    data: { season: pools[0]!.season, fetchedAt, venues },
    warnings: [...missing].map(([id, name]) => `gymnase ${id} (« ${name} ») absent de la page des plans : pas d’itinéraire`),
  };
}

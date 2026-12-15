import { load, type CheerioAPI } from 'cheerio';
import type { AnyNode, Element } from 'domhandler';
import type { Leg, Match, MatchStatus, PoolData, Team } from '../core/model.ts';
import { StructureError, type SiteStandingRow } from './model.ts';
import { slugify } from '../core/slug.ts';
import { cleanText, clubOf, parseFrenchDate, parseHour, parisIso } from './text.ts';

export interface ParsedPoolPage {
  data: PoolData;
  siteStandings: SiteStandingRow[];
  /** Contradictions of the page that do not block the collection. */
  warnings: string[];
}

const STATUS_BY_CLASS: Record<string, MatchStatus> = {
  statutA: 'scheduled',
  statutJ: 'played',
  statutV: 'validated',
  statutR: 'postponed',
  statutN: 'missing',
};

interface CalendarEntry {
  leg: Leg;
  round: number;
  home: string;
  away: string;
  dateText: string;
  hourText: string;
  venue: string;
  venueId: number | null;
  starred: boolean;
}

interface ResultEntry {
  leg: Leg;
  round: number;
  home: string;
  away: string;
  dateText: string;
  status: MatchStatus;
  sets: [number, number][];
  score: [number, number] | null;
  forfeit: 'home' | 'away' | 'both' | null;
}

/**
 * Reads a pool page of the source site (current season or archive) into the data model.
 * Throws a StructureError, and returns nothing, as soon as the page differs from
 * what docs/source-structure.md describes.
 */
export function parsePoolPage(html: string, fetchedAt: string): ParsedPoolPage {
  const $ = load(html);

  const poolTitle = cleanText(single($, 'table#classement thead th.titre').text());
  const poolMatch = /^Poule ([A-Z])$/.exec(poolTitle);
  if (!poolMatch) {
    throw new StructureError(`Titre de poule inattendu : « ${poolTitle} »`);
  }
  const pool = poolMatch[1]!;
  const season = readSeason($);

  const teams = readTeams($);
  const idByName = new Map(teams.map((team) => [team.name, team.id]));
  const teamId = (name: string, where: string): string => {
    const id = idByName.get(name);
    if (id === undefined) {
      throw new StructureError(`Équipe inconnue « ${name} » dans ${where}`);
    }
    return id;
  };

  const calendar = readCalendar($);
  const results = readResults($);
  const claims = readPostponementClaims($);

  const calendarByKey = new Map(calendar.map((entry) => [matchKey(entry), entry]));
  if (calendarByKey.size !== calendar.length) {
    throw new StructureError('Calendrier : un match apparaît deux fois');
  }
  if (results.length !== calendar.length) {
    throw new StructureError(`${calendar.length} matchs au calendrier mais ${results.length} dans l'onglet Matchs`);
  }

  const matches: Match[] = results.map((result) => {
    const key = matchKey(result);
    const entry = calendarByKey.get(key);
    if (!entry) {
      throw new StructureError(`Match sans équivalent au calendrier : ${key}`);
    }
    if (entry.dateText !== result.dateText) {
      throw new StructureError(`Dates différentes entre calendrier et résultats pour ${key}`);
    }
    const home = teamId(result.home, key);
    const away = teamId(result.away, key);
    const isPostponed = result.status === 'postponed' || entry.starred;
    return {
      id: `${season}-${pool}-${result.leg}${result.round}-${home}-${away}`,
      leg: result.leg,
      round: result.round,
      date: parisIso(parseFrenchDate(entry.dateText), parseHour(entry.hourText).hour, parseHour(entry.hourText).minute),
      home,
      away,
      venue: entry.venue,
      venueId: entry.venueId,
      status: result.status,
      sets: result.sets,
      score: result.score,
      postponed: isPostponed ? { rescheduled: entry.starred, requestedBy: null } : null,
      forfeit: result.forfeit,
    };
  });

  const warnings: string[] = [];
  for (const claim of claims) {
    const team = teamId(claim.teamName, 'les reports');
    const where = `Report de ${claim.teamName} sur la journée ${claim.round}${claim.leg}`;
    const candidates = matches.filter(
      (m) => m.leg === claim.leg && m.round === claim.round && (m.home === team || m.away === team),
    );
    const target = candidates[0];
    if (candidates.length !== 1 || !target) {
      throw new StructureError(`${where} : ${candidates.length} match(s) de l'équipe dans cette journée, 1 attendu`);
    }
    // Seen on 14/12/2026: the claim alone does not say that the match is postponed, its own status is kept.
    if (!target.postponed) {
      warnings.push(`${where} : le match n'est pas marqué comme reporté (${target.id}), gardé tel qu'affiché`);
      continue;
    }
    target.postponed.requestedBy = team;
  }

  checkRoundRobin(teams, matches);

  return {
    data: { season, pool, fetchedAt, teams, matches },
    siteStandings: readSiteStandings($),
    warnings,
  };
}

function single($: CheerioAPI, selector: string) {
  const found = $(selector);
  if (found.length !== 1) {
    throw new StructureError(`« ${selector} » trouvé ${found.length} fois, 1 attendu`);
  }
  return found;
}

function cellsOf($: CheerioAPI, row: AnyNode): Element[] {
  return $(row).children('td').toArray();
}

function cellText($: CheerioAPI, cell: Element | undefined): string {
  return cell ? cleanText($(cell).text()) : '';
}

function toInt(text: string, what: string): number {
  if (!/^-?\d+$/.test(text)) {
    throw new StructureError(`${what} : nombre attendu, « ${text} » trouvé`);
  }
  return Number(text);
}

function matchKey(m: { leg: Leg; round: number; home: string; away: string }): string {
  return `J${m.round}${m.leg} ${m.home} - ${m.away}`;
}

function parseRoundId(id: string | undefined, prefix: string): { leg: Leg; round: number } {
  const match = new RegExp(`^${prefix}J(\\d+)([AR])$`).exec(id ?? '');
  if (!match) {
    throw new StructureError(`Identifiant de journée inattendu : « ${id} »`);
  }
  return { round: Number(match[1]), leg: match[2] as Leg };
}

function readSeason($: CheerioAPI): number {
  const seasons = new Set($('#tab_poule a[data-saison]').map((_, a) => $(a).attr('data-saison')).get());
  const [season] = seasons;
  if (seasons.size !== 1 || season === undefined || !/^\d{4}$/.test(season)) {
    throw new StructureError(`Saison introuvable ou ambiguë : ${[...seasons].join(', ') || 'aucune'}`);
  }
  return Number(season);
}

function readTeams($: CheerioAPI): Team[] {
  const rows = single($, '#tabs-infos table#tab_poule').find('tr').toArray();
  if (rows.length === 0) {
    throw new StructureError('Aucune équipe dans l’onglet Informations');
  }
  const teams = rows.map((row) => {
    const name = cellText($, cellsOf($, row)[1]);
    if (!name) {
      throw new StructureError('Nom d’équipe vide dans l’onglet Informations');
    }
    return { id: slugify(name), name, club: clubOf(name) };
  });
  if (new Set(teams.map((t) => t.id)).size !== teams.length) {
    throw new StructureError('Deux équipes ont le même identifiant');
  }
  return teams;
}

function readCalendar($: CheerioAPI): CalendarEntry[] {
  const tab = single($, '#tabs-calendrier');
  const rounds = tab.find('div[id^="sstabs-cal-J"]').toArray();
  if (rounds.length === 0) {
    throw new StructureError('Aucune journée dans le calendrier');
  }
  const entries: CalendarEntry[] = [];
  for (const roundDiv of rounds) {
    const { leg, round } = parseRoundId($(roundDiv).attr('id'), 'sstabs-cal-');
    for (const row of $(roundDiv).find('table.tableCalendrier > tbody > tr').toArray()) {
      const cells = cellsOf($, row);
      if (cells.length !== 7) {
        throw new StructureError(`Calendrier J${round}${leg} : ${cells.length} cellules par ligne, 7 attendues`);
      }
      const home = cellText($, cells[1]);
      const away = cellText($, cells[2]);
      if (away === 'Exempt') {
        continue;
      }
      const rawDate = cellText($, cells[3]);
      entries.push({
        leg,
        round,
        home,
        away,
        dateText: rawDate.replace(/\s*\*$/, ''),
        hourText: cellText($, cells[4]),
        venue: cellText($, cells[5]),
        venueId: readVenueId($(cells[5]).find('a[data-gymnase]').attr('data-gymnase')),
        starred: rawDate.endsWith('*'),
      });
    }
  }
  return entries;
}

function readVenueId(value: string | undefined): number | null {
  if (value === undefined) return null;
  if (!/^\d+$/.test(value)) {
    throw new StructureError(`Identifiant de gymnase inattendu : « ${value} »`);
  }
  return Number(value);
}

function readSetCells($: CheerioAPI, row: AnyNode): (number | null)[] {
  return $(row)
    .children('td.set')
    .not('.score, .nbPts, .pts')
    .toArray()
    .map((td) => {
      const text = cleanText($(td).text());
      return text === '' ? null : toInt(text, 'Score d’un set');
    });
}

function readResults($: CheerioAPI): ResultEntry[] {
  const tab = single($, '#tabs-scores');
  const rounds = tab.find('div[id^="sstabs-sco-J"]').toArray();
  const results: ResultEntry[] = [];
  for (const roundDiv of rounds) {
    const { leg, round } = parseRoundId($(roundDiv).attr('id'), 'sstabs-sco-');
    const rows = $(roundDiv).find('table.tableMatch > tbody > tr').toArray();
    rows.forEach((row, index) => {
      const dateCell = $(row).children('td.eso-date');
      if (dateCell.length === 0) {
        return;
      }
      const where = `Matchs J${round}${leg}`;
      const statusOf = (cell: ReturnType<typeof $>): string =>
        (cell.attr('class') ?? '').split(/\s+/).find((c) => c.startsWith('statut')) ?? '';
      const statusClass = statusOf(dateCell);
      const status = STATUS_BY_CLASS[statusClass];
      if (!status) {
        throw new StructureError(`${where} : statut inconnu « ${statusClass} »`);
      }
      if (statusOf($(row).children('td.etat')) !== statusClass) {
        throw new StructureError(`${where} : statuts différents dans les cellules de date et d'état`);
      }
      const awayRow = rows[index + 1];
      if (!awayRow) {
        throw new StructureError(`${where} : ligne de l'équipe à l'extérieur manquante`);
      }
      const homeName = cleanText($(row).children('td.equipe').text());
      const awayName = cleanText($(awayRow).children('td.equipe').text());
      const homeSets = readSetCells($, row);
      const awaySets = readSetCells($, awayRow);
      if (homeSets.length !== 5 || awaySets.length !== 5) {
        throw new StructureError(`${where} : 5 cellules de sets attendues par équipe`);
      }
      const sets: [number, number][] = [];
      homeSets.forEach((home, i) => {
        const away = awaySets[i] ?? null;
        if ((home === null) !== (away === null)) {
          throw new StructureError(`${where} : set ${i + 1} renseigné pour une seule équipe`);
        }
        if (home !== null && away !== null) {
          sets.push([home, away]);
        }
      });

      const homeForfeit = $(row).children('td.forfaitEquipe').length > 0;
      const awayForfeit = $(awayRow).children('td.forfaitEquipe').length > 0;
      const forfeit = homeForfeit && awayForfeit ? 'both' : homeForfeit ? 'home' : awayForfeit ? 'away' : null;

      const hasResult = status === 'played' || status === 'validated';
      if (!hasResult && sets.length > 0) {
        throw new StructureError(`${where} : sets renseignés pour un match sans résultat`);
      }
      let score: [number, number] | null = null;
      if (hasResult) {
        score = [
          toInt(cleanText($(row).children('td.score').text()), `${where} : sets gagnés`),
          toInt(cleanText($(awayRow).children('td.score').text()), `${where} : sets gagnés`),
        ];
        if (score.some((n) => n < 0 || n > 3)) {
          throw new StructureError(`${where} : nombre de sets gagnés impossible pour ${homeName} - ${awayName}`);
        }
      }
      if (hasResult && forfeit === null) {
        const homeWon = sets.filter(([h, a]) => h > a).length;
        const awayWon = sets.filter(([h, a]) => a > h).length;
        if (Math.max(homeWon, awayWon) !== 3 || homeWon === awayWon || homeWon !== score![0] || awayWon !== score![1]) {
          throw new StructureError(`${where} : résultat incohérent pour ${homeName} - ${awayName}`);
        }
      }

      results.push({
        leg,
        round,
        home: homeName,
        away: awayName,
        dateText: cleanText(dateCell.text()),
        status,
        sets,
        score,
        forfeit,
      });
    });
  }
  return results;
}

interface PostponementClaim {
  teamName: string;
  leg: Leg;
  round: number;
}

/** "Report pris sur la journée 9 aller" icons of the Informations tab (current season only). */
function readPostponementClaims($: CheerioAPI): PostponementClaim[] {
  const claims: PostponementClaim[] = [];
  for (const row of $('#tab_poule tr').toArray()) {
    const teamName = cellText($, cellsOf($, row)[1]);
    $(row)
      .find('img[title^="Report pris"]')
      .each((_, img) => {
        const title = $(img).attr('title') ?? '';
        const match = /^Report pris sur la journée (\d+) (aller|retour)$/.exec(title);
        if (!match) {
          throw new StructureError(`Indication de report illisible : « ${title} »`);
        }
        claims.push({ teamName, round: Number(match[1]), leg: match[2] === 'aller' ? 'A' : 'R' });
      });
  }
  return claims;
}

function readSiteStandings($: CheerioAPI): SiteStandingRow[] {
  return single($, 'table#classement')
    .find('tbody > tr')
    .toArray()
    .map((row) => {
      const cells = cellsOf($, row).map((cell) => cellText($, cell));
      if (cells.length !== 16) {
        throw new StructureError(`Classement : ${cells.length} cellules par ligne, 16 attendues`);
      }
      const n = (i: number, what: string): number => toInt(cells[i] ?? '', `Classement, ${what}`);
      return {
        rank: n(0, 'rang'),
        name: cells[1] ?? '',
        points: n(2, 'points'),
        played: n(3, 'matchs joués'),
        won: n(4, 'victoires'),
        lost: n(5, 'défaites'),
        setsWon: n(7, 'sets gagnés'),
        setsLost: n(8, 'sets perdus'),
        pointsWon: n(10, 'points marqués'),
        pointsLost: n(11, 'points encaissés'),
        ratioRank: n(15, 'rang à la moyenne'),
      };
    });
}

/** Every team meets every other team once at home and once away. */
function checkRoundRobin(teams: Team[], matches: Match[]): void {
  const expected = teams.length * (teams.length - 1);
  const pairs = new Set(matches.map((m) => `${m.home}|${m.away}`));
  if (matches.length !== expected || pairs.size !== expected || matches.some((m) => m.home === m.away)) {
    throw new StructureError(`${teams.length} équipes : ${expected} matchs aller-retour attendus, ${matches.length} trouvés`);
  }
}

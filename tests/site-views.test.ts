import { describe, expect, it } from 'vitest';
import { dayMonth, dayRange, longDay, parisDay, relativeWhen, shortWeekday, timeOf, weekOf } from '../site/lib/dates.ts';
import { clubHue } from '../site/lib/teams.ts';
import {
  buildSeason,
  championshipDay,
  clubFigures,
  clubView,
  clubsByTown,
  clubsCount,
  clubsOf,
  zoneOf,
  clubMatchDays,
  formOf,
  groupByDay,
  isUpcoming,
  latestResults,
  nextMatches,
  poolLeaders,
  seasonProgress,
  winningStreaks,
  headToHead,
  matchById,
  matchSummary,
  standingsExcerpt,
  standingsImpact,
  matchPreview,
  otherLegOf,
  matchesBetween,
  nextMatchDay,
  roundsOf,
  teamHighlights,
  teamHistories,
  teamView,
  winnerOf,
  zonesOf,
} from '../site/lib/views.ts';
import { buildClubs, parseClubsPage, parsePlansPage } from '../scraper/parse-clubs.ts';
import { CAPTURED_AT, CURRENT_POOL_FIXTURES, parseFixture, readFixture } from './helpers.ts';
import { computeStandings } from '../core/standings.ts';

const pools = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data);
const clubsData = buildClubs(pools, parseClubsPage(readFixture('clubs.html')), parsePlansPage(readFixture('plans.html')), CAPTURED_AT).data;
const season = buildSeason(pools, clubsData);
const poolE = season.pools.find((p) => p.pool === 'E')!;
const CAPTURE_DAY = '2026-11-26';

describe('dates shown on the site', () => {
  it('says how far a match is, from the visitor clock', () => {
    const at = (iso: string) => new Date(iso);
    expect(relativeWhen('2026-12-03T20:30:00+01:00', at('2026-12-03T10:00:00+01:00'))).toBe('Ce soir');
    expect(relativeWhen('2026-12-03T14:00:00+01:00', at('2026-12-03T10:00:00+01:00'))).toBe('Aujourd’hui');
    expect(relativeWhen('2026-12-04T20:30:00+01:00', at('2026-12-03T23:30:00+01:00'))).toBe('Demain');
    expect(relativeWhen('2026-12-07T20:45:00+01:00', at('2026-12-03T08:00:00+01:00'))).toBe('Dans 4 jours');
    expect(relativeWhen('2026-12-17T20:45:00+01:00', at('2026-12-03T08:00:00+01:00'))).toBeNull();
    expect(relativeWhen('2026-12-03T20:30:00+01:00', at('2026-12-03T23:30:00+01:00'))).toBe('Résultat en attente');
    expect(relativeWhen('2026-12-03T20:30:00+01:00', at('2026-12-03T23:30:00+01:00'), false)).toBe('Ce soir');
    expect(relativeWhen('2026-12-02T20:30:00+01:00', at('2026-12-03T23:30:00+01:00'), false)).toBeNull();
  });

  it('writes days and times in French', () => {
    expect(longDay('2026-11-26')).toBe('jeudi 26 novembre');
    expect(shortWeekday('2026-11-26')).toBe('jeu.');
    expect(dayMonth('2027-02-15')).toBe('15 févr.');
    expect(timeOf('2026-11-04T20:30:00+01:00')).toBe('20h30');
    expect(dayRange('2026-11-02', '2026-11-06')).toBe('2 – 6 nov.');
    expect(dayRange('2026-11-30', '2026-12-03')).toBe('30 nov. – 3 déc.');
  });

  it('finds the Paris day of an instant and the Monday-to-Sunday week', () => {
    expect(parisDay(new Date('2026-11-26T23:30:00Z'))).toBe('2026-11-27');
    expect(weekOf('2026-11-26')).toEqual({ start: '2026-11-23', end: '2026-11-29' });
    expect(weekOf('2026-11-29')).toEqual({ start: '2026-11-23', end: '2026-11-29' });
    expect(weekOf('2026-11-30')).toEqual({ start: '2026-11-30', end: '2026-12-06' });
  });
});

describe('season', () => {
  it('gathers the 6 pools and 71 teams', () => {
    expect(season.season).toBe(2026);
    expect(season.pools.map((p) => p.pool)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(season.teamById.size).toBe(71);
  });

  it('refuses a team that appears in two pools', () => {
    expect(() => buildSeason([poolE, { ...poolE, pool: 'Z' }])).toThrow(/deux poules/);
  });

  it('lists the matches of a day across pools, by time', () => {
    const today = matchesBetween(season, CAPTURE_DAY, CAPTURE_DAY);
    expect(today.length).toBeGreaterThan(0);
    expect(today.every(({ match }) => match.date.startsWith(CAPTURE_DAY))).toBe(true);
    expect(today.map(({ match }) => match.date)).toEqual([...today.map(({ match }) => match.date)].sort());
    expect(today.some(({ match, pool }) => pool === 'E' && match.id === '2026-E-A3-blere-vb-3-ste-maure-vb-1')).toBe(true);
  });

  it('groups a week by day', () => {
    const week = weekOf(CAPTURE_DAY);
    const days = groupByDay(matchesBetween(season, week.start, week.end)).map((g) => g.day);
    expect(days[0]! >= week.start && days.at(-1)! <= week.end).toBe(true);
    expect(new Set(days).size).toBe(days.length);
  });
});

describe('rounds of a pool', () => {
  it('opens the round that is not over yet', () => {
    expect(roundsOf(poolE, CAPTURE_DAY).filter((r) => r.isCurrent).map((r) => r.title)).toEqual(['Journée 3 aller']);
    expect(roundsOf(poolE, '2026-11-27').filter((r) => r.isCurrent).map((r) => r.title)).toEqual(['Journée 4 aller']);
    expect(roundsOf(poolE, '2027-08-01').filter((r) => r.isCurrent).map((r) => r.title)).toEqual(['Journée 11 retour']);
  });

  it('gives the dates of a round without the matches moved to another week', () => {
    const round9 = roundsOf(poolE, CAPTURE_DAY).find((r) => r.leg === 'A' && r.round === 9)!;
    expect(round9.dates).toBe('18 – 21 janv.');
    expect(round9.matches).toHaveLength(6);
  });
});

describe('team page', () => {
  it('gives the next match, the results and the record of RS Saint-Cyr 4', () => {
    const view = teamView(season, 'rs-saint-cyr-4', CAPTURE_DAY);
    expect(view.next).toMatchObject({ atHome: true, opponent: { id: 'ste-maure-vb-1' } });
    expect(view.next?.match.date).toBe('2026-11-30T20:45:00+01:00');
    expect(view.firstLeg.slice(0, 3).map((m) => [m.opponent.id, m.outcome, m.score])).toEqual([
      ['eso-4', 'D', '1-3'],
      ['esvres-vb-4', 'D', '1-3'],
      ['useab-4', 'V', '3-1'],
    ]);
    expect(view.firstLeg).toHaveLength(11);
    expect(view.secondLeg).toHaveLength(11);
    expect(view.standing).toMatchObject({ played: 3, won: 1, lost: 2, points: 10 });
    expect(view.waiting).toEqual([]);
  });

  it('lists postponed matches still waiting for a date apart', () => {
    const view = teamView(season, 'useab-4', CAPTURE_DAY);
    expect(view.waiting.map((m) => m.opponent.id)).toEqual(['nppvb-3']);
    expect(view.next?.match.id).not.toBe('2026-E-A2-nppvb-3-useab-4');
  });

  it('follows the published score and forfeits to find the winner', () => {
    const match = { ...poolE.matches[0]!, status: 'validated' as const, sets: [[25, 10], [25, 10], [25, 10]] as [number, number][], score: [3, 0] as [number, number] };
    expect(winnerOf(match)).toBe('home');
    expect(winnerOf({ ...match, forfeit: 'home', score: [0, 3] })).toBe('away');
    expect(winnerOf({ ...match, forfeit: 'home' })).toBeNull();
    expect(winnerOf({ ...match, forfeit: 'both', score: [0, 0] })).toBeNull();
  });
});

describe('standings decorations', () => {
  it('places promotion and relegation zones, none above pool A nor below pool F', () => {
    expect(zonesOf(season, poolE)).toEqual({ up: 2, down: 2, upTo: 'D', downTo: 'F' });
    expect(zonesOf(season, season.pools[0]!)).toMatchObject({ up: 0, upTo: null, down: 2 });
    expect(zonesOf(season, season.pools.at(-1)!)).toMatchObject({ down: 0, downTo: null, up: 2 });
  });

  it('gives the recent form of a team, oldest first', () => {
    expect(formOf(poolE, 'rs-saint-cyr-4')).toEqual(['D', 'D', 'V']);
    expect(formOf(poolE, 'rs-saint-cyr-4', 2)).toEqual(['D', 'V']);
  });

  it('finds the next day with matches', () => {
    expect(nextMatchDay(season, '2026-11-28')).toBe('2026-11-30');
  });
});

describe('team badges', () => {
  it('gives every team of a club the same colour', () => {
    expect(clubHue('RS Saint-Cyr')).toBe(clubHue('RS Saint-Cyr'));
    expect(clubHue('RS Saint-Cyr')).toBeGreaterThanOrEqual(0);
  });
});

describe('clubs', () => {
  it('lists the clubs by name with their teams', () => {
    const clubs = clubsOf(season);
    expect(clubs.map((c) => c.name)).toEqual([...clubs.map((c) => c.name)].sort((a, b) => a.localeCompare(b, 'fr')));
    expect(clubs.reduce((n, c) => n + c.teams.length, 0)).toBe(71);
    const rsc = clubs.find((c) => c.id === 'rs-saint-cyr')!;
    expect(rsc.teams.map(({ team, pool }) => `${team.name} (${pool.pool})`)).toEqual([
      'RS Saint-Cyr 1 (A)',
      'RS Saint-Cyr 2 (B)',
      'RS Saint-Cyr 3 (D)',
      'RS Saint-Cyr 4 (E)',
    ]);
  });

  it('gathers the next matches, last results and home halls of a club', () => {
    const club = clubView(season, 'rs-saint-cyr', CAPTURE_DAY);
    expect(club.clubTeams).toHaveLength(4);
    expect(club.clubTeams.find((t) => t.team.id === 'rs-saint-cyr-4')).toMatchObject({ standing: { points: 10 }, form: ['D', 'D', 'V'] });
    const upcoming = club.upcoming.map(({ match }) => match.date);
    expect(upcoming).toEqual([...upcoming].sort());
    expect(upcoming.every((d) => d.slice(0, 10) >= CAPTURE_DAY)).toBe(true);
    const recent = club.recent.map(({ match }) => match.date);
    expect(recent).toEqual([...recent].sort().reverse());
    expect(club.recent.every(({ match }) => match.status === 'validated' || match.status === 'played')).toBe(true);
    expect(club.venues[0]?.name).toBe('Gymnase Louis Stanichit');
  });

  it('sums up the season of a club', () => {
    const club = clubView(season, 'rs-saint-cyr', CAPTURE_DAY);
    const figures = clubFigures(club, (pool) => zonesOf(season, pool));
    expect(figures.won).toBe(club.clubTeams.reduce((n, t) => n + t.standing.won, 0));
    expect(figures.played).toBe(club.clubTeams.reduce((n, t) => n + t.standing.played, 0));
    expect(figures.best.rank).toBe(Math.min(...club.clubTeams.map((t) => t.standing.rank)));
    expect(clubFigures(club, () => ({ up: 0, down: 0 }))).toMatchObject({ up: 0, down: 0 });
    expect(clubFigures(club, () => ({ up: 12, down: 0 }))).toMatchObject({ up: 4, down: 0 });
    expect(figures.setsWon).toBe(club.clubTeams.reduce((n, t) => n + t.standing.setsWon, 0));
    expect(figures.setsLost).toBe(club.clubTeams.reduce((n, t) => n + t.standing.setsLost, 0));
  });

  it('groups the matches of a club by day and counts those it hosts', () => {
    const club = clubView(season, 'rs-saint-cyr', CAPTURE_DAY, 200);
    const days = clubMatchDays(club, club.upcoming);
    expect(days.flatMap((d) => d.matches)).toEqual(club.upcoming);
    expect(new Set(days.map((d) => d.day)).size).toBe(days.length);
    const ids = new Set(club.teams.map(({ team }) => team.id));
    for (const d of days) {
      expect(d.atHome).toBe(d.matches.filter(({ match }) => ids.has(match.home)).length);
    }
  });

  it('tells the promotion and relegation places', () => {
    const zones = { up: 2, down: 2 };
    expect([1, 2, 3, 10, 11, 12].map((rank) => zoneOf(rank, 12, zones))).toEqual(['up', 'up', null, null, 'down', 'down']);
    expect(zoneOf(1, 12, { up: 0, down: 0 })).toBeNull();
  });

  it('counts a match between two teams of the same club once', () => {
    const club = clubView(season, 'blere-vb', CAPTURE_DAY, 200);
    const ids = [...club.upcoming, ...club.recent].map(({ match }) => match.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.some((id) => id.includes('blere-vb-3') && id.includes('blere-vb-4'))).toBe(true);
  });
});

describe('clubs by town', () => {
  it('groups the clubs under their town, in alphabetical order, as on the source site', () => {
    const towns = clubsByTown(season);
    expect(towns.map((t) => t.town)).toEqual([...towns.map((t) => t.town)].sort((a, b) => a!.localeCompare(b!, 'fr')));
    expect(towns.find((t) => t.town === 'Tours')?.clubs.map((c) => c.name)).toEqual(['ASPO', 'ASTUT', 'PL Paul Bert']);
    expect(towns.find((t) => t.town === 'Saint-Cyr-sur-Loire')?.clubs.map((c) => c.name)).toEqual(['Gazélec', 'RS Saint-Cyr']);
    expect(clubsOf(season).find((c) => c.id === 'eso')).toMatchObject({ fullName: 'Etoile Sportive Oésienne', town: "Notre-Dame d'Oé" });
    expect(clubsOf(season).find((c) => c.id === 'rs-saint-cyr')?.fullName).toBeNull();
  });

  it('counts the clubs and teams shown, for all pools or a single one', () => {
    expect(clubsCount(28, 47)).toBe('28 clubs et 47 équipes, rangés par commune.');
    expect(clubsCount(1, 1, 'E')).toBe('1 club et 1 équipe de la poule E, rangés par commune.');
    expect(clubsCount(3, 4, '', 'name')).toBe('3 clubs et 4 équipes, par ordre alphabétique.');
  });

  it('puts every club under "unknown town" when the clubs file is missing', () => {
    expect(clubsByTown(buildSeason(pools)).map((t) => t.town)).toEqual([null]);
  });
});

describe('my team page', () => {
  it('gives the two matches after the next one and the last three results, newest first', () => {
    const view = teamView(season, 'rs-saint-cyr-4', CAPTURE_DAY);
    const { following, recent } = teamHighlights(view);
    expect(view.next?.opponent.id).toBe('ste-maure-vb-1');
    expect(following.map((m) => m.opponent.id)).toEqual(['loches-vb-2', 'blere-vb-3']);
    expect(recent.map((m) => [m.opponent.id, m.outcome])).toEqual([
      ['useab-4', 'V'],
      ['esvres-vb-4', 'D'],
      ['eso-4', 'D'],
    ]);
  });
});

describe('match page', () => {
  it('finds a match, its pool and its other leg', () => {
    const { match, pool } = matchById(season, '2026-E-A1-eso-4-rs-saint-cyr-4');
    expect(pool.pool).toBe('E');
    expect(otherLegOf(pool, match)?.id).toBe('2026-E-R1-rs-saint-cyr-4-eso-4');
    expect(() => matchById(season, 'nope')).toThrow(/Match inconnu/);
  });

  it('puts directions and calendar first only for matches still to play on a known date', () => {
    const status = (id: string) => isUpcoming(matchById(season, id).match);
    expect(status('2026-E-A4-rs-saint-cyr-4-ste-maure-vb-1')).toBe(true);
    expect(status('2026-E-A9-rs-saint-cyr-4-us-chambray-1')).toBe(true);
    expect(status('2026-E-A2-nppvb-3-useab-4')).toBe(false);
    expect(status('2026-E-A1-eso-4-rs-saint-cyr-4')).toBe(false);
  });
});

describe('seasons', () => {
  it('serves the current season at the root and archives under /saisons/<year>/', async () => {
    const { loadArchivedSeasons, loadCurrentSeason, loadSeasons, seasonPath, seasonZones } = await import('../site/lib/data.ts');
    const current = loadCurrentSeason();
    const archives = loadArchivedSeasons();
    expect(loadSeasons()[0]).toBe(current);
    expect(archives.map((s) => s.season)).toEqual([...archives.map((s) => s.season)].sort((a, b) => b - a));
    expect(seasonPath(current, '/poules/e/')).toBe('poules/e/');
    expect(seasonPath(archives[0]!, 'poules/e/')).toBe(`saisons/${archives[0]!.season}/poules/e/`);
    expect(seasonZones(archives[0]!, archives[0]!.pools[0]!)).toMatchObject({ up: 0, down: 0 });
    expect(seasonZones(current, current.pools[1]!)).toMatchObject({ up: 2, down: 2 });
    const notStarted = { ...current.pools[1]!, matches: current.pools[1]!.matches.map((m) => ({ ...m, status: 'scheduled' as const, sets: [], score: null })) };
    expect(seasonZones(current, notStarted)).toMatchObject({ up: 0, down: 0 });
  });
});

describe('team history', () => {
  const archived = buildSeason([parseFixture('archive-2025-poule-e.html').data]);
  const histories = teamHistories([archived, season]);

  it('gives the place of a team in each season, most recent first, from the recomputed standings', () => {
    const history = histories.get('us-chambray-1')!;
    expect(history.map((r) => r.season)).toEqual([2026, 2025]);
    // docs/source-structure.md, § 11: 3rd of pool E 2025 with 11 wins and 90 points, as on the source site.
    expect(history[1]).toMatchObject({ season: 2025, pool: 'E', name: 'US Chambray 1', rank: 3, won: 11, points: 90 });
    expect(history[1]!.teamsInPool).toBe(archived.pools[0]!.teams.length);
    const now = teamView(season, 'us-chambray-1', CAPTURE_DAY).standing;
    expect(history[0]).toMatchObject({ season: 2026, rank: now.rank, points: now.points, won: now.won, played: now.played });
  });

  it('has no line for a season where the team did not play', () => {
    expect(histories.get('rs-saint-cyr-4')!.map((r) => r.season)).toEqual([2026]);
  });
});

describe('form of the two teams before a match', () => {
  const next = teamView(season, 'rs-saint-cyr-4', CAPTURE_DAY).next!.match;
  const preview = matchPreview(season, next, CAPTURE_DAY);

  it('gives the last results of each team, oldest first, from the team pages', () => {
    const own = teamView(season, 'rs-saint-cyr-4', CAPTURE_DAY);
    expect(preview.home.team.id).toBe('rs-saint-cyr-4');
    expect(preview.away.team.id).toBe('ste-maure-vb-1');
    expect(preview.home.form.map((m) => [m.opponent.id, m.outcome, m.score])).toEqual(
      own.firstLeg.filter((m) => m.outcome !== null).map((m) => [m.opponent.id, m.outcome, m.score]),
    );
    expect(preview.home.standing).toEqual(own.standing);
  });

  it('keeps only the most recent results', () => {
    const all = preview.home.form;
    expect(all.length).toBeGreaterThan(2);
    expect(matchPreview(season, next, CAPTURE_DAY, 2).home.form).toEqual(all.slice(-2));
  });

  it('marks the better side of each figure, a lower rank being better', () => {
    const [h, a] = [preview.home.standing, preview.away.standing];
    const rank = preview.rows.find((r) => r.label === 'Classement')!;
    expect(rank.better).toBe(h.rank < a.rank ? 'home' : 'away');
    const points = preview.rows.find((r) => r.label === 'Points')!;
    expect(points).toMatchObject({ home: String(h.points), away: String(a.points) });
    expect(points.better).toBe(h.points === a.points ? null : h.points > a.points ? 'home' : 'away');
    expect(preview.rows.find((r) => r.label === 'Victoires')!.home).toBe(`${h.won} sur ${h.played}`);
  });
});

describe('general home page', () => {
  it('shows the latest results, most recent day first, each day by time', () => {
    const days = latestResults(season, 8);
    expect(days.flatMap((d) => d.matches)).toHaveLength(8);
    expect(days.map((d) => d.day)).toEqual([...days.map((d) => d.day)].sort().reverse());
    for (const { day, matches } of days) {
      expect(matches.every(({ match }) => match.status === 'validated' || match.status === 'played')).toBe(true);
      expect(matches.every(({ match }) => match.date.startsWith(day))).toBe(true);
      expect(matches.map(({ match }) => match.date)).toEqual(matches.map(({ match }) => match.date).sort());
    }
    const newest = season.pools.flatMap((p) => p.matches).filter((m) => m.status === 'validated' || m.status === 'played').map((m) => m.date).sort().at(-1)!;
    expect(days[0]!.day).toBe(newest.slice(0, 10));
  });

  it('shows the next matches on a known date from the given day, soonest first', () => {
    const days = nextMatches(season, CAPTURE_DAY, 8);
    const items = days.flatMap((d) => d.matches);
    expect(items).toHaveLength(8);
    expect(items.every(({ match }) => isUpcoming(match) && match.date.slice(0, 10) >= CAPTURE_DAY)).toBe(true);
    expect(items.map(({ match }) => match.date)).toEqual(items.map(({ match }) => match.date).sort());
  });

  it('has nothing to show after the last match or before the first result', () => {
    expect(nextMatches(season, '2027-12-31')).toEqual([]);
    const notStarted = buildSeason(pools.map((p) => ({ ...p, matches: p.matches.map((m) => ({ ...m, status: 'scheduled' as const, sets: [], score: null })) })));
    expect(latestResults(notStarted)).toEqual([]);
    expect(poolLeaders(notStarted).every((p) => p.rows.length === 0)).toBe(true);
    expect(seasonProgress(notStarted).played).toBe(0);
  });

  it('counts the matches played in the season', () => {
    const { played, total } = seasonProgress(season);
    expect(total).toBe(season.pools.reduce((n, p) => n + p.matches.length, 0));
    expect(played).toBe(season.pools.flatMap((p) => p.matches).filter((m) => m.status === 'validated' || m.status === 'played').length);
  });

  it('gives the first three teams of each pool, as in the standings', () => {
    const leaders = poolLeaders(season);
    expect(leaders.map((l) => l.pool.pool)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    const e = leaders.find((l) => l.pool.pool === 'E')!;
    expect(e.rows.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(e.rows[0]!.team).toBe(teamView(season, e.rows[0]!.team, CAPTURE_DAY).team.id);
  });

  it('gives the next day of the championship, today included, and its number of matches', () => {
    const all = season.pools.flatMap((p) => p.matches).filter((m) => !(m.status === 'postponed' && !m.postponed?.rescheduled));
    const next = championshipDay(season, CAPTURE_DAY)!;
    expect(next.day >= CAPTURE_DAY).toBe(true);
    expect(all.some((m) => m.date.slice(0, 10) >= CAPTURE_DAY && m.date.slice(0, 10) < next.day)).toBe(false);
    expect(next.count).toBe(all.filter((m) => m.date.startsWith(next.day)).length);
    expect(next.count).toBeGreaterThan(0);
    expect(next.first.startsWith(next.day)).toBe(true);
    expect(championshipDay(season, next.day)!.day).toBe(next.day);
    expect(championshipDay(season, '2027-12-31')).toBeNull();
  });

  it('finds the teams on a run of wins, longest first', () => {
    const streaks = winningStreaks(season, 1, 100);
    expect(streaks.map((s) => s.wins)).toEqual([...streaks.map((s) => s.wins)].sort((a, b) => b - a));
    for (const s of streaks) {
      const form = formOf(season.pools.find((p) => p.pool === s.pool)!, s.team.id, s.wins);
      expect(form).toEqual(Array(s.wins).fill('V'));
    }
    expect(winningStreaks(season, 99)).toEqual([]);
  });
});

describe('match page', () => {
  const archive = buildSeason([parseFixture('archive-2025-poule-e.html').data]);
  const team = (id: string) => poolE.teams.find((t) => t.id === id)!;

  it('lists the earlier meetings of two teams across seasons, most recent first', () => {
    const h2h = headToHead([season, archive], 'us-chambray-1', 'esvres-vb-4', '2026-E-A1-us-chambray-1-esvres-vb-4');
    expect(h2h.meetings.map((m) => [m.season, m.match.id, m.winner])).toEqual([
      [2025, '2025-E-R8-us-chambray-1-esvres-vb-4', 'away'],
      [2025, '2025-E-A8-esvres-vb-4-us-chambray-1', 'home'],
    ]);
    expect(h2h.wins).toEqual([0, 2]);
  });

  it('shows the standings around two teams, with gaps for the rows left out', () => {
    const rows = computeStandings(poolE);
    expect(standingsExcerpt(rows, [rows[0]!.team, rows[5]!.team]).map((r) => r?.rank ?? null)).toEqual([1, 2, null, 5, 6, 7, null]);
  });

  it('gives the rank of each side before and after a result, none before the first result of the pool', () => {
    const at = (id: string) => poolE.matches.find((m) => m.id === id)!;
    expect(standingsImpact(poolE, at('2026-E-A1-nppvb-3-joue-vb-4'))).toEqual({
      home: { before: null, after: 1, points: 6 },
      away: { before: null, after: 2, points: 3 },
    });
    expect(standingsImpact(poolE, at('2026-E-A3-loches-vb-2-blere-vb-4'))).toEqual({
      home: { before: 10, after: 10, points: 1 },
      away: { before: 11, after: 7, points: 6 },
    });
  });

  it('sums up a match for the preview of a shared link', () => {
    const played = poolE.matches.find((m) => m.id === '2026-E-A3-loches-vb-2-blere-vb-4')!;
    expect(matchSummary(played, 'E', team('loches-vb-2'), team('blere-vb-4'), null)).toBe(
      'Loches VB 2 0-3 Bléré VB 4 (19-25, 17-25, 25-27). Poule E, journée 3 aller.',
    );
    const coming = poolE.matches.find((m) => m.id === '2026-E-A3-blere-vb-3-ste-maure-vb-1')!;
    expect(matchSummary(coming, 'E', team('blere-vb-3'), team('ste-maure-vb-1'), { id: 1, name: 'Gymnase X', town: 'Tours' })).toBe(
      'Jeudi 26 novembre à 20h30, Gymnase X, Tours. Poule E, journée 3 aller.',
    );
  });
});

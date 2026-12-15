import { describe, expect, it } from 'vitest';
import type { Match } from '../core/model.ts';
import { StructureError } from '../scraper/model.ts';
import { parsePoolPage } from '../scraper/parse-pool.ts';
import { ARCHIVE_POOL_FIXTURES, CAPTURED_AT, CURRENT_POOL_FIXTURES, parseFixture, readFixture } from './helpers.ts';

const poolE = parseFixture('poule-e.html').data;
const match = (id: string): Match => {
  const found = poolE.matches.find((m) => m.id === id);
  if (!found) throw new Error(`no match ${id}`);
  return found;
};

/** Pool E page where a team has taken its postponement of the first leg on a given round. */
function claimPostponement(team: string, round: number): string {
  const html = readFixture('poule-e.html');
  const tab = html.indexOf('id="tab_poule"');
  const icon = 'Report non pris sur la phase aller';
  const at = html.indexOf(icon, html.indexOf(team, tab));
  return `${html.slice(0, at)}Report pris sur la journée ${round} aller${html.slice(at + icon.length)}`;
}

describe('pool E, season 2026-2027', () => {
  it('reads the pool, the season and the 12 teams', () => {
    expect(poolE.season).toBe(2026);
    expect(poolE.pool).toBe('E');
    expect(poolE.fetchedAt).toBe(CAPTURED_AT);
    expect(poolE.teams).toHaveLength(12);
    expect(poolE.teams).toContainEqual({ id: 'rs-saint-cyr-4', name: 'RS Saint-Cyr 4', club: 'RS Saint-Cyr' });
    expect(poolE.teams).toContainEqual({ id: 'blere-vb-3', name: 'Bléré VB 3', club: 'Bléré VB' });
  });

  it('has the 132 matches of a 12-team home-and-away pool', () => {
    expect(poolE.matches).toHaveLength(132);
    expect(new Set(poolE.matches.map((m) => m.id)).size).toBe(132);
    expect(poolE.matches.filter((m) => m.leg === 'A')).toHaveLength(66);
  });

  it('reads a validated match with its sets, time and venue', () => {
    expect(match('2026-E-A1-eso-4-rs-saint-cyr-4')).toEqual({
      id: '2026-E-A1-eso-4-rs-saint-cyr-4',
      leg: 'A',
      round: 1,
      date: '2026-11-04T20:30:00+01:00',
      home: 'eso-4',
      away: 'rs-saint-cyr-4',
      venue: 'Gymnases M. Kobzik et S.Barc',
      venueId: 1,
      status: 'validated',
      sets: [[25, 20], [26, 24], [19, 25], [25, 18]],
      score: [3, 1],
      postponed: null,
      forfeit: null,
    });
  });

  it('reads a match entered but not yet validated as "played"', () => {
    const m = match('2026-E-A2-rs-saint-cyr-4-esvres-vb-4');
    expect(m.status).toBe('played');
    expect(m.sets).toEqual([[22, 25], [25, 23], [19, 25], [14, 25]]);
  });

  it('reads a scheduled match without sets', () => {
    const m = match('2026-E-A4-rs-saint-cyr-4-ste-maure-vb-1');
    expect(m).toMatchObject({ status: 'scheduled', sets: [], postponed: null, date: '2026-11-30T20:45:00+01:00' });
  });

  it('reads a past match without a result as "missing"', () => {
    const html = readFixture('poule-e.html').replace(
      /(class="eso-date )statutA(">Jeu\. 26 Nov\. 2026<\/td>\s*<td class="equipe vide">Bléré VB 3[\s\S]*?class="etat )statutA"><b>A venir/,
      '$1statutN$2statutN"><b>Non connu',
    );
    const { data } = parsePoolPage(html, CAPTURED_AT);
    expect(data.matches.find((m) => m.id === '2026-E-A3-blere-vb-3-ste-maure-vb-1')).toMatchObject({ status: 'missing', sets: [] });
    expect(data.matches.filter((m) => m.status === 'missing')).toHaveLength(1);
  });

  it('reads a postponement without a new date', () => {
    expect(match('2026-E-A2-nppvb-3-useab-4')).toMatchObject({
      status: 'postponed',
      date: '2026-11-16T20:15:00+01:00',
      postponed: { rescheduled: false, requestedBy: 'useab-4' },
    });
  });

  it('reads a postponement with its new date, outside the round week', () => {
    expect(match('2026-E-A9-rs-saint-cyr-4-us-chambray-1')).toMatchObject({
      status: 'postponed',
      date: '2027-02-15T20:45:00+01:00',
      postponed: { rescheduled: true, requestedBy: 'rs-saint-cyr-4' },
    });
  });

  it('keeps a match as displayed, with a warning, when only the Informations tab says it is postponed', () => {
    const { data, warnings } = parsePoolPage(claimPostponement('Ste Maure VB 1', 4), CAPTURED_AT);
    expect(data).toEqual(poolE);
    expect(warnings).toEqual([expect.stringMatching(/^Report de Ste Maure VB 1 sur la journée 4A .*2026-E-A4-rs-saint-cyr-4-ste-maure-vb-1/)]);
    expect(parseFixture('poule-e.html').warnings).toEqual([]);
  });

  it('fails on a postponement in a round that does not exist', () => {
    expect(() => parsePoolPage(claimPostponement('Ste Maure VB 1', 99), CAPTURED_AT)).toThrow(/journée 99A : 0 match/);
  });

  it('uses the summer offset after the change of time', () => {
    const springMatch = poolE.matches.find((m) => m.date.startsWith('2027-04'));
    expect(springMatch?.date).toMatch(/T\d{2}:\d{2}:00\+02:00$/);
  });

  it('stores no free-text comment', () => {
    expect(JSON.stringify(poolE)).not.toContain('joueurs');
  });
});

describe('other pools', () => {
  it.each(CURRENT_POOL_FIXTURES)('%s is read without error', (name) => {
    const { data } = parseFixture(name);
    expect(data.season).toBe(2026);
    expect(name).toBe(`poule-${data.pool.toLowerCase()}.html`);
  });

  it('skips the bye of an 11-team pool', () => {
    const { data } = parseFixture('poule-f.html');
    expect(data.teams).toHaveLength(11);
    expect(data.matches).toHaveLength(110);
  });

  it('keeps the club of a team with a parenthesis in its name', () => {
    const { data } = parseFixture('poule-c.html');
    expect(data.teams).toContainEqual({ id: 'volley-azay-club-1-2058', name: 'Volley Azay Club 1 (2058)', club: 'Volley Azay Club' });
    expect(data.teams).toContainEqual({ id: 'mc-mettray', name: 'MC Mettray', club: 'MC Mettray' });
  });

  it.each(ARCHIVE_POOL_FIXTURES)('archive %s is read with the same parser', (name) => {
    const { data } = parseFixture(name);
    expect(data.matches.every((m) => m.status === 'validated')).toBe(true);
  });

  it('reads forfeits and replayed postponements in the 2025 archive', () => {
    const { data } = parseFixture('archive-2025-poule-e.html');
    expect(data.matches.filter((m) => m.forfeit).map((m) => [m.id, m.forfeit])).toEqual([
      ['2025-E-A6-eso-4-sas-vb-4', 'home'],
      ['2025-E-R11-sas-vb-4-loches-vb-2', 'home'],
    ]);
    const replayed = data.matches.filter((m) => m.postponed);
    expect(replayed).toHaveLength(7);
    expect(replayed.every((m) => m.postponed?.rescheduled === true && m.postponed.requestedBy === null)).toBe(true);
  });
});

describe('a page whose structure has changed', () => {
  const html = readFixture('poule-e.html');
  const parse = (changed: string) => () => parsePoolPage(changed, CAPTURED_AT);

  it('fails when the standings table is missing', () => {
    expect(parse(html.replace('<table id="classement">', '<table id="autre">'))).toThrow(StructureError);
  });

  it('fails on an unknown match status', () => {
    expect(parse(html.replaceAll('statutV', 'statutX'))).toThrow(/statut inconnu/);
  });

  it('fails when the two status cells of a match disagree', () => {
    expect(parse(html.replace('class="etat statutV"', 'class="etat statutJ"'))).toThrow(/statuts différents/);
  });

  it('fails when a round is missing from the results', () => {
    expect(parse(html.replace('<div id="sstabs-sco-J5A">', '<div id="ailleurs">'))).toThrow(StructureError);
  });

  it('fails when a date cannot be read', () => {
    expect(parse(html.replace('Lun. 02 Nov. 2026', '02/11/2026'))).toThrow(/Date illisible|Dates différentes/);
  });
});

describe('pool F on 30/11/2026', () => {
  it('reads the first match whose result is not known', () => {
    const { data } = parseFixture('poule-f-2026-11-30.html');
    expect(data.matches.filter((m) => m.status === 'missing').map((m) => m.id)).toEqual(['2026-F-A3-us-chambray-2-joue-vb-5']);
  });
});

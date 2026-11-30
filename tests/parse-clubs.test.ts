import { describe, expect, it } from 'vitest';
import { StructureError } from '../scraper/model.ts';
import { buildClubs, buildVenues, parseClubsPage, parsePlansPage, parseVenues } from '../scraper/parse-clubs.ts';
import { CAPTURED_AT, CURRENT_POOL_FIXTURES, parseFixture, readFixture } from './helpers.ts';

const pools = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data);
const townClubs = parseClubsPage(readFixture('clubs.html'));
const teamTowns = parsePlansPage(readFixture('plans.html'));
const { data, warnings } = buildClubs(pools, townClubs, teamTowns, CAPTURED_AT);
const club = (id: string) => data.clubs.find((c) => c.id === id);

describe('clubs page and plans page', () => {
  it('reads the towns of the clubs page', () => {
    expect(townClubs).toHaveLength(22);
    expect(townClubs.find((t) => t.town === 'Tours')?.clubs).toEqual(['ASTUT', 'PL Paul Bert', 'ASPO']);
  });

  it('reads the town of every team of the six pools on the plans page', () => {
    expect(teamTowns.size).toBe(71);
    expect(teamTowns.get('RS Saint-Cyr 4')).toBe('Saint-Cyr-sur-Loire');
  });

  it('fails when a page has changed', () => {
    expect(() => parseClubsPage(readFixture('home.html'))).toThrow(StructureError);
    expect(() => parsePlansPage(readFixture('home.html'))).toThrow(StructureError);
  });
});

describe('clubs of the season', () => {
  it('places all 25 clubs in a town of the clubs page', () => {
    expect(data.season).toBe(2026);
    expect(data.clubs).toHaveLength(25);
    expect(warnings).toEqual([]);
    const listed = new Set(townClubs.map((t) => t.town));
    expect(data.clubs.every((c) => c.town !== null && listed.has(c.town))).toBe(true);
  });

  it('uses the spelling of the clubs page', () => {
    expect(club('eso')).toEqual({ id: 'eso', name: 'ESO', fullName: 'Etoile Sportive Oésienne', town: "Notre-Dame d'Oé" });
    expect(club('nppvb')?.town).toBe('Neuillé Pont-Pierre');
  });

  it('follows the clubs page when the teams of a club play in two towns', () => {
    expect(club('useab')?.town).toBe('Avoine');
  });

  it('finds full names, and keeps several clubs of one town apart', () => {
    expect(club('usr')).toMatchObject({ fullName: 'US Renaudine', town: 'Château-Renault' });
    expect(club('rs-saint-cyr')).toMatchObject({ fullName: 'RS Saint-Cyr', town: 'Saint-Cyr-sur-Loire' });
    expect(club('gazelec')).toMatchObject({ fullName: 'Gazélec', town: 'Saint-Cyr-sur-Loire' });
    expect(club('aspo')).toMatchObject({ fullName: 'ASPO', town: 'Tours' });
  });

  it('warns instead of guessing when a town is not on the clubs page', () => {
    const { data: partial, warnings: issues } = buildClubs(pools, townClubs.filter((t) => t.town !== 'Avoine'), teamTowns, CAPTURED_AT);
    expect(issues).toEqual([expect.stringMatching(/^USEAB : commune/)]);
    expect(partial.clubs.find((c) => c.id === 'useab')?.fullName).toBeNull();
  });
});

describe('halls', () => {
  const venues = parseVenues(readFixture('plans.html'));

  it('reads every hall of the plans page with its town, including the "other halls" tab', () => {
    expect(venues.find((v) => v.id === 22)).toEqual({ id: 22, name: 'Gymnase Louis Stanichit', town: 'Saint-Cyr-sur-Loire' });
    expect(venues.find((v) => v.id === 16)).toEqual({ id: 16, name: 'Gymnase Guynemer', town: 'Amboise' });
  });

  it('knows the hall of every match of the season', () => {
    const { data: halls, warnings: issues } = buildVenues(pools, venues, CAPTURED_AT);
    expect(issues).toEqual([]);
    const ids = new Set(halls.venues.map((v) => v.id));
    const matches = pools.flatMap((p) => p.matches);
    expect(matches.every((m) => m.venueId !== null && ids.has(m.venueId))).toBe(true);
  });

  it('warns about a hall missing from the plans page', () => {
    const { warnings: issues } = buildVenues(pools, venues.filter((v) => v.id !== 22), CAPTURED_AT);
    expect(issues).toEqual([expect.stringMatching(/^gymnase 22 /)]);
  });
});

import { describe, expect, it } from 'vitest';
import { slugify } from '../core/slug.ts';
import { clubOf, instantToParisIso, parseFrenchDate, parisIso } from '../scraper/text.ts';

describe('dates', () => {
  it('reads the French dates of the source site', () => {
    expect(parseFrenchDate('Mer. 04 Nov. 2026')).toEqual({ year: 2026, month: 11, day: 4 });
    expect(parseFrenchDate('Lun. 15 Févr. 2027')).toEqual({ year: 2027, month: 2, day: 15 });
    expect(parseFrenchDate('Jeu. 08 Avril 2027')).toEqual({ year: 2027, month: 4, day: 8 });
    expect(() => parseFrenchDate('04/11/2026')).toThrow(/Date illisible/);
  });

  it('gives Paris times with the winter or summer offset', () => {
    expect(parisIso({ year: 2026, month: 11, day: 4 }, 20, 30)).toBe('2026-11-04T20:30:00+01:00');
    expect(parisIso({ year: 2027, month: 3, day: 27 }, 20, 30)).toBe('2027-03-27T20:30:00+01:00');
    expect(parisIso({ year: 2027, month: 3, day: 29 }, 20, 30)).toBe('2027-03-29T20:30:00+02:00');
    expect(parisIso({ year: 2027, month: 10, day: 31 }, 20, 30)).toBe('2027-10-31T20:30:00+01:00');
  });

  it('writes an instant in Paris time', () => {
    expect(instantToParisIso(new Date('2026-11-26T16:47:03Z'))).toBe('2026-11-26T17:47:03+01:00');
    expect(instantToParisIso(new Date('2027-06-01T18:00:00Z'))).toBe('2027-06-01T20:00:00+02:00');
  });
});

describe('team identifiers and clubs', () => {
  it('derives a stable slug from the team name', () => {
    expect(slugify('RS Saint-Cyr 4')).toBe('rs-saint-cyr-4');
    expect(slugify('Bléré VB 3')).toBe('blere-vb-3');
    expect(slugify('Volley Azay Club 1 (2058)')).toBe('volley-azay-club-1-2058');
  });

  it('takes the team name without its final number as the club', () => {
    expect(clubOf('RS Saint-Cyr 4')).toBe('RS Saint-Cyr');
    expect(clubOf('Volley Azay Club 2 (2058)')).toBe('Volley Azay Club');
    expect(clubOf('ASV Pocéen')).toBe('ASV Pocéen');
  });
});

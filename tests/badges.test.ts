import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PoolData } from '../core/model.ts';
import { badgeLabel, clubCodes, displayName, registerBadges } from '../site/lib/teams.ts';

const seasons = readdirSync('data')
  .filter((dir) => /^\d{4}$/.test(dir))
  .map((dir) =>
    readdirSync(`data/${dir}`)
      .filter((file) => file.startsWith('poule-'))
      .map((file) => JSON.parse(readFileSync(`data/${dir}/${file}`, 'utf8')) as PoolData),
  );
const team = (name: string, club: string) => ({ id: 'x', name, club });

describe('team badges', () => {
  it('never shows the same code for two clubs of a pool, in any season of data/', () => {
    for (const pools of seasons) {
      const codes = clubCodes(pools);
      for (const pool of pools) {
        const shown = [...new Set(pool.teams.map((t) => t.club))].map((club) => codes.get(club)!.toLowerCase());
        expect(new Set(shown).size, `${pool.season} ${pool.pool}`).toBe(shown.length);
      }
    }
  });

  it('keeps the initial of a club unless a club with the same initial shares one of its pools', () => {
    const codes = clubCodes([
      { teams: [team('RS Saint-Cyr 4', 'RS Saint-Cyr'), team('ESO 4', 'ESO'), team('Esvres VB 4', 'Esvres VB')] },
      { teams: [team('AS Luynes 1', 'AS Luynes'), team('AS Montlouis 1', 'AS Montlouis'), team('AS Monts 2', 'AS Monts')] },
      { teams: [team('ASPO 1', 'ASPO'), team('Amboise VB 1', 'Amboise VB'), team('ASTUT 1', 'ASTUT')] },
      { teams: [team('SAS VB 1', 'SAS VB')] },
      { teams: [team('Ste Maure VB 1', 'Ste Maure VB')] },
    ]);
    expect(Object.fromEntries(codes)).toEqual({
      'RS Saint-Cyr': 'R',
      ESO: 'E',
      'Esvres VB': 'Es',
      'AS Luynes': 'Lu',
      'AS Montlouis': 'Ml',
      'AS Monts': 'Ms',
      ASPO: 'AP',
      'Amboise VB': 'Am',
      ASTUT: 'AT',
      'SAS VB': 'S',
      'Ste Maure VB': 'S',
    });
  });

  it('shows the club code and the team number', () => {
    const luynes = team('AS Luynes 1', 'AS Luynes');
    registerBadges([{ teams: [luynes, team('Amboise VB 2', 'Amboise VB')] }]);
    expect(badgeLabel(luynes)).toBe('Lu1');
    expect(badgeLabel(team('RS Saint-Cyr 4', 'RS Saint-Cyr'))).toBe('R4');
    expect(badgeLabel(team('Volley Azay Club 2 (2058)', 'Volley Azay Club'))).toBe('V2');
    expect(badgeLabel(team('MC Mettray', 'MC Mettray'))).toBe('M');
  });

  it('drops the federation number from a team name', () => {
    expect(displayName('Volley Azay Club 1 (2058)')).toBe('Volley Azay Club 1');
    expect(displayName('RS Saint-Cyr 4')).toBe('RS Saint-Cyr 4');
  });
});

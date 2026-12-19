import { describe, expect, it } from 'vitest';
import { clubLogo, teamNumber } from '../site/lib/logos.ts';

describe('club logos', () => {
  it('has no logo for a club without a file, so its initials stay', () => {
    expect(clubLogo('Club qui n’existe pas')).toBeNull();
  });

  it('reads the team number beside the logo, ignoring a federation number', () => {
    expect(teamNumber('RS Saint-Cyr 4')).toBe('4');
    expect(teamNumber('Volley Azay Club 1 (2058)')).toBe('1');
    expect(teamNumber('ESO')).toBeNull();
  });
});

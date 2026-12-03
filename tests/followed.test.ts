import { describe, expect, it } from 'vitest';
import { followedTeam } from '../site/lib/followed.ts';

describe('followedTeam', () => {
  const index = { 'rs-saint-cyr-4': ['E', 'rs-saint-cyr'] };

  it('keeps a team of the current season', () => {
    expect(followedTeam('rs-saint-cyr-4', index)).toBe('rs-saint-cyr-4');
  });

  it('forgets a team that no longer plays', () => {
    expect(followedTeam('csa-ba-705', index)).toBeNull();
  });

  it('does not take inherited properties for teams', () => {
    expect(followedTeam('constructor', index)).toBeNull();
  });

  it('keeps the stored team when the page has no index', () => {
    expect(followedTeam('rs-saint-cyr-4', {})).toBe('rs-saint-cyr-4');
  });

  it('has no team when none is stored', () => {
    expect(followedTeam(null, index)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import type { Match } from '../core/model.ts';
import { cardVersion, matchCard } from '../site/lib/share-card.ts';
import { CURRENT_POOL_FIXTURES, parseFixture } from './helpers.ts';

const poolE = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data).find((p) => p.pool === 'E')!;
const team = (id: string) => poolE.teams.find((t) => t.id === id)!;
const played = poolE.matches.find((m) => m.id === '2026-E-A3-loches-vb-2-blere-vb-4')!;
const coming = poolE.matches.find((m) => m.id === '2026-E-A3-blere-vb-3-ste-maure-vb-1')!;
const hall = { id: 1, name: 'Gymnase X', town: 'Tours' };
const cardOf = (match: Match) => matchCard(match, 'E', team(match.home), team(match.away), hall);

describe('preview image of a shared match', () => {
  it('shows the result, with the loser greyed and the score of each set', () => {
    const card = cardOf(played);
    expect(card.context).toBe('Poule E · Journée 3 aller');
    expect(card.home).toMatchObject({ name: 'Loches VB 2', badge: 'L2', sets: 0, lost: true, forfeit: false });
    expect(card.away).toMatchObject({ name: 'Bléré VB 4', badge: 'B4', sets: 3, lost: false });
    expect(card.sets).toEqual(['19-25', '17-25', '25-27']);
    expect(card.status).toBe(played.status === 'played' ? 'Résultat à valider' : 'Terminé');
  });

  it('shows the date, time and hall of a match to play', () => {
    const card = cardOf(coming);
    expect(card.home.sets).toBeNull();
    expect(card.home.lost).toBe(false);
    expect(card.sets).toEqual([]);
    expect(card.status).toBe('À venir');
    expect(card.lines).toEqual(['Jeudi 26 novembre à 20h30', 'Gymnase X, Tours']);
  });

  it('marks a forfeit, and uses the published score when the sets are missing', () => {
    const card = cardOf({ ...played, forfeit: 'away', sets: [], score: [3, 0], status: 'validated' });
    expect(card.away).toMatchObject({ sets: 0, lost: true, forfeit: true });
    expect(card.home).toMatchObject({ sets: 3, lost: false, forfeit: false });
    expect(card.sets).toEqual([]);
    expect(card.status).toBe('Forfait de Bléré VB 4');

    const both = cardOf({ ...played, forfeit: 'both', sets: [], score: [0, 0], status: 'validated' });
    expect([both.home.lost, both.away.lost, both.home.forfeit, both.away.forfeit]).toEqual([true, true, true, true]);
    expect(both.status).toBe('Double forfait');
  });

  it('tells a postponed match without a date and a missing result', () => {
    const waiting = cardOf({ ...coming, status: 'postponed', postponed: { rescheduled: false, requestedBy: null } });
    expect(waiting.status).toBe('Reporté, date à fixer');
    expect(waiting.lines).toEqual(['Gymnase X, Tours']);
    const moved = cardOf({ ...coming, postponed: { rescheduled: true, requestedBy: null } });
    expect(moved.status).toBe('Reporté à une nouvelle date');
    const missing = cardOf({ ...coming, status: 'missing' });
    expect(missing.status).toBe('Résultat non connu');
    expect(missing.lines).toEqual(['Jeudi 26 novembre']);
  });

  it('changes the image address once the result is in, and only then', () => {
    expect(cardVersion(cardOf(coming))).toBe(cardVersion(cardOf({ ...coming })));
    const result = cardOf({ ...coming, status: 'played', sets: [[25, 20], [25, 20], [25, 20]], score: [3, 0] });
    expect(cardVersion(result)).not.toBe(cardVersion(cardOf(coming)));
  });
});

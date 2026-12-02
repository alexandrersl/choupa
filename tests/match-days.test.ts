import { describe, expect, it } from 'vitest';
import { addDays } from '../site/lib/dates.ts';
import { buildSeason } from '../site/lib/views.ts';
import { calendarMonths, dayFigure, dayLabel, dayPath, isMissingResult, matchDays, openingDay, seasonDays, seasonWeeks } from '../site/lib/match-days.ts';
import { CURRENT_POOL_FIXTURES, parseFixture } from './helpers.ts';

const pools = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data);
const season = buildSeason(pools);
const TODAY = '2026-11-26';

/** The same season with one match of pool E moved to a Saturday and another postponed without a date. */
function editedSeason() {
  const edited = structuredClone(pools);
  const poolE = edited.find((p) => p.pool === 'E')!;
  const [moved, waiting] = poolE.matches.filter((m) => m.date.startsWith('2026-12'));
  moved!.date = '2026-12-05T15:00:00+01:00';
  waiting!.status = 'postponed';
  waiting!.postponed = { rescheduled: false, requestedBy: null };
  return { season: buildSeason(edited), moved: moved!, waiting: waiting! };
}

describe('days of the matches page', () => {
  it('leaves out weekends without matches', () => {
    const days = matchDays(season, '2026-11-23', '2026-11-29').map(({ day }) => day);
    expect(days).toEqual(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']);
  });

  it('keeps a weekend day with a match, and a match waiting for its new date on its original day', () => {
    const { season: edited, moved, waiting } = editedSeason();
    const days = matchDays(edited, '2026-11-30', '2026-12-13');
    expect(days.map(({ day }) => day)).toContain('2026-12-05');
    expect(days.find(({ day }) => day === '2026-12-05')!.matches.map(({ match }) => match.id)).toEqual([moved.id]);
    const day = days.find(({ day }) => day === waiting.date.slice(0, 10))!;
    expect(day.matches.some(({ match }) => match.id === waiting.id)).toBe(true);
  });

  it('recalls a moved match on its original day, when we know it, and lists it on its new day', () => {
    const edited = structuredClone(pools);
    const match = edited.find((p) => p.pool === 'E')!.matches.find((m) => m.date.startsWith('2026-12-0'))!;
    const original = match.date;
    match.status = 'postponed';
    match.date = '2027-02-15T20:30:00+01:00';
    match.postponed = { rescheduled: true, requestedBy: null, originalDate: original };
    const moved = buildSeason(edited);
    const originalDay = matchDays(moved, original.slice(0, 10), original.slice(0, 10))[0]!;
    expect(originalDay.moved.map(({ match: m }) => m.id)).toEqual([match.id]);
    expect(originalDay.matches.some(({ match: m }) => m.id === match.id)).toBe(false);
    expect(matchDays(moved, '2027-02-15', '2027-02-15')[0]!.matches.some(({ match: m }) => m.id === match.id)).toBe(true);
    delete match.postponed.originalDate;
    expect(matchDays(buildSeason(edited), original.slice(0, 10), original.slice(0, 10))[0]!.moved).toEqual([]);
  });

  it('lists every week of the season, Monday first', () => {
    const weeks = seasonWeeks(season);
    expect(weeks.every((week) => new Date(`${week}T12:00:00Z`).getUTCDay() === 1)).toBe(true);
    expect(weeks).toContain('2026-11-23');
    expect(new Set(weeks.map((week, i) => (i === 0 ? 7 : (Date.parse(week) - Date.parse(weeks[i - 1]!)) / 86_400_000)))).toEqual(new Set([7]));
  });

  it('puts every day of the season in the day bar, whole weeks, weekends left out', () => {
    const days = seasonDays(season).map(({ day }) => day);
    const weeks = seasonWeeks(season);
    expect(days[0]).toBe(weeks[0]);
    expect(days.at(-1)).toBe(addDays(weeks.at(-1)!, 4));
    expect(days.length).toBe(weeks.length * 5);
  });

  it('lays out calendar months, Monday first', () => {
    const months = calendarMonths('2026-11-23', '2027-01-05');
    expect(months.map(({ key, label }) => [key, label])).toEqual([
      ['2026-11', 'novembre 2026'],
      ['2026-12', 'décembre 2026'],
      ['2027-01', 'janvier 2027'],
    ]);
    // 1 November 2026 is a Sunday, 1 December a Tuesday.
    expect(months.map(({ offset }) => offset)).toEqual([6, 1, 4]);
    expect(months.map(({ days }) => days.length)).toEqual([30, 31, 31]);
  });

  it('links the days of the main page to it, the others to the page of their week', () => {
    // The main page shows the previous, current and next weeks: 16 November to 6 December.
    expect(dayPath('2026-12-03', TODAY)).toBe('matchs/#jour-2026-12-03');
    expect(dayPath('2026-12-10', TODAY)).toBe('matchs/semaine/2026-12-07/#jour-2026-12-10');
  });

  it('opens on today, the next day shown on a weekend, or the first day with matches of another week', () => {
    const week = matchDays(season, '2026-11-23', '2026-11-29');
    expect(openingDay(week, '2026-11-26')).toBe('2026-11-26');
    expect(openingDay(matchDays(season, '2026-11-23', '2026-12-06'), '2026-11-28')).toBe('2026-11-30');
    expect(openingDay(week, '2026-11-29')).toBe('2026-11-27');
    const later = matchDays(season, '2026-12-07', '2026-12-13');
    expect(openingDay(later, TODAY)).toBe(later.find(({ matches }) => matches.length > 0)!.day);
    expect(openingDay([], TODAY)).toBeNull();
  });

  it('counts the matches of a day, and the results still missing on a past day', () => {
    expect(dayFigure('2026-11-25', TODAY, 0, 0)).toBe('');
    expect(dayFigure('2026-11-25', TODAY, 12, 0)).toBe('12');
    expect(dayFigure('2026-11-25', TODAY, 12, 2)).toBe('10/12');
    expect(dayFigure('2026-11-26', TODAY, 12, 12)).toBe('12');
    expect(dayLabel('2026-11-25', TODAY, 12, 2)).toBe('mercredi 25 novembre, 12 matchs, 2 sans résultat');
    expect(dayLabel('2026-11-26', TODAY, 1, 1)).toBe('jeudi 26 novembre, aujourd’hui, 1 match');
    expect(dayLabel('2026-11-29', TODAY, 0, 0)).toBe('dimanche 29 novembre, aucun match');
  });

  it('does not count a match postponed without a new date as missing its result', () => {
    const { waiting, moved } = editedSeason();
    expect(isMissingResult(waiting)).toBe(false);
    expect(isMissingResult(moved)).toBe(true);
    expect(isMissingResult({ ...moved, status: 'postponed', postponed: { rescheduled: true, requestedBy: null } })).toBe(true);
    expect(isMissingResult({ ...moved, status: 'played' })).toBe(false);
  });
});

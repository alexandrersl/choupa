import type { Match } from '../../core/model.ts';
import { addDays, dayOf, longDay, weekOf, type DayKey } from './dates.ts';
import { awaitingDate, hasResult } from './match-status.ts';
import { matchesBetween, matchDaysWindow, type DatedMatch, type SeasonView } from './views.ts';
import { plural } from './words.ts';

export interface MatchDay {
  day: DayKey;
  matches: DatedMatch[];
  /** Matches first planned on this day and moved to another one, shown as a reminder. */
  moved: DatedMatch[];
}

const isWeekend = (day: DayKey): boolean => [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());

/**
 * Days of the matches page between two days, with their matches. Weekends only appear when a match is
 * played on them (none this season). A postponed match without a new date stays on its original day; once
 * moved, it is on its new day, and recalled on its original day when we know it.
 */
export function matchDays(season: SeasonView, first: DayKey, last: DayKey): MatchDay[] {
  const matches = matchesBetween(season, first, last);
  const moved = season.pools
    .flatMap((pool) => pool.matches.map((match) => ({ match, pool: pool.pool })))
    .filter(({ match }) => match.postponed?.originalDate && dayOf(match.postponed.originalDate) !== dayOf(match.date));
  const days: MatchDay[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) {
    const ofDay = matches.filter(({ match }) => dayOf(match.date) === day);
    const movedFrom = moved.filter(({ match }) => dayOf(match.postponed!.originalDate!) === day);
    if (ofDay.length > 0 || movedFrom.length > 0 || !isWeekend(day)) days.push({ day, matches: ofDay, moved: movedFrom });
  }
  return days;
}

/**
 * Monday of every week of the season with a match (or a match first planned then), plus those of `keep`.
 * Weeks without any match are left out: some archived seasons hold a single match months before the others.
 */
export function seasonWeeks(season: SeasonView, keep: DayKey[] = []): DayKey[] {
  const days = season.pools.flatMap((p) => p.matches.flatMap((m) => [m.date, m.postponed?.originalDate ?? m.date]));
  return [...new Set([...days.map((date) => weekOf(dayOf(date)).start), ...keep.map((day) => weekOf(day).start)])].sort();
}

/** Every day in the day bar: whole weeks of the season (see `seasonWeeks`). */
export function seasonDays(season: SeasonView, keep: DayKey[] = []): MatchDay[] {
  let weeks = weeksOf.get(season);
  if (!weeks) weeksOf.set(season, (weeks = new Map()));
  return seasonWeeks(season, keep).flatMap((week) => {
    let days = weeks.get(week);
    if (!days) weeks.set(week, (days = matchDays(season, week, addDays(week, 6))));
    return days;
  });
}

/** Days of each week of a season, computed once per build: every page of the matches page repeats the day bar. */
const weeksOf = new WeakMap<SeasonView, Map<DayKey, MatchDay[]>>();

export interface CalendarMonth {
  /** "2026-11" */
  key: string;
  /** "novembre 2026" */
  label: string;
  /** Empty cells before the 1st, weeks starting on Monday. */
  offset: number;
  days: DayKey[];
}

const monthName = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' });

/** Months of a calendar holding some days, each with all its days. */
export function calendarMonths(days: DayKey[]): CalendarMonth[] {
  const months: CalendarMonth[] = [];
  for (const key of [...new Set(days.map((day) => day.slice(0, 7)))].sort()) {
    const start = `${key}-01`;
    const monthDays: DayKey[] = [];
    for (let day = start; day.slice(0, 7) === key; day = addDays(day, 1)) monthDays.push(day);
    months.push({
      key,
      label: monthName.format(new Date(`${start}T12:00:00Z`)),
      offset: (new Date(`${start}T12:00:00Z`).getUTCDay() + 6) % 7,
      days: monthDays,
    });
  }
  return months;
}

/**
 * Day the main matches page of a season is built around (see `matchDaysWindow`): today for the current season;
 * for an earlier one, the first day with matches from the same date of that season, so that changing season
 * keeps the same moment of the season.
 */
export function anchorDay(season: SeasonView, today: DayKey, currentSeason: number): DayKey {
  if (season.season === currentSeason) return today;
  const [year, month, day] = today.split('-').map(Number) as [number, number, number];
  const sameDate = new Date(Date.UTC(year - (currentSeason - season.season), month - 1, day)).toISOString().slice(0, 10);
  const days = [...new Set(season.pools.flatMap((p) => p.matches.map((m) => dayOf(m.date))))].sort();
  return days.find((d) => d >= sameDate) ?? days.at(-1) ?? sameDate;
}

/**
 * Path of a day in the matches pages of a season (without the season prefix): the main page or the page of its week.
 * Past seasons have no week pages (a quarter of the site's weight, only useful without JavaScript): their link
 * leads to the bare fragment of the week, readable without styles.
 */
export function dayPath(day: DayKey, anchor: DayKey, weekPages = true): string {
  const { first, last } = matchDaysWindow(anchor);
  if (day >= first && day <= last) return `matchs/#jour-${day}`;
  return `matchs/${weekPages ? 'semaine' : 'jours'}/${weekOf(day).start}/#jour-${day}`;
}

/**
 * Day selected when the page opens: today, or the next day shown when today is not (a weekend),
 * or for a week without today its first day with matches.
 */
export function openingDay(days: MatchDay[], today: DayKey): DayKey | null {
  if (days.length === 0) return null;
  if (today >= days[0]!.day && today <= weekOf(days.at(-1)!.day).end) {
    return (days.find(({ day }) => day >= today) ?? days.at(-1)!).day;
  }
  return (days.find(({ matches }) => matches.length > 0) ?? days[0]!).day;
}

/**
 * Figure under a day: its number of matches, or "results/matches" for a past day still missing results.
 * A match postponed without a new date is not missing a result. Shared with the script that recounts the
 * days when a single pool is shown.
 */
export function dayFigure(day: DayKey, today: DayKey, matches: number, missing: number): string {
  if (matches === 0) return '';
  return day < today && missing > 0 ? `${matches - missing}/${matches}` : String(matches);
}

/** Spoken name of a day chip: "mercredi 2 décembre, aujourd’hui, 12 matchs". */
export function dayLabel(day: DayKey, today: DayKey, matches: number, missing: number): string {
  const figure =
    matches === 0
      ? 'aucun match'
      : day < today && missing > 0
        ? `${plural(matches, 'match')}, ${missing} sans résultat`
        : plural(matches, 'match');
  return `${longDay(day)}${day === today ? ', aujourd’hui' : ''}, ${figure}`;
}

/** A match of a past day whose result should be known: neither entered nor postponed without a new date. */
export const isMissingResult = (match: Match): boolean => !hasResult(match) && !awaitingDate(match);

import type { Match } from '../../core/model.ts';
import { addDays, dayOf, longDay, weekOf, type DayKey } from './dates.ts';
import { matchesBetween, matchDaysWindow, type DatedMatch, type SeasonView } from './views.ts';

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

/** Monday of every week from the first to the last match of the season. */
export function seasonWeeks(season: SeasonView): DayKey[] {
  const days = season.pools.flatMap((p) => p.matches.map((m) => dayOf(m.date))).sort();
  if (days.length === 0) return [];
  const weeks: DayKey[] = [];
  for (let week = weekOf(days[0]!).start; week <= days.at(-1)!; week = addDays(week, 7)) weeks.push(week);
  return weeks;
}

/** Every day of the season in the day bar: whole weeks, from the first to the last match. */
export function seasonDays(season: SeasonView): MatchDay[] {
  const weeks = seasonWeeks(season);
  return weeks.length === 0 ? [] : matchDays(season, weeks[0]!, addDays(weeks.at(-1)!, 6));
}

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

/** Months of a calendar covering two days, each with all its days. */
export function calendarMonths(first: DayKey, last: DayKey): CalendarMonth[] {
  const months: CalendarMonth[] = [];
  for (let start = `${first.slice(0, 7)}-01`; start <= last; ) {
    const days: DayKey[] = [];
    let day = start;
    for (; day.slice(0, 7) === start.slice(0, 7); day = addDays(day, 1)) days.push(day);
    months.push({
      key: start.slice(0, 7),
      label: monthName.format(new Date(`${start}T12:00:00Z`)),
      offset: (new Date(`${start}T12:00:00Z`).getUTCDay() + 6) % 7,
      days,
    });
    start = day;
  }
  return months;
}

/** Path of the matches of a day, on the main matches page or on the page of its week. */
export function dayPath(day: DayKey, today: DayKey): string {
  const { first, last } = matchDaysWindow(today);
  return day >= first && day <= last ? `matchs/#jour-${day}` : `matchs/semaine/${weekOf(day).start}/#jour-${day}`;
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

const plural = (count: number, word: string): string => `${count} ${word}${count > 1 ? 's' : ''}`;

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
export const isMissingResult = (match: Match): boolean =>
  match.status !== 'validated' && match.status !== 'played' && !(match.status === 'postponed' && !match.postponed?.rescheduled);

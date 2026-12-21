/**
 * Display helpers. Match dates are stored in Paris time with their offset
 * ("2026-11-04T20:30:00+01:00"), so their first 10 characters are the Paris calendar day.
 */

/** A calendar day in Paris, "YYYY-MM-DD". Sorts like a date. */
export type DayKey = string;

export const dayOf = (isoDate: string): DayKey => isoDate.slice(0, 10);

/** "20h30" */
export const timeOf = (isoDate: string): string => `${isoDate.slice(11, 13)}h${isoDate.slice(14, 16)}`;

const parisParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function parisDay(instant: Date): DayKey {
  return parisParts.format(instant);
}

const asUtcNoon = (day: DayKey): Date => new Date(`${day}T12:00:00Z`);
const toKey = (date: Date): DayKey => date.toISOString().slice(0, 10);

export function addDays(day: DayKey, days: number): DayKey {
  const date = asUtcNoon(day);
  date.setUTCDate(date.getUTCDate() + days);
  return toKey(date);
}

/** Monday and Sunday of the week containing `day`. */
export function weekOf(day: DayKey): { start: DayKey; end: DayKey } {
  const weekday = (asUtcNoon(day).getUTCDay() + 6) % 7;
  const start = addDays(day, -weekday);
  return { start, end: addDays(start, 6) };
}

const formatters = {
  long: new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }),
  short: new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }),
  dayMonth: new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short' }),
  weekday: new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'short' }),
  day: new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric' }),
};

/** "jeudi 26 novembre" */
export const longDay = (day: DayKey): string => formatters.long.format(asUtcNoon(day));

/** "jeu. 26 nov." */
export const shortDay = (day: DayKey): string => formatters.short.format(asUtcNoon(day));

/** "26 nov." */
export const dayMonth = (day: DayKey): string => formatters.dayMonth.format(asUtcNoon(day));

/** "jeu." */
export const shortWeekday = (day: DayKey): string => formatters.weekday.format(asUtcNoon(day));

/** "2 – 6 nov." or "30 nov. – 4 déc." */
export function dayRange(first: DayKey, last: DayKey): string {
  if (first === last) {
    return formatters.dayMonth.format(asUtcNoon(first));
  }
  const sameMonth = first.slice(0, 7) === last.slice(0, 7);
  const start = sameMonth ? formatters.day.format(asUtcNoon(first)) : formatters.dayMonth.format(asUtcNoon(first));
  return `${start} – ${formatters.dayMonth.format(asUtcNoon(last))}`;
}

const instantFormat = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "26 novembre 2026 à 17:47" */
export const formatInstant = (isoDate: string): string => instantFormat.format(new Date(isoDate));

/** A match lasts about two hours: past that, a match without a result is waiting for it. */
const MATCH_LENGTH_MS = 150 * 60 * 1000;

/**
 * How far a match is from `now`, in words: « Ce soir », « Aujourd’hui », « Demain », « Dans 4 jours », or
 * « Résultat en attente » once it should be over. `null` beyond a week, or for a past day when `pending` is false.
 * Computed in the browser: a page built the day before would show a stale label.
 */
export function relativeWhen(isoDate: string, now: Date, pending = true): string | null {
  if (pending && now.getTime() > new Date(isoDate).getTime() + MATCH_LENGTH_MS) return 'Résultat en attente';
  const days = Math.round((asUtcNoon(dayOf(isoDate)).getTime() - asUtcNoon(parisDay(now)).getTime()) / 86_400_000);
  if (days < 0 || days > 6) return null;
  if (days === 0) return Number(isoDate.slice(11, 13)) >= 18 ? 'Ce soir' : 'Aujourd’hui';
  if (days === 1) return 'Demain';
  return `Dans ${days} jours`;
}

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

/**
 * « Ce soir », « La soirée d’hier » or « La soirée de jeudi ». Also computed in the browser, the page
 * possibly built the day before.
 */
export function eveningTitle(day: DayKey, today: DayKey): string {
  if (day === today) return 'Ce soir';
  if (day === addDays(today, -1)) return 'La soirée d’hier';
  return `La soirée de ${WEEKDAYS[asUtcNoon(day).getUTCDay()]}`;
}

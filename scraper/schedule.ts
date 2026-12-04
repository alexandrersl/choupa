/**
 * When the collection runs, in Paris time. An outside clock starts the collection workflow every 30 minutes
 * (scheduled GitHub workflows are delayed or dropped, see ROADMAP.md) and this plan decides what each tick does.
 * Windows are half-hours wide, so that a tick a few minutes late still lands in its slot.
 */
export interface Plan {
  /** Read the source site and publish if data changed. */
  collect: boolean;
  /** Rebuild the site even without new data: "today" and "this week" are computed at build time. */
  rebuild: boolean;
  /** Enable the workflows again, so that GitHub does not disable them between two seasons. */
  keepalive: boolean;
}

const parisParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function paris(instant: Date): { weekday: number; hour: number; minute: number } {
  const parts = Object.fromEntries(parisParts.formatToParts(instant).map((p) => [p.type, p.value]));
  return { weekday: WEEKDAYS.indexOf(parts.weekday!), hour: Number(parts.hour), minute: Number(parts.minute) };
}

/**
 * What a tick of the clock does at a given instant:
 * - match evenings (Monday to Friday, matches between 20:00 and 21:00): every tick from 22:00 to 00:59;
 * - every day from 7:00 to 21:59: the first tick of every other hour (7:00, 9:00… 21:00);
 * - every morning at 5:30: collect and rebuild; on Mondays, also enable the workflows again.
 */
export function tickPlan(instant: Date): Plan {
  const { weekday, hour, minute } = paris(instant);
  const evening = (weekday >= 1 && weekday <= 5 && hour >= 22) || (weekday >= 2 && weekday <= 6 && hour === 0);
  const daytime = hour >= 7 && hour <= 21 && hour % 2 === 1 && minute < 30;
  const morning = hour === 5 && minute >= 30;
  return { collect: evening || daytime || morning, rebuild: morning, keepalive: morning && weekday === 1 };
}

/**
 * Plan of a run of the collection workflow: a tick of the outside clock follows `tickPlan`; a run started by
 * hand collects and enables the workflows again; a scheduled GitHub run, kept as a backup, collects.
 */
export function runPlan(event: string, tick: boolean, instant: Date): Plan {
  if (event === 'workflow_dispatch') return tick ? tickPlan(instant) : { collect: true, rebuild: false, keepalive: true };
  return { collect: true, rebuild: false, keepalive: false };
}

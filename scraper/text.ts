import { StructureError } from './model.ts';

const MONTHS: Record<string, number> = {
  'janv.': 1, 'janvier': 1,
  'févr.': 2, 'février': 2,
  'mars': 3,
  'avr.': 4, 'avril': 4,
  'mai': 5,
  'juin': 6,
  'juil.': 7, 'juillet': 7,
  'août': 8,
  'sept.': 9, 'septembre': 9,
  'oct.': 10, 'octobre': 10,
  'nov.': 11, 'novembre': 11,
  'déc.': 12, 'décembre': 12,
};

export interface DayDate {
  year: number;
  month: number;
  day: number;
}

/** Parses the source site's date format, e.g. "Mer. 04 Nov. 2026". */
export function parseFrenchDate(text: string): DayDate {
  const match = /^(?:Lun|Mar|Mer|Jeu|Ven|Sam|Dim)\. (\d{2}) (\S+) (\d{4})$/.exec(text);
  const month = match ? MONTHS[match[2]!.toLowerCase()] : undefined;
  if (!match || month === undefined) {
    throw new StructureError(`Date illisible : « ${text} »`);
  }
  return { year: Number(match[3]), month, day: Number(match[1]) };
}

/** Parses the source site's time format, e.g. "20h30". */
export function parseHour(text: string): { hour: number; minute: number } {
  const match = /^(\d{2})h(\d{2})$/.exec(text);
  if (!match) {
    throw new StructureError(`Heure illisible : « ${text} »`);
  }
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

const parisOffsetFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Paris',
  timeZoneName: 'longOffset',
});

function parisOffsetMinutes(utcMs: number): number {
  const label = parisOffsetFormat.formatToParts(utcMs).find((part) => part.type === 'timeZoneName')?.value ?? '';
  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(label);
  if (!match) {
    return 0;
  }
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === '-' ? -minutes : minutes;
}

const pad = (n: number): string => String(n).padStart(2, '0');

function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Wall-clock time in Paris, as ISO 8601 with the offset in force on that day. */
export function parisIso(date: DayDate, hour: number, minute: number): string {
  const wallAsUtc = Date.UTC(date.year, date.month - 1, date.day, hour, minute);
  let offset = parisOffsetMinutes(wallAsUtc - 60 * 60_000);
  offset = parisOffsetMinutes(wallAsUtc - offset * 60_000);
  return `${date.year}-${pad(date.month)}-${pad(date.day)}T${pad(hour)}:${pad(minute)}:00${formatOffset(offset)}`;
}

/** A given instant, as ISO 8601 in Paris time (seconds precision). */
export function instantToParisIso(instant: Date): string {
  const offset = parisOffsetMinutes(instant.getTime());
  const local = new Date(instant.getTime() + offset * 60_000);
  return (
    `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}` +
    `T${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}${formatOffset(offset)}`
  );
}

export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Club of a team, following the rule in CLAUDE.md: the team name without its final number. */
export function clubOf(teamName: string): string {
  return teamName.replace(/\s*\([^()]*\)$/, '').replace(/ \d+$/, '');
}

export function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

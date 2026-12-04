import type { Match } from '../../core/model.ts';

/** A result was entered, validated or not: it counts in the standings, as on the source site. */
export const hasResult = (match: Match): boolean => match.status === 'validated' || match.status === 'played';

/** Postponed and no new date fixed yet. */
export const awaitingDate = (match: Match): boolean => match.status === 'postponed' && !match.postponed?.rescheduled;

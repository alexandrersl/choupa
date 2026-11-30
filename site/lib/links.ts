import type { Venue } from '../../core/model.ts';

/** Route search for a hall, opened by the maps app of the phone (Google Maps link, also handled on iPhone). */
export function directionsUrl(venue: Pick<Venue, 'name' | 'town'>): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.name}, ${venue.town}`)}`;
}

export interface CalendarLinks {
  /** Plain https address of the .ics file, for download and for Outlook. */
  file: string;
  /** Same address with the webcal scheme, opened by the Calendar app on iPhone and Mac. */
  apple: string;
  google: string;
  outlook: string;
}

/** Subscription links for a calendar file published at `fileUrl` (absolute https address). */
export function calendarLinks(fileUrl: string, name: string): CalendarLinks {
  const webcal = fileUrl.replace(/^https?:\/\//, 'webcal://');
  return {
    file: fileUrl,
    apple: webcal,
    google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`,
    outlook: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(fileUrl)}&name=${encodeURIComponent(name)}`,
  };
}

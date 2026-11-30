import type { Venue } from '../../core/model.ts';

export interface DirectionsLink {
  app: 'google' | 'waze' | 'apple' | 'other';
  label: string;
  url: string;
  /** Only meaningful on Android, where `geo:` lets the phone offer every installed maps app. */
  androidOnly: boolean;
}

/**
 * Directions to a hall in each maps app. The hall is searched by name and town: the source site
 * gives no address. Each link opens the app when it is installed, its website otherwise.
 */
export function directionsLinks(venue: Pick<Venue, 'name' | 'town'>): DirectionsLink[] {
  const place = encodeURIComponent(`${venue.name}, ${venue.town}`);
  return [
    { app: 'google', label: 'Google Maps', url: `https://www.google.com/maps/dir/?api=1&destination=${place}`, androidOnly: false },
    { app: 'waze', label: 'Waze', url: `https://waze.com/ul?q=${place}&navigate=yes`, androidOnly: false },
    { app: 'apple', label: 'Plans (Apple)', url: `https://maps.apple.com/?daddr=${place}&dirflg=d`, androidOnly: false },
    { app: 'other', label: 'Autre application', url: `geo:0,0?q=${place}`, androidOnly: true },
  ];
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

const utcBasic = (date: Date): string => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** "Add this event" links of Google Calendar and Outlook (Outlook.com and Microsoft 365 accounts). */
export function addEventLinks(event: { title: string; location: string; details: string; start: Date; end: Date }): {
  google: string;
  outlook: string;
} {
  const google = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${utcBasic(event.start)}/${utcBasic(event.end)}`,
    ctz: 'Europe/Paris',
    location: event.location,
    details: event.details,
  });
  const outlook = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: event.title,
    startdt: event.start.toISOString(),
    enddt: event.end.toISOString(),
    location: event.location,
    body: event.details,
  });
  return {
    google: `https://calendar.google.com/calendar/render?${google}`,
    outlook: `https://outlook.live.com/calendar/0/deeplink/compose?${outlook}`,
  };
}

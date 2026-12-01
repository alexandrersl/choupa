import type { Venue } from '../../core/model.ts';
import type { VenuePlace } from './places.ts';

export interface DirectionsLink {
  app: 'google' | 'waze' | 'apple' | 'other';
  label: string;
  url: string;
  /** Only meaningful on Android, where `geo:` lets the phone offer every installed maps app. */
  androidOnly: boolean;
}

/**
 * Directions to a hall in each maps app, searched by name, address (when known) and town. Each link opens the
 * app when it is installed, its website otherwise.
 */
export function directionsLinks(venue: Pick<Venue, 'name' | 'town'>, place: VenuePlace | null = null): DirectionsLink[] {
  const query = encodeURIComponent([venue.name, place?.address, venue.town].filter(Boolean).join(', '));
  return [
    { app: 'google', label: 'Google Maps', url: `https://www.google.com/maps/dir/?api=1&destination=${query}`, androidOnly: false },
    { app: 'waze', label: 'Waze', url: `https://waze.com/ul?q=${query}&navigate=yes`, androidOnly: false },
    { app: 'apple', label: 'Plans (Apple)', url: `https://maps.apple.com/?daddr=${query}&dirflg=d`, androidOnly: false },
    { app: 'other', label: 'Autre application', url: `geo:0,0?q=${query}`, androidOnly: true },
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


export interface ShareLink {
  app: 'whatsapp' | 'facebook' | 'x' | 'telegram' | 'email';
  label: string;
  url: string;
}

/** Links that share a page in the main messaging apps and networks, for browsers without a share sheet. */
export function shareLinks(pageUrl: string, title: string, text: string): ShareLink[] {
  const url = encodeURIComponent(pageUrl);
  const message = encodeURIComponent(`${text} ${pageUrl}`);
  return [
    { app: 'whatsapp', label: 'WhatsApp', url: `https://wa.me/?text=${message}` },
    { app: 'facebook', label: 'Facebook', url: `https://www.facebook.com/sharer/sharer.php?u=${url}` },
    { app: 'x', label: 'X', url: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${url}` },
    { app: 'telegram', label: 'Telegram', url: `https://t.me/share/url?url=${url}&text=${encodeURIComponent(text)}` },
    { app: 'email', label: 'E-mail', url: `mailto:?subject=${encodeURIComponent(title)}&body=${message}` },
  ];
}

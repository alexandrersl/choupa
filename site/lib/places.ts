/**
 * Position of the halls (`gymnases.json`): written by hand once, from the addresses of the source site's plans
 * page, the IGN geocoder and OpenStreetMap. Add a line when a new hall appears in venues.json.
 */
export type PlacePrecision = 'hall' | 'address' | 'street' | 'town';

export interface VenuePlace {
  /** Key of `venues.json`. */
  id: number;
  /** Postal address, without the hall name and the town; `null` when the source site gives none. */
  address: string | null;
  lat: number;
  lon: number;
  /** The hall itself, its address with a number, its street only, or only the centre of its commune. */
  precision: PlacePrecision;
}

export interface PlacesFile {
  sources: Record<string, string>;
  places: VenuePlace[];
}

/** What the map shows when it is not the hall itself, said under the map. */
export function precisionNote(place: VenuePlace): string | null {
  if (place.precision === 'street') return 'Position approchée, d’après le nom de la rue.';
  if (place.precision === 'town') return 'Position exacte inconnue : la carte montre la commune.';
  return null;
}

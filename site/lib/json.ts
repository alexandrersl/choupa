/**
 * JSON to write inside a <script type="application/json"> element. `<` is escaped so that a value
 * read from the source site, e.g. a team name containing "</script>", cannot end the element early.
 */
export const scriptJson = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c');

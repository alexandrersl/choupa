/** "1er", "2e"… */
export const ordinal = (n: number): string => (n === 1 ? '1er' : `${n}e`);

/** "1 match", "3 matchs". */
export const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? 's' : ''}`;

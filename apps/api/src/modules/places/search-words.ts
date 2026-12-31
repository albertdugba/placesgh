const TRIGRAM_LENGTH = 3;

/** The words of a search with two or more, without punctuation. None when all are too short for the name index. */
export function searchWords(query: string): string[] {
  const words = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const usesIndex = words.some((word) => word.length >= TRIGRAM_LENGTH);

  return words.length > 1 && usesIndex ? words : [];
}

const LEVELS: [RegExp, string][] = [
  [/\bs\.?h\.?t\.?s\b\.?/gi, 'Senior High/Technical School'],
  [/\bs\.?h\.?s\b\.?/gi, 'Senior High School'],
  [/\bj\.?h\.?s\b\.?/gi, 'Junior High School'],
];

const spellOutLevel = (query: string) => LEVELS.reduce((text, [short, full]) => text.replace(short, full), query);

export function spellOutSchool(query: string): string | null {
  const spelledOut = spellOutLevel(query);

  return spelledOut === query ? null : spelledOut.replace(/\bpresby\b/gi, 'Presbyterian').trim();
}

const INSTITUTION =
  /\b(schools?|senior high|junior high|primary|kindergarten|college|university|academy|hospital|clinic|polyclinic|maternity)\b/i;

/** "SDA Senior High Koforidua" asks for a school, not for a church in Koforidua. */
export const namesInstitution = (query: string) => INSTITUTION.test(query);

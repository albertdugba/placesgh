import type { Tags } from './osm-records';
import { firstTagMatch, type TagRule } from './rules';

const TAG_RULES: TagRule[] = [
  ['amenity', ['music_school', 'language_school', 'training'], 'education.training'],
  ['amenity', ['community_centre', 'social_centre'], 'civic.community_centre'],
  ['amenity', ['arts_centre'], 'culture.arts_centre'],
  ['amenity', ['theatre'], 'culture.theatre'],
  ['amenity', ['cinema'], 'culture.cinema'],
  ['tourism', ['hostel'], 'education.hostel'],
  ['leisure', ['park', 'garden'], 'civic.park'],
  ['leisure', ['playground'], 'civic.playground'],
];

const OWN_AMENITIES = new Set(TAG_RULES.filter(([tag]) => tag === 'amenity').flatMap(([, values]) => values));

const OWNED_TOURISM = /^(hotel|guest_house|motel|attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium|artwork|yes)$/;

const OWNED_NAME =
  /incubat|accelerator|maker ?space|hacker ?space|(innovation|tech) hub|fab ?lab|electoral commission|\b(district|circuit|high|magistrates?|law) courts?\b|museum/i;

/**
 * True when another OpenStreetMap importer already keeps this place. Two
 * importers sharing one place would swap its category on every run.
 */
export function ownedElsewhere(tags: Tags, name: string): boolean {
  const otherAmenity = tags.amenity !== undefined && !OWN_AMENITIES.has(tags.amenity) && tags.amenity !== 'student_accommodation';

  return (
    otherAmenity ||
    OWNED_TOURISM.test(tags.tourism ?? '') ||
    tags.leisure === 'resort' ||
    tags.historic !== undefined ||
    tags.boundary !== undefined ||
    tags.government !== undefined ||
    /^(government|coworking)$/.test(tags.office ?? '') ||
    /^(mall|supermarket)$/.test(tags.shop ?? '') ||
    OWNED_NAME.test(name)
  );
}

const SAYS_ONLY_THE_KIND =
  /^(the )?(boys |girls |private |community |communt?y |comunity |town |children'?s? |school )?(hostel|garden|park|playground|play ?ground|cent(re|er)|hall)$/i;

/** What a name must say, for tags mappers often use loosely. */
const MUST_SAY: Record<string, RegExp> = {
  'civic.community_centre':
    /\b(communi\w*|comunity|commun\w*|social|youth|parish|multi-?purpose|club|legion|town council|assembly) ?.*\b(cent(re|er)|hall|club|building|house)\b|\bcent(re|er)$|\bhall$|\bgrounds?$/i,
  'civic.park': /\b(park|gardens?|square|circle|recreation\w*|grounds?|area)\b/i,
  'culture.cinema': /cinema|movie|theat(re|er)|film/i,
  'education.training': /institut|academy|training|school|\bict\b/i,
};

const SCHOOL_GROUND = /\b(school|sch|jhs|shs|d\/a|d\/d|m\/a|institute|college)\b/i;

/** What a name must not say: homes, staff housing and places filed under the wrong tag. */
const MUST_NOT_SAY: Record<string, RegExp> = {
  'civic.community_centre':
    /visa|radio|game|video|printing|digiprints|market|village|farming|mosque|conference|learning|child(ren)?\b|funeral|durbar|residential|\bict\b/i,
  'civic.park': new RegExp(`${SCHOOL_GROUND.source}|beach|resort|reserve|football|church|assemblies|funeral|durbar|parade`, 'i'),
  'civic.playground': new RegExp(`${SCHOOL_GROUND.source}|football|church`, 'i'),
  'culture.theatre': /surgical|operating|college|cafe/i,
  'culture.arts_centre': /welding|community|pastoral|i don.?t know/i,
  'education.hostel':
    /^(?!.*hostel).*(hotel|lodge|\binn\b|resort|guest ?house|rest house|bungalow|\bflats?\b|apartment|rsdnce|sanctuary|falls|warden|\btent\b|\branch\b|\bcourts?\b)/i,
};

function nameFits(category: string, name: string): boolean {
  if (SAYS_ONLY_THE_KIND.test(name)) return false;

  return (MUST_SAY[category]?.test(name) ?? true) && !MUST_NOT_SAY[category]?.test(name);
}

const CLOSED_TO_PUBLIC = new Set(['private', 'no']);

export function classifyEveryday(tags: Tags, name: string): string | null {
  const category = firstTagMatch(TAG_RULES, tags);
  if (!category || CLOSED_TO_PUBLIC.has(tags.access ?? '') || ownedElsewhere(tags, name)) return null;

  return nameFits(category, name) ? category : null;
}

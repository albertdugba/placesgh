import { z } from '@hono/zod-openapi';

const text = z.string().trim().min(1);
const link = z.url({ protocol: /^https?$/ });
const phone = z.object({ number: text, purpose: text.optional(), scope: z.enum(['branch', 'national', 'shared']).optional() });
const contacts = z.object({
  phones: z.array(phone).optional(),
  emails: z.array(z.email()).optional(),
  whatsapp: z.array(text).optional(),
  website: link.optional(),
  booking_url: link.optional(),
  socials: z.record(z.string(), link).optional(),
});
const image = z.object({
  url: link,
  source: z.enum(['wikimedia', 'wikidata', 'osm', 'mapillary']),
  license: text.nullable(),
  attribution: text.nullable(),
  caption: text.optional(),
  thumbnail_url: link.optional(),
});
const service = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]{0,79}$/),
  name: text.optional(),
  booking_url: link.optional(),
  appointment_required: z.boolean().optional(),
  source_url: link.optional(),
  last_verified_at: z.iso.datetime().optional(),
});

export const enrichmentFields = {
  description: text.optional(),
  contacts: contacts.optional(),
  images: z.array(image).optional(),
  services: z.array(service).optional(),
  opening_hours: z.union([text, z.object({ timezone: text, weekly: z.record(z.string(), z.array(text)) })]).optional(),
  landmark: text.optional(),
  directions_text: text.optional(),
  parent_place_id: text.optional(),
};

type Attributes = Record<string, unknown>;

const TEXT_FIELDS = ['description', 'landmark', 'directions_text', 'parent_place_id', 'opening_hours'] as const;

const isObject = (value: unknown): value is Attributes => typeof value === 'object' && value !== null && !Array.isArray(value);
const listOf = (value: unknown): unknown[] => (value === undefined || value === null ? [] : [value].flat());

const withoutMissing = (values: Attributes) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
const unlessEmpty = <Value extends object>(value: Value) => (Object.keys(value).length > 0 ? value : undefined);

function validItems<Item>(schema: z.ZodType<Item>, values: unknown[]): Item[] {
  return values.flatMap((value) => {
    const parsed = schema.safeParse(value);
    return parsed.success ? [parsed.data] : [];
  });
}

function textFields(attributes: Attributes) {
  return Object.fromEntries(TEXT_FIELDS.map((field) => [field, enrichmentFields[field].safeParse(attributes[field]).data]));
}

const phonesFrom = (attributes: Attributes) => listOf(attributes.phone).map((number) => ({ number }));

function contactsFrom(attributes: Attributes) {
  const given = isObject(attributes.contacts) ? { ...attributes, ...attributes.contacts } : attributes;
  const links = Object.fromEntries(
    (['website', 'booking_url', 'socials'] as const).map((field) => [field, contacts.shape[field].safeParse(given[field]).data]),
  );

  return unlessEmpty(
    withoutMissing({
      phones: unlessEmpty(validItems(phone, listOf(given.phones ?? phonesFrom(given)))),
      emails: unlessEmpty(validItems(z.email(), listOf(given.emails ?? given.email))),
      whatsapp: unlessEmpty(validItems(text, listOf(given.whatsapp))),
      ...links,
    }),
  );
}

function imagesFrom(attributes: Attributes, primary: unknown) {
  const images = validItems(image, [primary, ...listOf(attributes.images)]);
  return unlessEmpty(images.filter(({ url }, index) => images.findIndex((other) => other.url === url) === index));
}

export function enrichment(attributes: Attributes, primary: unknown) {
  return withoutMissing({
    ...textFields(attributes),
    contacts: contactsFrom(attributes),
    images: imagesFrom(attributes, primary),
    services: unlessEmpty(validItems(service, listOf(attributes.services))),
  });
}

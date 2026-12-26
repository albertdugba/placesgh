-- Records the church body of churches known only by its short form, such as "PCG Trinity Congregation" or "EP Church".
UPDATE places SET attributes = jsonb_set(places.attributes, '{denomination}', to_jsonb(short_form.denomination)), updated_at = now()
FROM (VALUES
  ('evangelical_presbyterian', '(?i)\ye\.?\s?p\.?\s+church\y'),
  ('presbyterian', '(?i)\ypcg\y'),
  ('assemblies_of_god', '\yA/?G\y'),
  ('christ_apostolic', '(?i)^(?!.*christ alone).*\ycaci?\y'),
  ('lighthouse_chapel', '(?i)\ylci\y'),
  ('jehovahs_witness', '(?i)^jw$'),
  ('latter_day_saints', '(?i)\ylds church\y')
) AS short_form(denomination, pattern)
WHERE places.category = 'religion.church'
  AND places.name ~ short_form.pattern
  AND places.attributes->>'denomination' IS DISTINCT FROM short_form.denomination
  AND (places.attributes->>'denomination' IS NULL OR short_form.denomination IN ('evangelical_presbyterian', 'christ_apostolic'));--> statement-breakpoint
-- The Redeemed Christian Church of God has no body of its own in the data, so its branches get both names.
UPDATE places SET alt_names = places.alt_names || ARRAY[other.name], updated_at = now()
FROM (VALUES
  ('(?i)\yrccg\y', 'Redeemed Christian Church of God'),
  ('(?i)redeemed christian church of god', 'RCCG')
) AS other(pattern, name)
WHERE places.category = 'religion.church'
  AND places.name ~ other.pattern
  AND places.name !~* other.name
  AND NOT other.name = ANY(places.alt_names);

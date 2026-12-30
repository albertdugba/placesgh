ALTER TABLE "places" ADD COLUMN "digital_address_center" jsonb;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "bounds" jsonb;
--> statement-breakpoint
ALTER TABLE places ADD CONSTRAINT valid_address_cell CHECK (
  (digital_address_center IS NULL AND bounds IS NULL)
  OR (
    digital_address IS NOT NULL
    AND digital_address_center IS NOT NULL AND bounds IS NOT NULL
    AND jsonb_typeof(digital_address_center) = 'object'
    AND jsonb_typeof(bounds) = 'object'
    AND digital_address_center ?& ARRAY['lat','lng']
    AND bounds ?& ARRAY['north','south','east','west']
    AND digital_address_center - ARRAY['lat','lng'] = '{}'::jsonb
    AND bounds - ARRAY['north','south','east','west'] = '{}'::jsonb
    AND jsonb_typeof(digital_address_center->'lat') = 'number'
    AND jsonb_typeof(digital_address_center->'lng') = 'number'
    AND jsonb_typeof(bounds->'north') = 'number'
    AND jsonb_typeof(bounds->'south') = 'number'
    AND jsonb_typeof(bounds->'east') = 'number'
    AND jsonb_typeof(bounds->'west') = 'number'
    AND (bounds->>'south')::numeric >= -90 AND (bounds->>'north')::numeric <= 90
    AND (bounds->>'west')::numeric >= -180 AND (bounds->>'east')::numeric <= 180
    AND (digital_address_center->>'lat')::numeric > (bounds->>'south')::numeric
    AND (digital_address_center->>'lat')::numeric < (bounds->>'north')::numeric
    AND (digital_address_center->>'lng')::numeric > (bounds->>'west')::numeric
    AND (digital_address_center->>'lng')::numeric < (bounds->>'east')::numeric
  )
) NOT VALID;
--> statement-breakpoint
ALTER TABLE places VALIDATE CONSTRAINT valid_address_cell;
--> statement-breakpoint
CREATE FUNCTION clear_stale_address_cell() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.digital_address IS DISTINCT FROM NEW.digital_address
     OR NOT ST_Equals(OLD.location::geometry, NEW.location::geometry) THEN
    NEW.digital_address_center := NULL;
    NEW.bounds := NULL;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER invalidate_address_cell BEFORE UPDATE OF digital_address, location ON places
FOR EACH ROW EXECUTE FUNCTION clear_stale_address_cell();

CREATE FUNCTION address_source_for_score(score integer)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE score
    WHEN 60 THEN 'community'
    WHEN 70 THEN 'osm'
    WHEN 85 THEN 'coordinate'
    WHEN 95 THEN 'official'
    WHEN 100 THEN 'field_verified'
    ELSE 'unknown'
  END
$$;
--> statement-breakpoint
LOCK TABLE places IN ACCESS EXCLUSIVE MODE;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM places
    WHERE digital_address_source <> address_source_for_score(digital_address_confidence)
  ) THEN
    RAISE EXCEPTION 'Review inconsistent address priorities before removing the source column';
  END IF;
END $$;
--> statement-breakpoint
DROP TRIGGER place_address_audit ON places;
--> statement-breakpoint
ALTER TABLE places DROP COLUMN digital_address_source;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION record_place_address_change()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.digital_address IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF ROW(OLD.digital_address, OLD.digital_address_confidence, OLD.digital_address_verified_at)
       IS NOT DISTINCT FROM
       ROW(NEW.digital_address, NEW.digital_address_confidence, NEW.digital_address_verified_at) THEN
      RETURN NEW;
    END IF;

    IF OLD.digital_address_locked THEN
      RAISE EXCEPTION 'Digital address is locked';
    END IF;

    IF OLD.digital_address IS DISTINCT FROM NEW.digital_address
       AND OLD.digital_address IS NOT NULL
       AND (NEW.digital_address IS NULL OR NEW.digital_address_confidence <= OLD.digital_address_confidence) THEN
      RAISE EXCEPTION 'Address replacement requires higher priority';
    END IF;
  END IF;

  INSERT INTO place_address_history (
    place_id, previous_address, new_address,
    previous_source, previous_confidence, previous_verified_at,
    source, confidence, verified_at
  ) VALUES (
    NEW.id, OLD.digital_address, NEW.digital_address,
    address_source_for_score(OLD.digital_address_confidence),
    coalesce(OLD.digital_address_confidence, 0), OLD.digital_address_verified_at,
    address_source_for_score(NEW.digital_address_confidence),
    NEW.digital_address_confidence, NEW.digital_address_verified_at
  );

  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER place_address_audit
AFTER INSERT OR UPDATE OF digital_address, digital_address_confidence, digital_address_verified_at
ON places FOR EACH ROW EXECUTE FUNCTION record_place_address_change();

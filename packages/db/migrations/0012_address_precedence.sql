DO $address_schema$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.places'::regclass AND tgname='place_address_audit') THEN
CREATE TABLE "place_address_history" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "place_address_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"place_id" text NOT NULL,
	"previous_address" text,
	"new_address" text,
	"previous_source" text NOT NULL,
	"previous_confidence" integer NOT NULL,
	"previous_verified_at" timestamp with time zone,
	"source" text NOT NULL,
	"confidence" integer NOT NULL,
	"verified_at" timestamp with time zone,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "place_address_review" (
	"place_id" text NOT NULL,
	"candidate" text NOT NULL,
	"source" text NOT NULL,
	"current_address" text,
	"distance_m" real,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "place_address_review_place_id_candidate_source_pk" PRIMARY KEY("place_id","candidate","source")
);

ALTER TABLE "places" ADD COLUMN "digital_address_source" text DEFAULT 'unknown' NOT NULL;
ALTER TABLE "places" ADD COLUMN "digital_address_confidence" integer DEFAULT 0 NOT NULL;
ALTER TABLE "places" ADD COLUMN "digital_address_verified_at" timestamp with time zone;
ALTER TABLE "places" ADD COLUMN "digital_address_locked" boolean DEFAULT false NOT NULL;
ALTER TABLE "place_address_review" ADD CONSTRAINT "place_address_review_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "place_address_history_place_idx" ON "place_address_history" USING btree ("place_id","id");

ALTER TABLE places ADD CONSTRAINT address_score_range CHECK (digital_address_confidence BETWEEN 0 AND 100);


 END IF;
END $address_schema$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION record_place_address_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.digital_address IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF ROW(OLD.digital_address,OLD.digital_address_source,OLD.digital_address_confidence,OLD.digital_address_verified_at)
       IS NOT DISTINCT FROM ROW(NEW.digital_address,NEW.digital_address_source,NEW.digital_address_confidence,NEW.digital_address_verified_at)
       THEN RETURN NEW; END IF;
    IF OLD.digital_address_locked THEN RAISE EXCEPTION 'Digital address is locked'; END IF;
    IF OLD.digital_address IS DISTINCT FROM NEW.digital_address AND OLD.digital_address IS NOT NULL
       AND (NEW.digital_address IS NULL OR NEW.digital_address_confidence <= OLD.digital_address_confidence)
       THEN RAISE EXCEPTION 'Address replacement requires higher priority'; END IF;
  END IF;
  INSERT INTO place_address_history
    (place_id,previous_address,new_address,previous_source,previous_confidence,previous_verified_at,source,confidence,verified_at)
  VALUES (NEW.id,OLD.digital_address,NEW.digital_address,coalesce(OLD.digital_address_source,'unknown'),
    coalesce(OLD.digital_address_confidence,0),OLD.digital_address_verified_at,NEW.digital_address_source,
    NEW.digital_address_confidence,NEW.digital_address_verified_at);
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE OR REPLACE TRIGGER place_address_audit AFTER INSERT OR UPDATE OF digital_address,digital_address_source,digital_address_confidence,digital_address_verified_at
 ON places FOR EACH ROW EXECUTE FUNCTION record_place_address_change();

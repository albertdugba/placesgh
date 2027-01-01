CREATE TABLE "api_sources" (
	"day" date NOT NULL,
	"user_id" text NOT NULL,
	"source" text NOT NULL,
	"country" text NOT NULL,
	"requests" integer NOT NULL,
	"last_at" timestamp with time zone NOT NULL,
	CONSTRAINT "api_sources_day_user_id_source_country_pk" PRIMARY KEY("day","user_id","source","country")
);

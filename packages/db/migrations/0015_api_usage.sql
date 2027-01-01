CREATE TABLE "api_empty_searches" (
	"day" date NOT NULL,
	"categories" text NOT NULL,
	"region_id" text NOT NULL,
	"district_id" text NOT NULL,
	"searched_by" text NOT NULL,
	"searches" integer NOT NULL,
	"last_at" timestamp with time zone NOT NULL,
	CONSTRAINT "api_empty_searches_day_categories_region_id_district_id_searched_by_pk" PRIMARY KEY("day","categories","region_id","district_id","searched_by")
);
--> statement-breakpoint
CREATE TABLE "api_usage" (
	"hour" timestamp with time zone NOT NULL,
	"key_id" text NOT NULL,
	"user_id" text NOT NULL,
	"route" text NOT NULL,
	"status" integer NOT NULL,
	"requests" integer NOT NULL,
	"total_ms" bigint NOT NULL,
	"last_at" timestamp with time zone NOT NULL,
	CONSTRAINT "api_usage_hour_key_id_user_id_route_status_pk" PRIMARY KEY("hour","key_id","user_id","route","status")
);
--> statement-breakpoint
CREATE TABLE "api_visitors" (
	"day" date NOT NULL,
	"visitor" text NOT NULL,
	"ip" text,
	"requests" integer NOT NULL,
	"rate_limited" integer NOT NULL,
	"last_at" timestamp with time zone NOT NULL,
	CONSTRAINT "api_visitors_day_visitor_pk" PRIMARY KEY("day","visitor")
);

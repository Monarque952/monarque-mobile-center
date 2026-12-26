CREATE SCHEMA "mmc";
--> statement-breakpoint
CREATE TABLE "mmc"."platform_metadata" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

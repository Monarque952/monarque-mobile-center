CREATE TABLE "mmc"."notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"source_event_id" text NOT NULL,
	"template_key" text NOT NULL,
	"object_reference" text NOT NULL,
	"channel" text NOT NULL,
	"status" text NOT NULL,
	"payload" jsonb NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mmc"."outbox_events" (
	"id" text PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"aggregate_type" text NOT NULL,
	"aggregate_id" text NOT NULL,
	"aggregate_version" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"available_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_at" timestamp with time zone,
	"last_error" text,
	"correlation_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD COLUMN "revision" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "mmc"."notifications" ADD CONSTRAINT "notifications_account_id_identity_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."notifications" ADD CONSTRAINT "notifications_source_event_id_outbox_events_id_fk" FOREIGN KEY ("source_event_id") REFERENCES "mmc"."outbox_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_event_account_channel_unique" ON "mmc"."notifications" USING btree ("source_event_id","account_id","channel");--> statement-breakpoint
CREATE UNIQUE INDEX "outbox_events_aggregate_version_unique" ON "mmc"."outbox_events" USING btree ("aggregate_type","aggregate_id","aggregate_version");
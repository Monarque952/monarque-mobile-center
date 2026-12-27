CREATE TABLE "mmc"."notification_deliveries" (
	"id" text PRIMARY KEY NOT NULL,
	"source_event_id" text NOT NULL,
	"account_id" text NOT NULL,
	"channel" text NOT NULL,
	"status" text NOT NULL,
	"provider_message_id" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "mmc"."notification_deliveries" ADD CONSTRAINT "notification_deliveries_source_event_id_outbox_events_id_fk" FOREIGN KEY ("source_event_id") REFERENCES "mmc"."outbox_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."notification_deliveries" ADD CONSTRAINT "notification_deliveries_account_id_identity_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notification_deliveries_event_account_channel_unique" ON "mmc"."notification_deliveries" USING btree ("source_event_id","account_id","channel");
ALTER TABLE "mmc"."identity_accounts" ADD COLUMN "city" text;
--> statement-breakpoint
ALTER TABLE "mmc"."identity_accounts" ADD COLUMN "address" text;
--> statement-breakpoint
CREATE TABLE "mmc"."account_notification_preferences" (
	"account_id" text PRIMARY KEY NOT NULL,
	"in_app_enabled" boolean DEFAULT true NOT NULL,
	"email_enabled" boolean DEFAULT true NOT NULL,
	"whatsapp_enabled" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mmc"."account_notification_preferences" ADD CONSTRAINT "account_notification_preferences_account_id_identity_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;

CREATE TABLE "mmc"."callback_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"customer_account_id" text NOT NULL,
	"service_request_id" text,
	"reason" text NOT NULL,
	"preferred_channel" text NOT NULL,
	"status" text NOT NULL,
	"handled_by" text,
	"handled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mmc"."service_feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"customer_account_id" text NOT NULL,
	"service_case_id" text NOT NULL,
	"rating" integer NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mmc"."service_requests" ADD COLUMN "campaign_code" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_requests" ADD COLUMN "referral_code" text;--> statement-breakpoint
ALTER TABLE "mmc"."callback_requests" ADD CONSTRAINT "callback_requests_customer_account_id_identity_accounts_id_fk" FOREIGN KEY ("customer_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."callback_requests" ADD CONSTRAINT "callback_requests_service_request_id_service_requests_id_fk" FOREIGN KEY ("service_request_id") REFERENCES "mmc"."service_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."callback_requests" ADD CONSTRAINT "callback_requests_handled_by_identity_accounts_id_fk" FOREIGN KEY ("handled_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_feedback" ADD CONSTRAINT "service_feedback_customer_account_id_identity_accounts_id_fk" FOREIGN KEY ("customer_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_feedback" ADD CONSTRAINT "service_feedback_service_case_id_service_cases_id_fk" FOREIGN KEY ("service_case_id") REFERENCES "mmc"."service_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "callback_requests_customer_status_idx" ON "mmc"."callback_requests" USING btree ("customer_account_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "service_feedback_case_unique" ON "mmc"."service_feedback" USING btree ("service_case_id");--> statement-breakpoint
CREATE INDEX "service_feedback_customer_idx" ON "mmc"."service_feedback" USING btree ("customer_account_id","created_at");
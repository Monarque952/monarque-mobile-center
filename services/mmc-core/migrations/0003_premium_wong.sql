CREATE TABLE "mmc"."diagnostics" (
	"id" text PRIMARY KEY NOT NULL,
	"service_case_id" text NOT NULL,
	"revision" integer NOT NULL,
	"summary" text NOT NULL,
	"findings" text NOT NULL,
	"recommended_action" text NOT NULL,
	"prepared_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mmc"."service_quotes" (
	"id" text PRIMARY KEY NOT NULL,
	"service_case_id" text NOT NULL,
	"revision" integer NOT NULL,
	"currency" text NOT NULL,
	"total_minor" numeric(20, 0) NOT NULL,
	"line_items" jsonb NOT NULL,
	"terms" text NOT NULL,
	"status" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_at" timestamp with time zone,
	"decided_by" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mmc"."diagnostics" ADD CONSTRAINT "diagnostics_service_case_id_service_cases_id_fk" FOREIGN KEY ("service_case_id") REFERENCES "mmc"."service_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."diagnostics" ADD CONSTRAINT "diagnostics_prepared_by_identity_accounts_id_fk" FOREIGN KEY ("prepared_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_quotes" ADD CONSTRAINT "service_quotes_service_case_id_service_cases_id_fk" FOREIGN KEY ("service_case_id") REFERENCES "mmc"."service_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_quotes" ADD CONSTRAINT "service_quotes_decided_by_identity_accounts_id_fk" FOREIGN KEY ("decided_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_quotes" ADD CONSTRAINT "service_quotes_created_by_identity_accounts_id_fk" FOREIGN KEY ("created_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "diagnostics_case_revision_unique" ON "mmc"."diagnostics" USING btree ("service_case_id","revision");--> statement-breakpoint
CREATE UNIQUE INDEX "service_quotes_case_revision_unique" ON "mmc"."service_quotes" USING btree ("service_case_id","revision");
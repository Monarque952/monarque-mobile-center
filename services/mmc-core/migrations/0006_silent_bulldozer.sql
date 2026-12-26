CREATE TABLE "mmc"."warranty_cases" (
	"id" text PRIMARY KEY NOT NULL,
	"client_account_id" text NOT NULL,
	"service_case_id" text,
	"external_order_id" text,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"status" text NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"eligibility_status" text NOT NULL,
	"assigned_agent_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "warranty_cases_one_origin" CHECK (("mmc"."warranty_cases"."service_case_id" IS NOT NULL) <> ("mmc"."warranty_cases"."external_order_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "mmc"."warranty_resolutions" (
	"id" text PRIMARY KEY NOT NULL,
	"warranty_case_id" text NOT NULL,
	"revision" integer NOT NULL,
	"resolution_type" text NOT NULL,
	"description" text NOT NULL,
	"status" text NOT NULL,
	"created_by" text NOT NULL,
	"decided_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "mmc"."warranty_state_events" (
	"id" text PRIMARY KEY NOT NULL,
	"warranty_case_id" text NOT NULL,
	"from_state" text,
	"to_state" text NOT NULL,
	"actor_account_id" text NOT NULL,
	"reason" text,
	"evidence_ref" text,
	"correlation_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mmc"."warranty_cases" ADD CONSTRAINT "warranty_cases_client_account_id_identity_accounts_id_fk" FOREIGN KEY ("client_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."warranty_cases" ADD CONSTRAINT "warranty_cases_service_case_id_service_cases_id_fk" FOREIGN KEY ("service_case_id") REFERENCES "mmc"."service_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."warranty_cases" ADD CONSTRAINT "warranty_cases_assigned_agent_id_identity_accounts_id_fk" FOREIGN KEY ("assigned_agent_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."warranty_resolutions" ADD CONSTRAINT "warranty_resolutions_warranty_case_id_warranty_cases_id_fk" FOREIGN KEY ("warranty_case_id") REFERENCES "mmc"."warranty_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."warranty_resolutions" ADD CONSTRAINT "warranty_resolutions_created_by_identity_accounts_id_fk" FOREIGN KEY ("created_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."warranty_resolutions" ADD CONSTRAINT "warranty_resolutions_decided_by_identity_accounts_id_fk" FOREIGN KEY ("decided_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."warranty_state_events" ADD CONSTRAINT "warranty_state_events_warranty_case_id_warranty_cases_id_fk" FOREIGN KEY ("warranty_case_id") REFERENCES "mmc"."warranty_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."warranty_state_events" ADD CONSTRAINT "warranty_state_events_actor_account_id_identity_accounts_id_fk" FOREIGN KEY ("actor_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "warranty_resolutions_case_revision_unique" ON "mmc"."warranty_resolutions" USING btree ("warranty_case_id","revision");
CREATE TABLE "mmc"."customer_devices" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_account_id" text NOT NULL,
	"category" text NOT NULL,
	"brand" text,
	"model" text,
	"serial_number" text,
	"imei" text,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mmc"."service_cases" (
	"id" text PRIMARY KEY NOT NULL,
	"customer_account_id" text NOT NULL,
	"device_id" text NOT NULL,
	"case_type" text NOT NULL,
	"state" text NOT NULL,
	"title" text NOT NULL,
	"problem_description" text NOT NULL,
	"ownership_proof_status" text NOT NULL,
	"assigned_technician_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "mmc"."service_state_events" (
	"id" text PRIMARY KEY NOT NULL,
	"case_id" text NOT NULL,
	"from_state" text,
	"to_state" text NOT NULL,
	"actor_account_id" text NOT NULL,
	"reason" text,
	"evidence_ref" text,
	"correlation_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mmc"."customer_devices" ADD CONSTRAINT "customer_devices_owner_account_id_identity_accounts_id_fk" FOREIGN KEY ("owner_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD CONSTRAINT "service_cases_customer_account_id_identity_accounts_id_fk" FOREIGN KEY ("customer_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD CONSTRAINT "service_cases_device_id_customer_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "mmc"."customer_devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD CONSTRAINT "service_cases_assigned_technician_id_identity_accounts_id_fk" FOREIGN KEY ("assigned_technician_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_state_events" ADD CONSTRAINT "service_state_events_case_id_service_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "mmc"."service_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_state_events" ADD CONSTRAINT "service_state_events_actor_account_id_identity_accounts_id_fk" FOREIGN KEY ("actor_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;
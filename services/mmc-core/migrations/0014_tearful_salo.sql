CREATE TABLE "mmc"."service_catalog" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"category" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"default_case_type" text,
	"requires_device" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mmc"."service_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"customer_account_id" text NOT NULL,
	"service_id" text NOT NULL,
	"device_id" text,
	"channel" text NOT NULL,
	"title" text NOT NULL,
	"problem_description" text NOT NULL,
	"priority" text NOT NULL,
	"source" text NOT NULL,
	"state" text NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"rejection_reason" text,
	"service_case_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD COLUMN "service_request_id" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_requests" ADD CONSTRAINT "service_requests_customer_account_id_identity_accounts_id_fk" FOREIGN KEY ("customer_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_requests" ADD CONSTRAINT "service_requests_service_id_service_catalog_id_fk" FOREIGN KEY ("service_id") REFERENCES "mmc"."service_catalog"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_requests" ADD CONSTRAINT "service_requests_device_id_customer_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "mmc"."customer_devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "service_catalog_code_unique" ON "mmc"."service_catalog" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "service_requests_service_case_unique" ON "mmc"."service_requests" USING btree ("service_case_id");--> statement-breakpoint
CREATE INDEX "service_requests_customer_state_idx" ON "mmc"."service_requests" USING btree ("customer_account_id","state");--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD CONSTRAINT "service_cases_service_request_id_service_requests_id_fk" FOREIGN KEY ("service_request_id") REFERENCES "mmc"."service_requests"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "mmc"."service_catalog" ("id", "code", "category", "name", "description", "default_case_type", "requires_device", "active") VALUES
('00000000-0000-4000-8000-000000000001', 'SMARTPHONE_REPAIR', 'SMARTPHONE', 'Diagnostic et réparation smartphone', 'Diagnostic, réparation et remise en service de smartphones.', 'REPAIR', true, true),
('00000000-0000-4000-8000-000000000002', 'COMPUTER_MAINTENANCE', 'COMPUTER', 'Maintenance informatique', 'Maintenance, diagnostic et réparation d''ordinateurs Windows, macOS et Linux.', 'MAINTENANCE', true, true),
('00000000-0000-4000-8000-000000000003', 'LEGAL_UNLOCK', 'SOFTWARE', 'Déblocage logiciel autorisé', 'Traitement manuel soumis à la vérification de propriété ou d''autorisation.', 'UNLOCK', true, true),
('00000000-0000-4000-8000-000000000004', 'SURVEILLANCE_ASSESSMENT', 'SURVEILLANCE', 'Évaluation de système de surveillance', 'Évaluation et devis manuel pour installation ou maintenance de systèmes de surveillance.', 'MAINTENANCE', false, true)
ON CONFLICT ("code") DO NOTHING;

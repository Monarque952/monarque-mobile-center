CREATE TABLE "mmc"."appointments" (
	"id" text PRIMARY KEY NOT NULL,
	"service_request_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"state" text NOT NULL,
	"reason" text,
	"requested_by" text NOT NULL,
	"confirmed_by" text,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "mmc"."field_assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"service_request_id" text NOT NULL,
	"appointment_id" text NOT NULL,
	"technician_account_id" text NOT NULL,
	"state" text NOT NULL,
	"assigned_by" text NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"arrived_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"completion_report" text,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mmc"."field_visit_events" (
	"id" text PRIMARY KEY NOT NULL,
	"assignment_id" text NOT NULL,
	"event_type" text NOT NULL,
	"actor_account_id" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"report" text,
	"evidence_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mmc"."service_locations" (
	"id" text PRIMARY KEY NOT NULL,
	"customer_account_id" text NOT NULL,
	"zone_id" text,
	"label" text NOT NULL,
	"address_line" text NOT NULL,
	"city" text NOT NULL,
	"landmark" text,
	"latitude" numeric(10, 7) NOT NULL,
	"longitude" numeric(10, 7) NOT NULL,
	"accuracy_meters" numeric(10, 2) NOT NULL,
	"source" text NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"consent_version" text NOT NULL,
	"consented_at" timestamp with time zone NOT NULL,
	"coverage_status" text NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mmc"."service_zones" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"city" text NOT NULL,
	"name" text NOT NULL,
	"center_latitude" numeric(10, 7) NOT NULL,
	"center_longitude" numeric(10, 7) NOT NULL,
	"radius_meters" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mmc"."technician_availability" (
	"id" text PRIMARY KEY NOT NULL,
	"technician_account_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"state" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mmc"."service_requests" ADD COLUMN "service_location_id" text;--> statement-breakpoint
ALTER TABLE "mmc"."appointments" ADD CONSTRAINT "appointments_service_request_id_service_requests_id_fk" FOREIGN KEY ("service_request_id") REFERENCES "mmc"."service_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."appointments" ADD CONSTRAINT "appointments_requested_by_identity_accounts_id_fk" FOREIGN KEY ("requested_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."appointments" ADD CONSTRAINT "appointments_confirmed_by_identity_accounts_id_fk" FOREIGN KEY ("confirmed_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."field_assignments" ADD CONSTRAINT "field_assignments_service_request_id_service_requests_id_fk" FOREIGN KEY ("service_request_id") REFERENCES "mmc"."service_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."field_assignments" ADD CONSTRAINT "field_assignments_appointment_id_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "mmc"."appointments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."field_assignments" ADD CONSTRAINT "field_assignments_technician_account_id_identity_accounts_id_fk" FOREIGN KEY ("technician_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."field_assignments" ADD CONSTRAINT "field_assignments_assigned_by_identity_accounts_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."field_visit_events" ADD CONSTRAINT "field_visit_events_assignment_id_field_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "mmc"."field_assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."field_visit_events" ADD CONSTRAINT "field_visit_events_actor_account_id_identity_accounts_id_fk" FOREIGN KEY ("actor_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_locations" ADD CONSTRAINT "service_locations_customer_account_id_identity_accounts_id_fk" FOREIGN KEY ("customer_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_locations" ADD CONSTRAINT "service_locations_zone_id_service_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "mmc"."service_zones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."technician_availability" ADD CONSTRAINT "technician_availability_technician_account_id_identity_accounts_id_fk" FOREIGN KEY ("technician_account_id") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."technician_availability" ADD CONSTRAINT "technician_availability_created_by_identity_accounts_id_fk" FOREIGN KEY ("created_by") REFERENCES "mmc"."identity_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appointments_request_idx" ON "mmc"."appointments" USING btree ("service_request_id","state");--> statement-breakpoint
CREATE UNIQUE INDEX "field_assignments_active_request_unique" ON "mmc"."field_assignments" USING btree ("service_request_id");--> statement-breakpoint
CREATE INDEX "field_assignments_technician_state_idx" ON "mmc"."field_assignments" USING btree ("technician_account_id","state");--> statement-breakpoint
CREATE INDEX "service_locations_customer_active_idx" ON "mmc"."service_locations" USING btree ("customer_account_id","archived_at");--> statement-breakpoint
CREATE UNIQUE INDEX "service_zones_code_unique" ON "mmc"."service_zones" USING btree ("code");--> statement-breakpoint
CREATE INDEX "technician_availability_window_idx" ON "mmc"."technician_availability" USING btree ("technician_account_id","starts_at","ends_at");--> statement-breakpoint
ALTER TABLE "mmc"."service_requests" ADD CONSTRAINT "service_requests_service_location_id_service_locations_id_fk" FOREIGN KEY ("service_location_id") REFERENCES "mmc"."service_locations"("id") ON DELETE no action ON UPDATE no action;
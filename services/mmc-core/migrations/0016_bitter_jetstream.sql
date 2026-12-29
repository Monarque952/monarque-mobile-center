ALTER TABLE "mmc"."service_cases" ADD COLUMN "service_channel" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD COLUMN "service_location_id" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD COLUMN "appointment_id" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD COLUMN "field_assignment_id" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_quotes" ADD COLUMN "service_request_id" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_quotes" ADD COLUMN "service_id" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_quotes" ADD COLUMN "travel_fee_minor" numeric(20, 0) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "mmc"."service_requests" ADD COLUMN "appointment_id" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_requests" ADD COLUMN "field_assignment_id" text;--> statement-breakpoint
ALTER TABLE "mmc"."service_cases" ADD CONSTRAINT "service_cases_service_location_id_service_locations_id_fk" FOREIGN KEY ("service_location_id") REFERENCES "mmc"."service_locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_quotes" ADD CONSTRAINT "service_quotes_service_request_id_service_requests_id_fk" FOREIGN KEY ("service_request_id") REFERENCES "mmc"."service_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mmc"."service_quotes" ADD CONSTRAINT "service_quotes_service_id_service_catalog_id_fk" FOREIGN KEY ("service_id") REFERENCES "mmc"."service_catalog"("id") ON DELETE no action ON UPDATE no action;
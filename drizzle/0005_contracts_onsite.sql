CREATE TABLE IF NOT EXISTS "cleaning_contracts" (
  "id" text PRIMARY KEY NOT NULL,
  "ref" text NOT NULL,
  "number" text,
  "customer_id" text NOT NULL REFERENCES "users"("id"),
  "status" text DEFAULT 'requested' NOT NULL,
  "service_slug" text NOT NULL,
  "organisation" text,
  "property_type" text NOT NULL,
  "bedrooms" integer,
  "bathrooms" integer,
  "size_sqm" integer,
  "area" text NOT NULL,
  "address" text NOT NULL,
  "frequency" text NOT NULL,
  "visit_days" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "time_window" text,
  "term_months" integer NOT NULL,
  "start_date" text,
  "end_date" text,
  "access" text NOT NULL,
  "onsite_name" text,
  "onsite_phone" text,
  "contact_name" text NOT NULL,
  "contact_phone" text NOT NULL,
  "contact_email" text,
  "customer_notes" text,
  "scope" text,
  "visit_cents" integer,
  "monthly_cents" integer,
  "extra_terms" text,
  "offered_at" timestamp with time zone,
  "accepted_at" timestamp with time zone,
  "accepted_name" text,
  "ended_reason" text,
  "is_demo" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cleaning_contracts_ref_unique" ON "cleaning_contracts" ("ref");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cleaning_contracts_number_unique" ON "cleaning_contracts" ("number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cleaning_contracts_customer_idx" ON "cleaning_contracts" ("customer_id");
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "contract_id" text;
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "onsite_confirmed" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "onsite_name" text;
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "onsite_phone" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "contract_id" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "billing_month" text;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_contract_month_unique" ON "invoices" ("contract_id", "billing_month");
--> statement-breakpoint
ALTER TABLE "cleaning_contracts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE "cleaning_contracts" FROM anon, authenticated';
  END IF;
END $$;

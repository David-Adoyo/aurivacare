ALTER TABLE "invoice_lines" ADD COLUMN IF NOT EXISTS "tax_type" text DEFAULT 'D' NOT NULL;
--> statement-breakpoint
ALTER TABLE "invoice_lines" ADD COLUMN IF NOT EXISTS "item_code" text;
--> statement-breakpoint
ALTER TABLE "invoice_lines" ADD COLUMN IF NOT EXISTS "gross_unit_cents" integer;
--> statement-breakpoint
ALTER TABLE "invoice_lines" ADD COLUMN IF NOT EXISTS "gross_cents" integer;
--> statement-breakpoint
ALTER TABLE "invoice_lines" ADD COLUMN IF NOT EXISTS "tax_cents" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE "invoice_lines" SET
  "tax_type" = CASE WHEN "vat_rate" > 0 THEN 'B' ELSE 'D' END,
  "gross_unit_cents" = "unit_cents" + ROUND("unit_cents" * "vat_rate")::integer,
  "gross_cents" = "quantity" * ("unit_cents" + ROUND("unit_cents" * "vat_rate")::integer),
  "tax_cents" = "quantity" * ROUND("unit_cents" * "vat_rate")::integer
WHERE "gross_cents" IS NULL;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "kind" text DEFAULT 'invoice' NOT NULL;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "original_invoice_id" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "credit_reason" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "tax_inclusive" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "vat_registered" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_invoice_no" integer;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_etims_invoice_no_uq" ON "invoices" ("etims_invoice_no");
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_rcpt_no" integer;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_total_rcpt_no" integer;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_internal_data" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_signature" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_sdc_id" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_mrc_no" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_signed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_source" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_error" text;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_attempts" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "etims_last_attempt_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "etims_items" (
	"key" text PRIMARY KEY NOT NULL,
	"item_code" text NOT NULL,
	"item_class_code" text NOT NULL,
	"tax_type" text NOT NULL,
	"name" text NOT NULL,
	"registered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "etims_items_code_uq" ON "etims_items" ("item_code");
--> statement-breakpoint
ALTER TABLE "etims_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "etims_device" (
	"id" text PRIMARY KEY NOT NULL,
	"env" text NOT NULL,
	"tin" text NOT NULL,
	"branch_id" text NOT NULL,
	"device_serial" text NOT NULL,
	"sdc_id" text,
	"mrc_no" text,
	"cmc_key" text,
	"initialized_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "etims_device" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "receipt_number" text;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payments_receipt_number_uq" ON "payments" ("receipt_number");
--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "receipt_emailed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "emailed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "emailed_to" text;

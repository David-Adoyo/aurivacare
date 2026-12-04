ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "number" text;
--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "subtotal_cents" integer;
--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "vat_cents" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "payment_terms" text;
--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "notes" text;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "quotes_number_unique" ON "quotes" ("number");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quote_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"quote_id" text NOT NULL REFERENCES "quotes"("id") ON DELETE CASCADE,
	"position" integer DEFAULT 0 NOT NULL,
	"description" text NOT NULL,
	"quantity" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_cents" integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quote_lines_quote_idx" ON "quote_lines" ("quote_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "letter_templates" (
	"key" text PRIMARY KEY NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quote_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "letter_templates" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
		REVOKE ALL ON TABLE "quote_lines", "letter_templates" FROM anon, authenticated;
	END IF;
END $$;

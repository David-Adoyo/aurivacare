ALTER TABLE "shifts" ADD COLUMN IF NOT EXISTS "break_minutes" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "shifts" ADD COLUMN IF NOT EXISTS "clock_in_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "shifts" ADD COLUMN IF NOT EXISTS "clock_out_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "shifts" ADD COLUMN IF NOT EXISTS "hours_source" text;
--> statement-breakpoint
ALTER TABLE "shifts" ADD COLUMN IF NOT EXISTS "notes" text;
--> statement-breakpoint
ALTER TABLE "shifts" ADD COLUMN IF NOT EXISTS "created_by" text;
--> statement-breakpoint
ALTER TABLE "shifts" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shifts_employee_date_idx" ON "shifts" ("employee_id","date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shifts_date_idx" ON "shifts" ("date");

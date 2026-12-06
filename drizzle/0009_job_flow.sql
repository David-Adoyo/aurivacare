CREATE TABLE IF NOT EXISTS "job_messages" (
	"key" text PRIMARY KEY NOT NULL,
	"booking_id" text,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_messages_booking_idx" ON "job_messages" ("booking_id");
--> statement-breakpoint
ALTER TABLE "job_messages" ENABLE ROW LEVEL SECURITY;

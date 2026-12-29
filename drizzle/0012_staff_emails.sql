CREATE TABLE IF NOT EXISTS "staff_emails" (
  "id" text PRIMARY KEY NOT NULL,
  "sender_user_id" text NOT NULL,
  "sender_name" text NOT NULL,
  "from_address" text NOT NULL,
  "to_addresses" text NOT NULL,
  "cc_addresses" text,
  "subject" text NOT NULL,
  "body" text NOT NULL,
  "attachment_names" text,
  "status" text NOT NULL,
  "provider_ref" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_emails_sender_idx" ON "staff_emails" ("sender_user_id", "created_at");

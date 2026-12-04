# Data model

The source of truth is `src/server/db/schema.ts` (Drizzle). Migrations are in `drizzle/`. Every table uses UUID keys and `created_at`. Demo rows carry `is_demo = true` and are never seeded in production.

| Area | Tables |
|---|---|
| Identity | `users`, `user_roles`, `sessions` (token SHA-256 only), `otp_codes` (HMAC only), `rate_limits` |
| Governance | `audit_logs` (append-only), `feature_flags`, `service_settings`, `service_areas`, `seo_metadata`, `redirects`, `counters` |
| Comms | `notifications` (every SMS/email, sent or sandboxed), `contact_messages`, `leads` (out-of-area) |
| Files | `attachments`: private; served only via short-lived HMAC-signed URLs after an ownership check |
| Customers | `customer_properties`, `bookings`, `recurring_plans`, `status_history`, `quote_requests`, `quotes`, `reviews`, `complaints` |
| Money | `invoices`, `invoice_lines`, `payments`, `payment_events` (raw callback log), `refunds`, `payouts` |
| Partners | `partner_companies`, `partner_documents`, `partner_badges` (with expiry), `opportunities`, `partner_quotations`, `awards`, `work_orders`, `completion_evidence` |
| People | `vacancies`, `job_applications`, `interviews`, `training_modules`, `training_completions`, `employees`, `shifts` |

## State machines (`src/lib/states.ts`)
Transitions not listed are rejected by the server, and every change writes `status_history`.

- **Booking:**
  - submitted → under_review → quoted → accepted (invoice issued) → scheduled → assigned → in_progress → completed → reviewed
  - Side paths: cancelled, rescheduled, disputed and refunded.
- **Payment:** pending → paid | failed | cancelled, and paid → refunded. The callback amount must equal the requested amount, otherwise the payment is flagged for review.
- **Invoice:** issued → part_paid → paid, computed from `paid_cents` in SQL.
- **Opportunity:** draft → open → closed → awarded | cancelled. Awarding creates an `award` and a `work_order`, and marks the other quotations `not_selected`.
- **Work order:** scheduled → in_progress → evidence_submitted → signed_off (payout created) → closed. Any stage can go to `issue`.
- **Application:** new → under_review → shortlisted → interview → assessment → reference_checks → offer → accepted → onboarding → active.
  - One optional step can be skipped.
  - An application can be rejected at any stage, and the applicant can withdraw.
  - Hiring creates an `employees` row (`AUV-E0001`).

# Permissions matrix

Generated from `src/server/auth/permissions.ts` (the single source of truth). R read · W write · A approve · V reveal (logged) · X export. Blank = denied (and the attempt is audited).

Every admin page calls `guard(resource)` and every admin server action re-checks `requireStaff(resource, action)`; hiding a menu item is never the only control. Staff need a completed second-step code (MFA) for any admin access.

| Resource | super_admin | operations | partner_manager | recruitment | support | finance | seo_editor | auditor |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| audit | RWAVX |  |  |  |  |  |  | R |
| bookings | RWAVX | RW | R |  | R | R |  | R |
| complaints | RWAVX | RW |  |  | RW |  |  | R |
| contracts | RWAVX | RW |  |  | R | R |  | R |
| customer_contact | RWAVX | R |  |  | V |  |  |  |
| dashboard | RWAVX | R | R | R | R | R |  | R |
| flags | RWAVX |  |  |  |  |  |  | R |
| invoices | RWAVX | R |  |  | R | RWX |  | R |
| letters | RWAVX | RW | RW | RW | RW | R |  | R |
| opportunities | RWAVX | RWA | RWA |  |  |  |  | R |
| partners | RWAVX | R | RWA |  |  |  |  | R |
| payments | RWAVX | R |  |  | R | RWA |  | R |
| payouts | RWAVX |  | R |  |  | RWA |  | R |
| quotes | RWAVX | RW |  |  | R |  |  | R |
| recruitment | RWAVX |  |  | RW |  |  |  |  |
| reviews | RWAVX | RW |  |  | RW |  |  | R |
| scheduling | RWAVX | RW |  |  |  | RX |  |  |
| seo | RWAVX |  |  |  |  |  | RW | R |
| settings | RWAVX | RW |  |  |  |  |  | R |
| support | RWAVX | R |  |  | RW |  |  | R |
| training | RWAVX |  |  | RW |  |  |  |  |
| users | RWAVX |  |  |  |  |  |  |  |
| vacancies | RWAVX |  |  | RW |  |  |  |  |
| work_orders | RWAVX | RW | RW |  |  |  |  | R |

Portal roles (customer, partner, applicant, employee) never reach `/admin`. They see only their own records: every portal query is scoped by the session user id, and partners see opportunities through the `MaskedOpportunity` type, which has no client fields until the award.

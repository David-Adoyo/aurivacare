
## Automatic invoices and receipts by email

No staff step is needed:

- **Invoice**: emailed the moment it is issued. That happens when a customer accepts a booking price, accepts a quotation, or a contract month is billed.
- **Receipt**: emailed the moment an M-Pesa payment is confirmed. Each receipt gets its own number, `AUV-RCT-YYYY-NNNNN`.

Each email has the branded document attached as a PDF, plus a link to the live page. It goes to the customer's account email, or else the email given on the booking, quotation or contract. Replies go to the Support email set in Admin → Settings.

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Sends the emails. |
| `EMAIL_FROM` | Sender address, e.g. `AUVIRA <no-reply@auvira.co.ke>`. Must be on the domain verified in Resend. |
| `EMAIL_SENDING` | Set to `paused` to log emails without sending them. Delete it once the domain is verified. |
| `APP_URL` | Base address for links inside emails, currently `https://aurivacare.vercel.app`. Change it to `https://auvira.co.ke` once the domain is live. |

If an email fails, it can be resent:

- staff: Admin → Invoices → "Send again";
- customers: "Email me a copy" on the invoice page.

Every email is recorded in the audit log (`email_invoice` / `email_receipt`). PDFs can be downloaded at `/api/documents/invoice/<id>` and `/api/documents/receipt/<paymentId>`.

## Search engine indexing

Search engines may index the site when `APP_ENV=production`, or before that when `SEARCH_INDEXING=on`.
`SEARCH_INDEXING=on` only changes `robots.txt` and the robots meta tag. Payments, SMS and demo logins stay as they are.
Set it on the Production target only. Preview deployments are never indexed, and any `*.vercel.app` address sends `X-Robots-Tag: noindex`, so only auvira.co.ke appears in search results.

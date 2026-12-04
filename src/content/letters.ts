/**
 * Default letter templates. Staff can reword any of them in Admin → Letters;
 * the edited wording is stored in `letter_templates` and replaces these.
 *
 * Syntax: {{field}} is filled from the record (see LETTER_FIELDS), [anything in
 * square brackets] is a gap for staff to complete before printing, a line
 * starting "- " is a bullet, **text** is bold, and a blank line starts a new
 * paragraph.
 */

export type LetterContext = "booking" | "quote" | "complaint" | "application" | "partner" | "none";

export type LetterTemplate = {
  key: string;
  name: string;
  description: string;
  context: LetterContext;
  subject: string;
  body: string;
  /** Adds a countersignature block for the recipient (offers, engagements). */
  acceptance?: boolean;
};

export const CONTEXT_LABELS: Record<LetterContext, string> = {
  booking: "Customers and bookings",
  quote: "Quotations and projects",
  complaint: "Complaints",
  application: "Recruitment",
  partner: "Partners",
  none: "General",
};

const COMMON = [
  ["today", "Today's date"],
  ["company.name", "Company name"],
  ["company.phone", "Phone"],
  ["company.email", "Support email"],
  ["company.website", "Website"],
  ["company.address", "Office address"],
  ["company.hours", "Support hours"],
  ["signatory.name", "Signatory name"],
  ["signatory.title", "Signatory title"],
] as const;

export const LETTER_FIELDS: Record<LetterContext, readonly (readonly [string, string])[]> = {
  booking: [
    ["customer.name", "Customer name"],
    ["customer.first_name", "Customer first name"],
    ["booking.ref", "Booking reference"],
    ["booking.service", "Service"],
    ["booking.date", "Visit date"],
    ["booking.time", "Arrival window"],
    ["booking.address", "Address"],
    ["booking.price", "Price"],
    ["booking.deposit", "Deposit"],
    ["policy.cancellation", "Cancellation policy"],
    ...COMMON,
  ],
  quote: [
    ["client.name", "Client name"],
    ["client.first_name", "Client first name"],
    ["client.organisation", "Organisation"],
    ["client.address", "Site address"],
    ["quote.number", "Quotation number"],
    ["quote.ref", "Request reference"],
    ["quote.project", "Project"],
    ["quote.scope", "Scope of work"],
    ["quote.total", "Quotation total"],
    ["quote.deposit", "Deposit"],
    ["quote.valid_until", "Valid until"],
    ["quote.start_date", "Start date"],
    ["quote.access", "Access hours"],
    ...COMMON,
  ],
  complaint: [
    ["customer.name", "Customer name"],
    ["customer.first_name", "Customer first name"],
    ["complaint.ref", "Report reference"],
    ["complaint.kind", "Type of report"],
    ["complaint.date", "Date reported"],
    ["complaint.resolution", "Resolution"],
    ["booking.ref", "Booking reference"],
    ["booking.service", "Service"],
    ["booking.date", "Visit date"],
    ...COMMON,
  ],
  application: [
    ["applicant.name", "Applicant name"],
    ["applicant.first_name", "Applicant first name"],
    ["application.ref", "Application reference"],
    ["vacancy.title", "Position"],
    ["vacancy.type", "Type of engagement"],
    ["vacancy.pay", "Pay"],
    ["interview.date", "Interview date"],
    ["interview.time", "Interview time"],
    ["interview.mode", "Interview format"],
    ["interview.location", "Interview location"],
    ...COMMON,
  ],
  partner: [
    ["partner.name", "Company name"],
    ["partner.contact", "Contact name"],
    ["partner.contact_first_name", "Contact first name"],
    ["partner.registration", "Registration number"],
    ["partner.kra_pin", "Partner KRA PIN"],
    ...COMMON,
  ],
  none: [...COMMON],
};

export const LETTER_TEMPLATES: LetterTemplate[] = [
  {
    key: "booking-confirmation",
    name: "Booking confirmation",
    description: "Confirms the service, date, address and price of a booking.",
    context: "booking",
    subject: "Booking confirmation: {{booking.ref}}",
    body: `Dear {{customer.first_name}},

Thank you for choosing AUVIRA CARE. This letter confirms your booking.

- **Service:** {{booking.service}}
- **Date:** {{booking.date}}
- **Arrival window:** {{booking.time}}
- **Address:** {{booking.address}}
- **Price:** {{booking.price}}

Our team will arrive within the window above with the equipment and products the job needs. If anything changes, contact us on {{company.phone}} quoting {{booking.ref}}.

{{policy.cancellation}}

We look forward to caring for your space.`,
  },
  {
    key: "service-completion",
    name: "Service completion and thank you",
    description: "Thanks the customer after the visit and explains how to raise an issue.",
    context: "booking",
    subject: "Thank you: {{booking.service}} completed",
    body: `Dear {{customer.first_name}},

Thank you for trusting AUVIRA CARE with the {{booking.service}} at {{booking.address}} on {{booking.date}}.

Every job is checked against the same standard before we sign it off. If anything is not as it should be, tell us within 24 hours through your booking page or on {{company.phone}}, and we will put it right.

A short review in your account helps other customers and helps our team improve. We would be glad to care for your space again; you can book your next visit at {{company.website}}.`,
  },
  {
    key: "quotation-cover",
    name: "Quotation cover letter",
    description: "Accompanies a quotation: summary, validity and how to accept.",
    context: "quote",
    subject: "Quotation {{quote.number}}: {{quote.project}}",
    body: `Dear {{client.first_name}},

Thank you for inviting AUVIRA CARE to quote for {{quote.project}} at {{client.address}}.

Please find enclosed our quotation **{{quote.number}}** for **{{quote.total}}**. It sets out the scope of work, what is and is not included, and our terms. The quotation is valid until {{quote.valid_until}}.

In summary, our team will:

{{quote.scope}}

To go ahead, accept the quotation online in your AUVIRA CARE account, or sign and return the acceptance section of the quotation. A deposit of {{quote.deposit}} is due on acceptance.

If you would like to adjust the scope or arrange a site visit, contact me on {{company.phone}}.`,
  },
  {
    key: "engagement-letter",
    name: "Engagement letter (quotation accepted)",
    description: "Confirms the engagement after the client accepts a quotation.",
    context: "quote",
    acceptance: true,
    subject: "Engagement confirmation: {{quote.project}}",
    body: `Dear {{client.first_name}},

Thank you for accepting quotation {{quote.number}}. This letter confirms our engagement to carry out {{quote.project}} at {{client.address}} for {{quote.total}}.

- **Start date:** {{quote.start_date}}
- **Scope:** as set out in quotation {{quote.number}}
- **Deposit:** {{quote.deposit}}
- **Site access:** {{quote.access}}

Before work begins, our project lead will contact you to confirm access arrangements, site contacts and any health and safety requirements.

Any change to the scope will be agreed in writing and quoted before additional work starts.

Thank you for your trust. We look forward to delivering for you.`,
  },
  {
    key: "complaint-acknowledgement",
    name: "Complaint acknowledgement",
    description: "Acknowledges a customer's report and sets expectations.",
    context: "complaint",
    subject: "We have received your report: {{complaint.ref}}",
    body: `Dear {{customer.first_name}},

Thank you for telling us about the {{complaint.kind}} relating to booking {{booking.ref}} on {{booking.date}}. I am sorry your experience did not meet the standard we set ourselves.

Your report is logged under reference {{complaint.ref}} and a member of our team will review it with you. We aim to come back to you within two working days.

If you have photographs or more details, please send them to {{company.email}} quoting {{complaint.ref}}.`,
  },
  {
    key: "complaint-resolution",
    name: "Complaint resolution",
    description: "Confirms how a report was resolved.",
    context: "complaint",
    subject: "Resolution of your report {{complaint.ref}}",
    body: `Dear {{customer.first_name}},

Further to your report {{complaint.ref}}, I am writing to confirm how we have resolved it.

{{complaint.resolution}}

Thank you for your patience while we looked into this. Your feedback helps us hold every job to the same standard. If you feel the matter is not fully resolved, please reply to this letter and I will look into it personally.`,
  },
  {
    key: "interview-invitation",
    name: "Interview invitation",
    description: "Invites an applicant to interview, with date, time and place.",
    context: "application",
    subject: "Interview invitation: {{vacancy.title}}",
    body: `Dear {{applicant.first_name}},

Thank you for applying for the position of {{vacancy.title}} with AUVIRA CARE. We are pleased to invite you to an interview.

- **Date:** {{interview.date}}
- **Time:** {{interview.time}}
- **Format:** {{interview.mode}}
- **Location:** {{interview.location}}

Please bring your national ID, any certificates relevant to the role, and the contact details of two referees.

AUVIRA CARE never charges a fee to apply, be interviewed or be hired. If anyone asks you for money, please report it to us on {{company.phone}}.

Please confirm your attendance by calling {{company.phone}} or replying to this letter.`,
  },
  {
    key: "offer-of-employment",
    name: "Offer of employment",
    description: "Offers a position, with terms to complete before printing.",
    context: "application",
    acceptance: true,
    subject: "Offer of employment: {{vacancy.title}}",
    body: `Dear {{applicant.first_name}},

Following your recent interview, I am delighted to offer you the position of **{{vacancy.title}}** with {{company.name}} on the following terms:

- **Position:** {{vacancy.title}}
- **Type of engagement:** {{vacancy.type}}
- **Remuneration:** {{vacancy.pay}}
- **Start date:** [start date]
- **Reporting to:** [manager's name and title]
- **Probation period:** [probation period]

This offer is subject to satisfactory references, verification of your national ID, a certificate of good conduct and completion of our induction training. Your full terms will be set out in your contract of employment.

Please confirm that you accept by signing and returning a copy of this letter by [date].

Welcome to the team. We look forward to working with you.`,
  },
  {
    key: "application-regret",
    name: "Application unsuccessful",
    description: "A courteous letter to applicants who were not selected.",
    context: "application",
    subject: "Your application: {{vacancy.title}}",
    body: `Dear {{applicant.first_name}},

Thank you for your interest in the position of {{vacancy.title}} and for the time you took to apply.

We received many strong applications. After careful consideration, we will not be taking your application further on this occasion.

With your permission, we will keep your details on file and contact you if a suitable role opens. You are welcome to apply for future vacancies at {{company.website}}.

We wish you every success.`,
  },
  {
    key: "partner-approval",
    name: "Partner approval",
    description: "Welcomes a verified partner company and explains next steps.",
    context: "partner",
    subject: "Partner verification approved: {{partner.name}}",
    body: `Dear {{partner.contact_first_name}},

I am pleased to confirm that **{{partner.name}}** has been verified as an AUVIRA CARE partner.

Through the partner portal you can now:

- view and quote for opportunities that match your services and areas;
- receive work orders for the jobs you are awarded;
- submit completion evidence and receive payouts.

Every job is carried out to the AUVIRA CARE standard. Please keep your company documents current; we will ask you to renew any that expire.

Welcome aboard. We look forward to working with you.`,
  },
  {
    key: "partner-documents-request",
    name: "Partner documents request",
    description: "Asks a partner for documents needed to finish verification.",
    context: "partner",
    subject: "Documents needed to complete verification",
    body: `Dear {{partner.contact_first_name}},

Thank you for registering {{partner.name}} as an AUVIRA CARE partner.

To complete verification, please upload the following through the partner portal:

- [document]
- [document]

Once we have them, we aim to complete our review within five working days. If you have any questions, contact us at {{company.email}}.`,
  },
  {
    key: "letter-of-introduction",
    name: "Letter of introduction",
    description: "Introduces the company to a client, landlord or institution.",
    context: "none",
    subject: "Introducing AUVIRA CARE",
    body: `To whom it may concern,

AUVIRA CARE is a professional cleaning and property care company based in Nairobi. We provide residential, commercial, post-construction, outdoor and specialist cleaning for homes, offices, schools, clinics and property managers.

Our teams are vetted and trained to one standard. Every job is confirmed in writing before payment and signed off with evidence on completion.

[Purpose of this letter]

For more information, contact us on {{company.phone}} or {{company.email}}.`,
  },
  {
    key: "blank-letter",
    name: "Blank letterhead",
    description: "A letter on AUVIRA CARE letterhead to write from scratch.",
    context: "none",
    subject: "[Subject]",
    body: `Dear [name],

[Your letter]`,
  },
];

export const findLetterTemplate = (key: string) => LETTER_TEMPLATES.find((t) => t.key === key);

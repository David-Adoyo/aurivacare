import type { Block } from "./guides";

/**
 * DRAFT legal documents (Masterplan §16). These are structured drafts for
 * review by a Kenyan advocate and the business. They are banner-marked
 * "Awaiting legal review" and must not be relied on until approved.
 */
export type LegalDoc = { slug: string; title: string; description: string; body: Block[] };

export const legalDocs: LegalDoc[] = [
  {
    slug: "privacy",
    title: "Privacy notice",
    description: "How AUVIRA CARE collects, uses and protects personal data under Kenya's Data Protection Act, 2019.",
    body: [
      { h: "Who we are", p: ["{{LEGAL_ENTITY}} (\"AUVIRA CARE\") is the data controller for personal data collected through this website and our services. Contact: {{SUPPORT_EMAIL}}."] },
      { h: "What we collect", list: ["Identity and contact details: name, phone number, email", "Property details you give us: address, area, property type, access instructions", "Booking, quote, invoice and payment records (we never receive your M-Pesa PIN)", "Messages, reviews and complaints you send us", "Technical data needed to run the site securely, such as IP address in security logs"] },
      { h: "Why we use it", list: ["To provide the services you request (contract)", "To issue invoices and meet tax obligations (legal obligation)", "To keep the platform secure and prevent fraud (legitimate interest)", "To send service updates you can switch off in settings"] },
      { h: "Who sees it", p: ["Only staff whose role needs it. Partner companies receive your name, phone number and address only if they are awarded your job. Service providers such as SMS, email, payment and hosting providers process data on our behalf under contract."] },
      { h: "How long we keep it", p: ["Account data while your account is active; tax records for the period the law requires; security logs for a limited period. Retention periods are to be confirmed in the final notice."] },
      { h: "Your rights", p: ["You can access, correct, download or ask us to delete your data from your account settings or by contacting us. You may also complain to the Office of the Data Protection Commissioner."] },
    ],
  },
  {
    slug: "terms",
    title: "Customer terms",
    description: "Terms that apply when you book or request a quote from AUVIRA CARE.",
    body: [
      { h: "Bookings and quotes", p: ["A booking or quote request is an enquiry. A contract is formed when you accept a confirmed price or written quote in your account."] },
      { h: "Prices and payment", p: ["Prices are confirmed before you pay. Payment is by M-Pesa unless agreed otherwise. Deposit policy: {{DEPOSIT_POLICY}}."] },
      { h: "Cancellations and rescheduling", p: ["{{CANCELLATION_POLICY}}"] },
      { h: "Supplies and access", p: ["{{SUPPLIES_POLICY}} You agree to provide safe access, water and power for the agreed time."] },
      { h: "Quality and complaints", p: ["Tell us about any issue through your booking page. Re-clean commitment: {{RECLEAN_PROMISE}}."] },
      { h: "Liability", p: ["To be completed with the business and its insurer. Insurance cover: {{INSURANCE_COVER}}."] },
    ],
  },
  {
    slug: "cookies",
    title: "Cookie notice",
    description: "The cookies AUVIRA CARE uses.",
    body: [
      { p: ["We use one strictly necessary cookie, auvira_session, to keep you signed in. It is HTTP-only and expires when your session ends. We do not use advertising cookies. If analytics are added later, they will be consent-based and listed here."] },
    ],
  },
  {
    slug: "applicant-privacy",
    title: "Applicant privacy notice",
    description: "How AUVIRA CARE handles job applicants' personal data.",
    body: [
      { h: "What we collect", list: ["Contact details, areas and availability", "Experience, skills, languages and references you give us", "Your CV, if you upload one", "Interview notes and scorecards"] },
      { h: "Who can see it", p: ["Only AUVIRA CARE's recruitment team and super administrators. Other staff, partners and customers cannot see applicant data."] },
      { h: "How long we keep it", p: ["Unsuccessful applications are kept for a limited period (to be confirmed) and then deleted, unless you ask us to keep you on file."] },
      { h: "No fees", p: ["AUVIRA CARE never charges applicants. Report anyone who asks you for money."] },
    ],
  },
  {
    slug: "partner-terms",
    title: "Partner terms",
    description: "Terms for partner companies in the AUVIRA CARE network.",
    body: [
      { h: "Relationship", p: ["AUVIRA CARE contracts with the client and engages verified partners to deliver specific jobs. Routing model: {{ROUTING_MODEL}}."] },
      { h: "Verification and badges", p: ["Partners must keep registration, tax compliance, permits and any licences valid. Badges lapse automatically when documents expire."] },
      { h: "Confidentiality", p: ["Client details are shared only on award and only for that job. Partners must not use them for any other purpose."] },
      { h: "Quality and evidence", p: ["Partners check in, upload before and after evidence and, for waste, disposal receipts from licensed facilities. AUVIRA CARE signs off before payout."] },
      { h: "Payment", p: ["Commission model: {{COMMISSION_MODEL}}. Payouts follow sign-off and receipt of a valid partner invoice."] },
    ],
  },
];

import type { Block } from "./guides";

/**
 * Legal documents shown under /legal/*. Drafted for AUVIRA CARE's model
 * (managed cleaning in Nairobi, M-Pesa payments, verified partners) under
 * Kenyan law. They should still be reviewed by a Kenyan advocate before the
 * "awaiting legal review" banner is removed. Only {{TOKENS}} that have a
 * default value are used, so nothing renders blank.
 */
export type LegalDoc = { slug: string; title: string; description: string; updated: string; body: Block[] };

const UPDATED = "5 December 2026";
const CONTACT = "You can reach us through the contact page on this website, by phone or WhatsApp on {{PHONE}} ({{SUPPORT_HOURS}}), or by replying to any message we send you.";

export const legalDocs: LegalDoc[] = [
  {
    slug: "terms",
    title: "Customer terms",
    description: "The terms that apply when you book, request a quote or take a cleaning contract with AUVIRA CARE in Nairobi.",
    updated: UPDATED,
    body: [
      {
        h: "1. About these terms",
        p: [
          "These terms apply to every service provided by AUVIRA CARE (\"AUVIRA CARE\", \"we\", \"us\") to you (\"you\", \"the customer\"), whether booked online, through our team, by quotation or under a regular cleaning contract. By submitting a booking, accepting a price or quotation, or accepting a contract, you agree to these terms.",
          "Our Cancellation policy, Privacy notice and Cookie notice form part of these terms. Where a written quotation or contract signed or accepted by you contains specific terms, those specific terms apply to that job in addition to these terms, and prevail if they conflict.",
          "We may update these terms from time to time. The version published on this page when you accept a price, quotation or contract is the version that applies to that job.",
        ],
      },
      {
        h: "2. Bookings, quotes and when a contract is formed",
        list: [
          "A booking request or quote request is an enquiry. It does not bind either of us until we confirm a price and you accept it.",
          "A contract is formed when you accept a confirmed price, a written quotation or a regular cleaning contract in your AUVIRA CARE account, or confirm it to us in writing (including by SMS, WhatsApp or email).",
          "Prices are based on the information you give us about the property: size, number of rooms, condition, access and any special requirements. If the property on the day differs materially from what was described, we may adjust the price, reduce the scope to fit the agreed price, or reschedule. We will tell you before doing extra work.",
          "We may decline or cancel any booking at our discretion, including where the property is unsafe, outside our service area, or the work falls outside our services. If we cancel, we refund anything you have paid for that visit in full.",
          "Booking dates and time windows are subject to availability. We aim to arrive within the agreed window; traffic, weather and security conditions in Nairobi can cause delays, and a reasonable delay is not a breach of these terms.",
        ],
      },
      {
        h: "3. Someone must be on site",
        p: [
          "For one-time cleaning, you agree that you, or an adult you trust and have named to us, will be at the property for the whole visit. This lets you agree the priorities with the team at the start, check the work before the team leaves, and raise anything straight away. It protects you and our team and avoids disputes about what was done.",
          "If no one is on site when the team arrives, or the person on site cannot let the team in or confirm the scope, we treat the visit as a no-access visit under our Cancellation policy. For regular cleaning contracts, the access arrangement written in your contract applies instead (for example, a caretaker or keys held on agreed terms).",
          "Where you choose to leave keys, access codes or a caretaker in charge, you accept the risk of that arrangement and confirm that the person in charge has authority to act for you.",
        ],
      },
      {
        h: "4. Prices, payment and invoices",
        list: [
          "All prices are in Kenya shillings (KES). Prices include VAT where VAT applies and is shown on your invoice.",
          "Payment terms: {{DEPOSIT_POLICY}}",
          "We accept payment by M-Pesa and by other methods we agree with you in writing. We never ask for your M-Pesa PIN. Only pay to the till, paybill or account shown in your AUVIRA CARE account or on our invoice.",
          "Regular cleaning contracts are invoiced monthly for the visits scheduled in that month, at the agreed price per visit. Monthly invoices are due within 7 days of issue unless your contract says otherwise.",
          "If an invoice is not paid when due, we may suspend further visits until it is paid, and we may recover reasonable costs of collecting overdue amounts. We may also set off any amount you owe us against any refund due to you.",
          "Prices for future visits under a contract are fixed for the term of the contract. Prices for new bookings and renewals may change; we will always show you the price before you accept.",
        ],
      },
      {
        h: "5. Cancelling and rescheduling",
        p: ["{{CANCELLATION_POLICY}} The full rules, including no-access visits and refunds, are in our Cancellation policy."],
      },
      {
        h: "6. Your responsibilities",
        list: [
          "Give us accurate information about the property, its condition, access, pets, alarms and any hazards, including mould, pests, structural damage, exposed wiring or biohazards. We may stop work if we find a hazard that was not disclosed.",
          "Provide safe access, running water and electricity for the agreed time. Where these are not available, we may end the visit and charge for it.",
          "Put away or tell us about cash, jewellery, documents, valuables, heirlooms, artwork and fragile or high-value items before the visit. We do not move heavy furniture, climb above safe ladder height or clean exterior windows above ground level unless agreed in writing.",
          "Secure or separate pets for the duration of the visit.",
          "Tell us which surfaces or items need special care (for example natural stone, untreated wood, antique finishes or delicate fabrics) and which products must not be used.",
          "Treat our team with respect. We may withdraw our team immediately, and charge for the visit, if any team member is harassed, threatened, abused or asked to work in unsafe conditions.",
        ],
      },
      {
        h: "7. Our team and our standards",
        list: [
          "We provide trained, vetted cleaners who are either employed by AUVIRA CARE or engaged through verified partner companies. We decide which team members attend, and we may change the team for any visit.",
          "{{SUPPLIES_POLICY}}",
          "We may take before and after photos of the areas we clean, for quality control and to resolve disputes. We do not photograph people, documents or personal items, and photos are handled under our Privacy notice.",
          "Some results cannot be guaranteed: permanent stains, ageing, wear, discolouration, etching, rust, mould staining, and damage that existed before the visit may not be removable. We will do what is reasonable for the service booked.",
        ],
      },
      {
        h: "8. If you are not happy with the work",
        list: [
          "Please check the work with the team before they leave. Anything raised on the day is put right on the day where possible.",
          "If something is missed, report it from your booking page, or contact us, within 24 hours of the visit, with photos where possible. We will review it and, where the agreed work was not done to standard, send a team back to re-clean the affected areas at no charge.",
          "A re-clean of the affected areas is our primary remedy for quality issues. Partial credits or refunds are at our discretion and apply only where a re-clean is not practical.",
          "Issues reported after 24 hours, or after the area has been used, cleaned or changed by someone else, may not be accepted, because we can no longer fairly assess them.",
        ],
      },
      {
        h: "9. Damage, loss and our liability",
        list: [
          "Our team takes care with your property. If you believe something was damaged or lost during a visit, report it within 24 hours of the visit, with photos, and keep the item for inspection. We will investigate and, where we are responsible, choose whether to repair the item, replace it with a like-for-like item, or pay you its reasonable repair or replacement value, allowing for age and wear.",
          "We are not responsible for: damage caused by a fault or defect that already existed, or by normal wear and tear; items that were not properly secured or fixed; damage resulting from inaccurate information or instructions you gave us; cash, jewellery, documents or valuables left out after we asked you to put them away; loss or damage that occurred when the team was not on site; or delay or failure caused by events outside our reasonable control, such as unrest, power or water outages, flooding, road closures or public health restrictions.",
          "To the extent permitted by law, our total liability to you for any one visit or job is limited to the price you paid for that visit or job, and we are not liable for indirect or consequential loss, such as loss of income, profit, opportunity or enjoyment.",
          "Nothing in these terms limits liability for death or personal injury caused by our negligence, for fraud, or for anything else that cannot be limited under Kenyan law, including your rights under the Consumer Protection Act, 2012.",
        ],
      },
      {
        h: "10. Our staff and non-solicitation",
        p: [
          "We invest in recruiting, vetting, training and insuring our team. While you use our services, and for 12 months after your last visit, you agree not to hire, engage or pay any AUVIRA CARE cleaner or partner team member directly for cleaning or domestic work, or ask them to work for you outside AUVIRA CARE. If you do, you agree to pay AUVIRA CARE a placement fee equal to three months of the gross pay offered to that person, or KES 60,000, whichever is higher.",
          "Please do not pay tips, extra charges or any money directly to team members for additional work; arrange extra work through us so it is covered by these terms.",
        ],
      },
      {
        h: "11. Regular cleaning contracts",
        list: [
          "A regular cleaning contract runs for the term stated in it (for example 3, 6 or 12 months) from the start date, at the agreed price per visit, frequency and days.",
          "Either side may end a contract early by giving the notice stated in the contract in writing. Visits scheduled during the notice period remain payable.",
          "Visits you skip without the notice required by our Cancellation policy are charged as stated in that policy. You may pause a contract by agreement with us; paused visits are not charged.",
          "We may end a contract immediately if invoices remain unpaid after a reminder, if the property becomes unsafe, or if you materially breach these terms.",
          "Public holidays: visits that fall on a public holiday are moved to the nearest available day unless we agree otherwise.",
        ],
      },
      {
        h: "12. Your account",
        p: [
          "You are responsible for keeping access to your phone number and AUVIRA CARE account secure. We may treat instructions given through your account, or from the phone number linked to it, as given by you. Tell us immediately if you think someone else has access.",
        ],
      },
      {
        h: "13. Complaints and disputes",
        p: [
          "If you have a complaint, contact us first so we can try to resolve it. We aim to acknowledge complaints within 1 working day and to respond in full within 7 working days.",
          "If we cannot resolve a dispute between us within 30 days, either of us may refer it to mediation in Nairobi. If mediation does not resolve it, it may be referred to the courts of Kenya. Small claims may be brought before the Small Claims Court.",
          "These terms are governed by the laws of Kenya.",
        ],
      },
      {
        h: "14. General",
        list: [
          "We may use subcontractors, including verified partner companies, to perform the services. We remain responsible to you for the services under these terms.",
          "If any part of these terms is found unenforceable, the rest remains in force.",
          "If we do not enforce a right straight away, we can still enforce it later.",
          "You may not transfer your rights under these terms without our written consent. We may transfer our rights and obligations to another business that takes over our services, and will tell you if we do.",
        ],
      },
      { h: "15. Contact", p: [CONTACT] },
    ],
  },
  {
    slug: "cancellation",
    title: "Cancellation policy",
    description: "How to cancel or reschedule an AUVIRA CARE cleaning visit, what is charged, and how refunds work.",
    updated: UPDATED,
    body: [
      {
        h: "In short",
        p: ["{{CANCELLATION_POLICY}}"],
      },
      {
        h: "How to cancel or reschedule",
        p: [
          "Open the booking in your AUVIRA CARE account and choose cancel or reschedule, or contact us on {{PHONE}} ({{SUPPORT_HOURS}}). The time we receive your request is the time that counts for this policy. Requests sent outside our support hours are treated as received when our support line next opens.",
        ],
      },
      {
        h: "One-time visits",
        list: [
          "More than 24 hours before the visit window starts: free. You can reschedule to any available date, or cancel for a full refund of anything paid for that visit.",
          "Within 24 hours of the visit window: 50% of the visit price is charged, because the team, travel and supplies have already been committed and the slot cannot usually be resold.",
          "On the day, after the team has set off, or a no-access visit: 100% of the visit price is charged.",
          "Rescheduling the same visit more than twice is treated as a cancellation and a new booking.",
        ],
      },
      {
        h: "No-access visits",
        p: [
          "A visit counts as no-access when our team arrives within the agreed window and cannot start work within 30 minutes because: no one is on site to let them in or oversee the work; the person on site has not been authorised by you; the property is locked, the gate or guard refuses entry, or keys or codes do not work; water or power is unavailable; or the property is unsafe to work in. Our team will try to call you before leaving. No-access visits are charged in full.",
        ],
      },
      {
        h: "Projects and quotations",
        list: [
          "Deposits secure the date, team and materials for your project. If you cancel more than 7 days before the start date, the deposit is refunded less any costs already incurred (such as specialist materials, equipment hire or site visits).",
          "If you cancel within 7 days of the start date, the deposit is non-refundable.",
          "If you cancel once work has started, you pay for the work done and costs incurred up to that point, and at least the deposit.",
        ],
      },
      {
        h: "Regular cleaning contracts",
        list: [
          "To skip a single visit, tell us more than 24 hours before it. Visits skipped with less notice are charged in line with the one-time rules above.",
          "To pause a contract (for example while you travel), give us at least 7 days' notice. Paused visits are not charged.",
          "To end a contract early, give the written notice stated in your contract. Visits scheduled during the notice period remain payable.",
        ],
      },
      {
        h: "If we need to cancel",
        p: [
          "Occasionally we may need to reschedule because of illness, security conditions, severe weather or other events outside our control. We will tell you as early as we can and offer the next available slot. If the new slot does not suit you, we refund anything paid for that visit in full. We are not liable for any other costs arising from a rescheduled visit.",
        ],
      },
      {
        h: "Refunds",
        list: [
          "Refunds are reviewed by our finance team and, once approved, paid back to the M-Pesa number or account the payment came from, normally within 7 working days.",
          "Any amount you owe us (for example an unpaid invoice or a cancellation charge) may be deducted from a refund.",
          "Quality issues are handled under section 8 of our Customer terms, where a re-clean is the first remedy.",
        ],
      },
      {
        h: "Emergencies",
        p: [
          "If you have a genuine emergency, such as a medical emergency or bereavement, contact us. We may waive the cancellation charge at our discretion.",
        ],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy notice",
    description: "How AUVIRA CARE collects, uses, shares and protects personal data under Kenya's Data Protection Act, 2019.",
    updated: UPDATED,
    body: [
      {
        h: "1. Who we are",
        p: [
          "AUVIRA CARE provides residential, commercial and specialist cleaning services in Nairobi and its surroundings. For the personal data described in this notice, AUVIRA CARE is the data controller under the Data Protection Act, 2019 (\"the Act\").",
          "This notice applies to customers, people who visit our website, people named as on-site contacts, partner company representatives, and anyone who contacts us. Job applicants should also read our Applicant privacy notice.",
        ],
      },
      {
        h: "2. The data we collect",
        list: [
          "Identity and contact details: your name, mobile number, email address and, for businesses, your organisation and role.",
          "Property and service details: address, area, property type and size, access instructions, gate or caretaker details, pets, and any special requirements you share.",
          "On-site contacts: the name and mobile number of a person you nominate to be at the property. Please tell them you are sharing their details with us.",
          "Transaction records: bookings, quotations, contracts, invoices, receipts and M-Pesa transaction references. We never receive or store your M-Pesa PIN or full card details.",
          "Service evidence: before and after photos of cleaned areas, check-in and check-out times, and notes from our team.",
          "Communications: messages, calls, reviews, complaints and incident reports you send us.",
          "Technical and security data: IP address, device and browser information, sign-in times and security logs needed to keep accounts safe.",
        ],
      },
      {
        h: "3. Why we use it, and our lawful basis",
        list: [
          "To quote for, book, deliver and support the services you request, including sending booking confirmations, reminders and team updates (performance of a contract).",
          "To take payments, issue invoices and meet tax, accounting and eTIMS obligations (legal obligation).",
          "To keep the platform, our staff and our customers safe, verify phone numbers with one-time codes, prevent fraud and misuse, and keep audit records of who accessed data (legitimate interests and legal obligation).",
          "To monitor and improve service quality, train our team and resolve complaints, damage claims and disputes (legitimate interests).",
          "To send you news and offers, only where you have agreed. You can opt out at any time (consent).",
        ],
      },
      {
        h: "4. Who we share it with",
        list: [
          "Our staff, only where their role needs it. Access is role-based and every view of sensitive records is logged.",
          "The cleaning team assigned to your visit: your first name, the address, access instructions and the on-site contact. Team members do not see your payment details.",
          "Verified partner companies, only if they are awarded your job, and only the details needed to deliver it. Partners are bound by confidentiality and may not use your details for anything else.",
          "Service providers who process data on our behalf under contract, such as hosting, database, SMS, email and payment providers (including Safaricom M-Pesa).",
          "Our professional advisers, insurers and auditors, and public authorities such as the Kenya Revenue Authority, where the law requires it or to establish or defend legal claims.",
          "A business that acquires or takes over our services, under the same protections as this notice.",
        ],
      },
      {
        h: "5. Data outside Kenya",
        p: [
          "Some of our service providers host data outside Kenya. Where this happens, we transfer it only as allowed by section 48 of the Act, to providers that give appropriate safeguards for the security and confidentiality of personal data.",
        ],
      },
      {
        h: "6. How long we keep it",
        list: [
          "Account details: while your account is active, and for up to 2 years after your last booking.",
          "Invoices, receipts and tax records: for 7 years, as required by Kenyan tax law.",
          "Before and after photos and job notes: for 12 months after the visit, or longer if they are part of an open complaint or claim.",
          "Security and audit logs: for up to 2 years.",
          "When data is no longer needed, we delete or anonymise it.",
        ],
      },
      {
        h: "7. How we protect it",
        p: [
          "We use encrypted connections, hashed passwords, one-time codes for sign-in, role-based access for staff, a second sign-in step for staff accounts, and an audit log of access to sensitive records. Payment details are handled by our payment providers, not stored by us. No system is perfectly secure; if a breach affects your data and is likely to put you at risk, we will tell you and the Data Protection Commissioner as the Act requires.",
        ],
      },
      {
        h: "8. Your rights",
        list: [
          "To be told how your data is used (this notice).",
          "To access the personal data we hold about you.",
          "To correct data that is wrong or incomplete.",
          "To object to processing, and to withdraw consent for marketing at any time.",
          "To ask us to delete data we no longer need, subject to records we must keep by law.",
          "To receive your data in a portable format.",
          "You can use most of these rights from your account settings, or by contacting us. We may ask you to verify your identity first, and we respond within the time the Act requires.",
          "If you are unhappy with how we handle your data, please contact us first. You may also complain to the Office of the Data Protection Commissioner (ODPC) at www.odpc.go.ke.",
        ],
      },
      {
        h: "9. Children",
        p: ["Our services are for adults. We do not knowingly collect data from children, other than incidental details an adult customer chooses to share (for example, that children live at the property)."],
      },
      {
        h: "10. Changes to this notice",
        p: ["We may update this notice as our services or the law change. The date at the top shows when it was last updated. We will tell account holders about significant changes."],
      },
      { h: "11. Contact", p: [CONTACT] },
    ],
  },
  {
    slug: "cookies",
    title: "Cookie notice",
    description: "The cookies and similar technologies AUVIRA CARE uses, and how to control them.",
    updated: UPDATED,
    body: [
      {
        h: "What cookies are",
        p: ["Cookies are small text files a website stores in your browser. They let the site remember things, such as that you are signed in."],
      },
      {
        h: "The cookies we use",
        p: [
          "We keep cookies to the minimum needed to run the site securely. We currently use one strictly necessary cookie:",
        ],
        list: [
          "auvira_session: keeps you signed in to your AUVIRA CARE account. It is set only when you sign in, is HTTP-only (scripts on the page cannot read it), is sent only over secure connections, and expires after 14 days for customer accounts, or a few hours for staff accounts, or when you sign out.",
        ],
      },
      {
        h: "What we do not use",
        p: [
          "We do not use advertising cookies, cross-site tracking cookies, or cookies that sell or share your browsing with advertisers.",
        ],
      },
      {
        h: "Do I have to accept cookies?",
        p: [
          "Strictly necessary cookies do not need consent, because the site cannot work securely without them. You can block or delete cookies in your browser settings, but you will not be able to sign in or use your account if you block the session cookie.",
        ],
      },
      {
        h: "Changes",
        p: [
          "If we add analytics or other non-essential cookies in future, we will list them here and ask for your consent before setting them.",
          "Questions about cookies can be sent to us using the details in our Privacy notice.",
        ],
      },
    ],
  },
  {
    slug: "applicant-privacy",
    title: "Applicant privacy notice",
    description: "How AUVIRA CARE handles the personal data of people who apply to work with us.",
    updated: UPDATED,
    body: [
      { h: "Who this is for", p: ["This notice applies to anyone who applies for a role with AUVIRA CARE through our careers pages or our team. AUVIRA CARE is the data controller for your application data under the Data Protection Act, 2019."] },
      { h: "What we collect", list: ["Contact details, areas you can work in and availability", "Experience, skills, languages, training and references you give us", "Your CV and any documents you upload", "Interview notes, assessment results and scorecards", "Where you reach the final stage and agree to it: identity details and a certificate of good conduct, for vetting"] },
      { h: "Why we use it", list: ["To assess your application and contact you about it", "To verify your identity, references and suitability for work in customers' homes and premises, which is essential for our customers' safety", "To make and record offers of employment or engagement", "To keep fair and consistent hiring records and defend any claims"] },
      { h: "Who can see it", p: ["Only AUVIRA CARE's recruitment team and super administrators. Other staff, partners and customers cannot see applicant data. Referees are contacted only with your agreement."] },
      { h: "How long we keep it", p: ["If you are not successful, we keep your application for 12 months so we can consider you for other roles, then delete it. You can ask us to delete it sooner. If you join us, your application becomes part of your employment record."] },
      { h: "Your rights", p: ["You can access, correct or ask us to delete your application data, or withdraw your application at any time, by contacting us. You may also complain to the Office of the Data Protection Commissioner."] },
      { h: "No fees, ever", p: ["AUVIRA CARE never charges applicants for applications, interviews, training, uniforms or placement. If anyone asks you for money in our name, do not pay, and report it to us on {{PHONE}}."] },
    ],
  },
  {
    slug: "partner-terms",
    title: "Partner terms",
    description: "Terms for cleaning and specialist companies working in the AUVIRA CARE partner network.",
    updated: UPDATED,
    body: [
      { h: "1. Relationship", p: ["AUVIRA CARE contracts with the client, sets the scope and price, and engages verified partner companies (\"partners\") to deliver specific jobs. Partners are independent contractors, not employees or agents of AUVIRA CARE, and may not bind AUVIRA CARE or make commitments to clients on its behalf. Jobs are offered at AUVIRA CARE's discretion and there is no guarantee of a minimum volume of work."] },
      { h: "2. Verification and badges", list: ["Partners must keep their business registration, KRA PIN and tax compliance, county permits, and any licences their services need (for example NEMA licences for waste handling) valid at all times.", "Partners must vet their own staff, including a certificate of good conduct, and pay them at least the statutory minimum wage with statutory deductions.", "Badges and eligibility lapse automatically when documents expire, and AUVIRA CARE may suspend a partner at any time pending review."] },
      { h: "3. Client relationship and non-circumvention", p: ["Clients introduced through AUVIRA CARE remain AUVIRA CARE's clients. During the partnership and for 12 months after it ends, partners must not offer, quote for or provide services directly to any client introduced by AUVIRA CARE, or solicit them. If they do, the partner must pay AUVIRA CARE a fee equal to the value of the work done for that client in the 12 months after the breach, without affecting AUVIRA CARE's other rights."] },
      { h: "4. Confidentiality and data", p: ["Client details are shared only when a job is awarded and only for that job. Partners must keep them confidential, use them only to deliver the job, protect them under the Data Protection Act, 2019, and delete them when the job is closed unless the law requires otherwise."] },
      { h: "5. Standards, evidence and supervision", list: ["Partners follow AUVIRA CARE's scope, checklists, safety rules and code of conduct, and wear identification on site.", "Partners check in and out on the platform and upload before and after evidence. For waste, partners upload disposal receipts from licensed facilities.", "AUVIRA CARE reviews and signs off each job. Work that does not meet the standard must be put right at the partner's cost before sign-off."] },
      { h: "6. Payment", list: ["Partner payment for each job is the amount stated in the award, less any agreed commission.", "Payouts follow AUVIRA CARE's sign-off and receipt of a valid partner invoice (eTIMS-compliant where applicable), and are made within 14 days of both.", "AUVIRA CARE may withhold or set off amounts for rework, client refunds caused by the partner, damage claims or breaches of these terms."] },
      { h: "7. Insurance, liability and indemnity", p: ["Partners are responsible for their staff, equipment and work, and must hold appropriate public liability and work injury benefits (WIBA) cover. Partners indemnify AUVIRA CARE against claims, losses and costs arising from their acts or omissions, their staff, or breach of these terms."] },
      { h: "8. Ending the partnership", p: ["Either side may end the partnership with 30 days' written notice. AUVIRA CARE may end it immediately for serious misconduct, safety breaches, dishonesty, non-circumvention or confidentiality breaches, or lapsed compliance documents. Jobs in progress must be completed or handed over as AUVIRA CARE directs."] },
      { h: "9. Law and disputes", p: ["These terms are governed by the laws of Kenya. Disputes are first referred to mediation in Nairobi and, if unresolved within 30 days, to arbitration in Nairobi under the Arbitration Act, 1995, by a single arbitrator."] },
    ],
  },
];

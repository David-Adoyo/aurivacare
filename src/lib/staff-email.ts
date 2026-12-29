/** Company addresses staff may send official email from, and who may use each. */
export type Mailbox = { address: string; label: string; roles: readonly string[] };

export const MAILBOXES: readonly Mailbox[] = [
  { address: "support@auvira.co.ke", label: "AUVIRA Support", roles: ["super_admin", "operations", "finance"] },
  { address: "operations@auvira.co.ke", label: "AUVIRA Operations", roles: ["super_admin", "operations"] },
  { address: "accounts@auvira.co.ke", label: "AUVIRA Accounts", roles: ["super_admin", "finance"] },
  { address: "info@auvira.co.ke", label: "AUVIRA", roles: ["super_admin"] },
];

export const mailboxesFor = (roles: readonly string[]) => MAILBOXES.filter((m) => m.roles.some((r) => roles.includes(r)));

export const EMAIL_LIMITS = { recipients: 10, files: 5, totalBytes: 8 * 1024 * 1024, perHour: 30 } as const;
export const ALLOWED_TYPES = /\.(pdf|png|jpe?g|docx?|xlsx?|csv|txt)$/i;

const EMAIL_RE = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i;
/** Splits "a@x.com, b@y.com; c@z.com" into checked, de-duplicated addresses. */
export function parseRecipients(raw: string): { ok: string[]; bad: string[] } {
  const parts = [...new Set(raw.split(/[,;\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean))];
  return { ok: parts.filter((p) => EMAIL_RE.test(p)), bad: parts.filter((p) => !EMAIL_RE.test(p)) };
}

/** Ready-made openings staff can edit before sending. */
export const EMAIL_TEMPLATES: Record<string, { label: string; subject: string; body: string }> = {
  payment_reminder: {
    label: "Payment reminder",
    subject: "Payment reminder: invoice [number]",
    body: "Dear [name],\n\nThis is a friendly reminder that invoice [number] for KES [amount] is due. You can pay by M-Pesa from your AUVIRA account at auvira.co.ke/account.\n\nIf you have already paid, please ignore this message, and thank you.",
  },
  booking_follow_up: {
    label: "Booking follow-up",
    subject: "Your AUVIRA booking [reference]",
    body: "Dear [name],\n\nThank you for booking with AUVIRA. We are following up on booking [reference] to confirm the details of your visit.\n\nPlease reply to this email or WhatsApp us on 0786 111 185 if anything has changed.",
  },
  partner_welcome: {
    label: "Partner welcome",
    subject: "Welcome to the AUVIRA partner network",
    body: "Dear [name],\n\nWelcome to the AUVIRA partner network. Your partner portal is at auvira.co.ke/partners/app, where you will find new opportunities, work orders and payouts.\n\nWe look forward to working with you.",
  },
  official_letter: {
    label: "Cover note for a document",
    subject: "[Document] from AUVIRA",
    body: "Dear [name],\n\nPlease find attached [document] from LassElan (E.A) Limited, trading as AUVIRA.\n\nDo not hesitate to contact us if you have any questions.",
  },
};

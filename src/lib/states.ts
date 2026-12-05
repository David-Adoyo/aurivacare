/** State machines (Masterplan §8, §15). Transitions not listed are rejected server-side. */

export const BOOKING_STATUSES = [
  "draft", "submitted", "under_review", "quoted", "accepted", "scheduled", "assigned", "in_progress",
  "completed", "reviewed", "cancelled", "rescheduled", "disputed", "refunded",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  draft: ["submitted", "cancelled"],
  submitted: ["under_review", "quoted", "cancelled"],
  under_review: ["quoted", "cancelled"],
  quoted: ["accepted", "cancelled", "quoted"],
  accepted: ["scheduled", "cancelled", "rescheduled"],
  scheduled: ["assigned", "rescheduled", "cancelled"],
  assigned: ["in_progress", "rescheduled", "cancelled"],
  in_progress: ["completed", "disputed"],
  completed: ["reviewed", "disputed"],
  reviewed: ["disputed"],
  rescheduled: ["scheduled", "assigned", "cancelled"],
  disputed: ["completed", "refunded"],
  cancelled: ["refunded"],
  refunded: [],
};

export const APPLICATION_STAGES = [
  "new", "under_review", "shortlisted", "interview", "assessment", "reference_checks", "offer", "accepted", "onboarding", "active",
] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number] | "rejected" | "withdrawn";

export function nextStages(stage: ApplicationStage): ApplicationStage[] {
  if (stage === "rejected" || stage === "withdrawn" || stage === "active") return [];
  const i = APPLICATION_STAGES.indexOf(stage);
  const forward = APPLICATION_STAGES.slice(i + 1, i + 3) as ApplicationStage[]; // allow skipping one optional step
  return [...forward, "rejected"];
}

export const OPPORTUNITY_TRANSITIONS: Record<string, string[]> = {
  draft: ["open", "cancelled"],
  open: ["closed", "awarded", "cancelled"],
  closed: ["open", "awarded", "cancelled"],
  awarded: [],
  cancelled: [],
};

export const PAYMENT_TRANSITIONS: Record<string, string[]> = {
  pending: ["paid", "failed", "cancelled"],
  paid: ["refunded"],
  failed: [],
  cancelled: [],
  refunded: [],
};

export const WORK_ORDER_TRANSITIONS: Record<string, string[]> = {
  scheduled: ["in_progress", "issue"],
  in_progress: ["evidence_submitted", "issue"],
  evidence_submitted: ["signed_off", "in_progress", "issue"],
  signed_off: ["closed"],
  issue: ["in_progress", "closed"],
  closed: [],
};

export const STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  draft: "neutral", submitted: "info", under_review: "info", quoted: "warning", accepted: "success", scheduled: "info",
  assigned: "info", in_progress: "info", completed: "success", reviewed: "success", cancelled: "danger", rescheduled: "warning",
  disputed: "danger", refunded: "neutral", pending: "warning", paid: "success", failed: "danger", open: "success", closed: "neutral",
  awarded: "success", verified: "success", rejected: "danger", suspended: "danger", approved: "success", more_info: "warning",
  new: "info", shortlisted: "info", interview: "info", assessment: "info", reference_checks: "info", offer: "warning",
  onboarding: "info", active: "success", withdrawn: "neutral", issued: "info", part_paid: "warning", sent: "info",
  declined: "danger", published: "success", hidden: "neutral", evidence_submitted: "warning", signed_off: "success",
  issue: "danger", not_selected: "neutral", invited: "info", reschedule_requested: "warning", no_show: "danger",
};

import { Pill } from "./ui";

const MAP: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" | "info" }> = {
  submitted: { label: "Signed by KRA", tone: "success" },
  pending: { label: "Pending", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  exported: { label: "In eTIMS portal", tone: "info" },
  not_required: { label: "Not needed", tone: "neutral" },
};

export function EtimsPill({ status }: { status: string }) {
  const m = MAP[status] ?? { label: status, tone: "neutral" as const };
  return <Pill tone={m.tone}>{m.label}</Pill>;
}

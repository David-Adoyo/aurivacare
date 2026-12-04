// Regenerates docs/PERMISSIONS-MATRIX.md from src/server/auth/permissions.ts.
// Run: npx tsx scripts/permissions-doc.ts
import { writeFileSync } from "node:fs";
import { MATRIX } from "../src/server/auth/permissions";

const roles = Object.keys(MATRIX) as (keyof typeof MATRIX)[];
const resources = [...new Set(roles.flatMap((r) => Object.keys(MATRIX[r])))].sort();
const abbr: Record<string, string> = { read: "R", write: "W", approve: "A", reveal: "V", export: "X" };
let md = "# Permissions matrix\n\nGenerated from `src/server/auth/permissions.ts` (the single source of truth). R read · W write · A approve · V reveal (logged) · X export. Blank = denied (and the attempt is audited).\n\nEvery admin page calls `guard(resource)` and every admin server action re-checks `requireStaff(resource, action)`; hiding a menu item is never the only control. Staff need a completed second-step code (MFA) for any admin access.\n\n";
md += `| Resource | ${roles.join(" | ")} |\n|---|${roles.map(() => ":-:").join("|")}|\n`;
for (const res of resources) md += `| ${res} | ${roles.map((r) => ((MATRIX[r] as Record<string, string[]>)[res] ?? []).map((a) => abbr[a]).join("")).join(" | ")} |\n`;
md += "\nPortal roles (customer, partner, applicant, employee) never reach `/admin`. They see only their own records: every portal query is scoped by the session user id, and partners see opportunities through the `MaskedOpportunity` type, which has no client fields until the award.\n";
writeFileSync("docs/PERMISSIONS-MATRIX.md", md);

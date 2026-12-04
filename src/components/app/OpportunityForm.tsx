import { ActionForm, SubmitButton } from "./ActionForm";
import { Checks, Input, Select, Textarea, Toggle } from "./fields";
import { adminPublishOpportunity } from "@/server/actions/admin";
import { families, kenyaAreas } from "@/config/services";
import { BADGE_LABELS } from "@/server/services/partners";

/** Publish an anonymised opportunity. Never include names, phone numbers or exact addresses in the brief. */
export function OpportunityForm({ defaults = {} }: { defaults?: { quoteRequestId?: string; serviceSlug?: string; area?: string; size?: string; startDate?: string } }) {
  return (
    <ActionForm action={adminPublishOpportunity} className="grid gap-4">
      {defaults.quoteRequestId && <input type="hidden" name="quoteRequestId" value={defaults.quoteRequestId} />}
      <Select name="serviceSlug" label="Service" required defaultValue={defaults.serviceSlug} options={families.flatMap((f) => f.services.map((s) => ({ value: s.slug, label: `${s.name} · ${f.name}` })))} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select name="area" label="Area (shown to partners)" required defaultValue={defaults.area} options={kenyaAreas} />
        <Input name="clientType" label="Client type" required placeholder="e.g. Commercial developer" />
        <Input name="size" label="Size" defaultValue={defaults.size} />
        <Input name="startDate" type="date" label="Start" defaultValue={defaults.startDate} />
        <Input name="deadline" type="date" label="Quotes close" required />
        <Input name="budget" label="Budget (KES)" inputMode="decimal" />
      </div>
      <Toggle name="budgetShared" label="Show the budget to partners" />
      <Checks name="requiredBadges" label="Required badges" defaultValues={["verified_business"]} options={Object.entries(BADGE_LABELS).map(([value, label]) => ({ value, label }))} />
      <Textarea name="summary" label="Anonymised brief" required hint="No client names, phone numbers or exact addresses: those are shared only after award." />
      <SubmitButton className="btn btn-lime">Publish to eligible partners</SubmitButton>
    </ActionForm>
  );
}

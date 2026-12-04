"use client";
import Link from "next/link";

import { StepForm, CodeField } from "@/components/app/StepForm";
import { Checks, Input, Select, Textarea } from "@/components/app/fields";
import { submitQuote } from "@/server/actions/customer";
import { REQUIREMENTS, quoteSchema } from "@/lib/schemas";
import { kenyaAreas } from "@/config/services";

export const PROJECT_TYPES = [
  "Post-construction / handover", "Office or commercial contract", "Debris or site clearance", "Façade or high-level cleaning",
  "Specialist cleaning", "Hospitality / serviced apartments", "Outdoor and grounds", "Fumigation / pest control (referral)", "Other",
];

export function QuoteForm({ services, initial, signedIn }: { services: { value: string; label: string }[]; initial: Record<string, string | undefined>; signedIn: boolean }) {
  return (
    <StepForm
      schema={quoteSchema}
      arrays={["requirements"]}
      action={submitQuote}
      submitLabel={signedIn ? "Send quote request" : "Confirm my phone and send"}
      codeStep={(s) => <CodeField state={s} />}
      steps={[
        {
          title: "The project",
          fields: ["serviceSlug", "projectType", "scope", "siteSize"],
          render: () => (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Select name="projectType" label="Project type" required options={PROJECT_TYPES} defaultValue={initial.projectType} />
                <Select name="serviceSlug" label="Closest service" options={services} defaultValue={initial.service} placeholder="Not sure" />
              </div>
              <Textarea name="scope" label="Scope of work" required rows={6} defaultValue={initial.q ? `Looking for: ${initial.q}. ` : undefined} placeholder="What needs doing, the condition of the site, floors or rooms, any hazards, waste volumes…" />
              <Input name="siteSize" label="Site size" placeholder="e.g. 3 floors, about 1,200 m²" />
            </>
          ),
        },
        {
          title: "Site and timing",
          fields: ["area", "siteAddress", "startDate", "deadline", "accessHours"],
          render: () => (
            <>
              <div className="grid gap-5 sm:grid-cols-[1fr_2fr]">
                <Input name="area" label="Area" required defaultValue={initial.area} list="q-areas" />
                <Input name="siteAddress" label="Site address" required placeholder="Plot, building and road" hint="Shared only with the team that does the work." />
              </div>
              <datalist id="q-areas">{kenyaAreas.map((a) => <option key={a} value={a} />)}</datalist>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="startDate" type="date" label="Earliest start" defaultValue={initial.date} />
                <Input name="deadline" type="date" label="Must be finished by" />
              </div>
              <Input name="accessHours" label="Access hours" placeholder="e.g. weekdays 7am–5pm, no Sunday work" />
            </>
          ),
        },
        {
          title: "Requirements",
          fields: ["requirements", "budgetKes", "organisation", "buyerKraPin"],
          render: () => (
            <>
              <Checks name="requirements" label="Paperwork and compliance" options={[...REQUIREMENTS]} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="organisation" label="Organisation" autoComplete="organization" />
                <Input name="buyerKraPin" label="KRA PIN for invoicing" placeholder="P051234567X" hint="Needed for eTIMS invoices to companies." />
                <Input name="budgetKes" label="Indicative budget (KES)" inputMode="numeric" hint="Optional. Helps us propose the right scope." />
              </div>
            </>
          ),
        },
        {
          title: "Contact",
          fields: ["contactName", "contactPhone", "contactEmail", "code"],
          render: () => (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="contactName" label="Your name" required defaultValue={initial.name} autoComplete="name" />
                <Input name="contactPhone" label="Mobile number" required defaultValue={initial.phone} inputMode="tel" autoComplete="tel" placeholder="0712 345 678" />
                <Input name="contactEmail" type="email" label="Email" defaultValue={initial.email} className="sm:col-span-2" autoComplete="email" />
              </div>
              <p className="text-xs text-ink-soft">A project lead reviews every request and may arrange a site visit before quoting. See our <Link className="underline" href="/legal/privacy">privacy notice</Link>.</p>
            </>
          ),
        },
      ]}
    />
  );
}

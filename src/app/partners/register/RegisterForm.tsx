"use client";

import { StepForm, CodeField } from "@/components/app/StepForm";
import { Checks, Input, Textarea, Toggle } from "@/components/app/fields";
import { registerPartnerAction } from "@/server/actions/partner";
import { partnerSchema } from "@/lib/schemas";

export function RegisterForm({ families, areas, signedIn, initial }: { families: { value: string; label: string }[]; areas: string[]; signedIn: boolean; initial: { phone?: string; name?: string } }) {
  return (
    <StepForm
      schema={partnerSchema}
      arrays={["families", "areas"]}
      action={registerPartnerAction}
      submitLabel={signedIn ? "Submit application" : "Confirm my phone and submit"}
      codeStep={(s) => <CodeField state={s} />}
      steps={[
        {
          title: "Company",
          fields: ["name", "registrationNo", "kraPin", "etimsCapable", "officeArea"],
          render: () => (
            <>
              <Input name="name" label="Registered company name" required autoComplete="organization" />
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="registrationNo" label="Registration number" required placeholder="PVT-XXXXXXX or BN-XXXXXXX" />
                <Input name="kraPin" label="Company KRA PIN" required placeholder="P051234567X" />
                <Input name="officeArea" label="Office location" required placeholder="e.g. Industrial Area" />
              </div>
              <Toggle name="etimsCapable" label="We can issue KRA eTIMS invoices" />
            </>
          ),
        },
        {
          title: "Services and areas",
          fields: ["families", "areas", "staffCapacity", "equipment"],
          render: () => (
            <>
              <Checks name="families" label="Service categories" required options={families} />
              <Checks name="areas" label="Areas you operate in" required options={areas} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="staffCapacity" label="Staff you can deploy" required inputMode="numeric" />
              </div>
              <Textarea name="equipment" label="Key equipment" placeholder="Scrubber-driers, extraction machines, access equipment, licensed waste vehicles…" />
            </>
          ),
        },
        {
          title: "Contact and terms",
          fields: ["contactName", "contactPhone", "contactEmail", "references", "terms", "code"],
          render: () => (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="contactName" label="Contact person" required defaultValue={initial.name} autoComplete="name" />
                <Input name="contactPhone" label="Mobile number" required defaultValue={initial.phone} inputMode="tel" autoComplete="tel" />
                <Input name="contactEmail" type="email" label="Email" className="sm:col-span-2" autoComplete="email" />
              </div>
              <Textarea name="references" label="Client references" placeholder="Two recent clients we may contact, with permission." />
              <Toggle name="terms" label={<>I accept the <a className="underline" href="/legal/partner-terms" target="_blank">partner terms</a>, including that AUVIRA CARE manages the client relationship and client details are shared only after award.</>} />
              <p className="text-xs text-ink-soft">Next you will upload your registration, KRA, tax compliance and permit documents. Insurance and licences unlock extra badges.</p>
            </>
          ),
        },
      ]}
    />
  );
}

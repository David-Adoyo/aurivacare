"use client";

import { StepForm, CodeField } from "@/components/app/StepForm";
import { Checks, Input, Textarea, Toggle } from "@/components/app/fields";
import { applyAction } from "@/server/actions/careers";
import { applicationSchema } from "@/lib/schemas";

export function ApplyForm({ vacancyId, areas, categories, signedIn, initial }: { vacancyId: string; areas: string[]; categories: string[]; signedIn: boolean; initial: { name?: string; phone?: string; email?: string } }) {
  return (
    <StepForm
      schema={applicationSchema}
      arrays={["areas", "availability", "categories", "skills", "languages"]}
      action={applyAction}
      submitLabel={signedIn ? "Submit application" : "Confirm my phone and apply"}
      codeStep={(s) => <CodeField state={s} />}
      steps={[
        {
          title: "About you",
          fields: ["fullName", "phone", "email"],
          render: () => (
            <>
              <input type="hidden" name="vacancyId" value={vacancyId} />
              <Input name="fullName" label="Full name" required defaultValue={initial.name} autoComplete="name" />
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="phone" label="Mobile number" required defaultValue={initial.phone} inputMode="tel" autoComplete="tel" />
                <Input name="email" type="email" label="Email" defaultValue={initial.email} autoComplete="email" />
              </div>
            </>
          ),
        },
        {
          title: "Work and availability",
          fields: ["areas", "availability", "experienceYears", "categories", "skills", "languages"],
          render: () => (
            <>
              <Checks name="areas" label="Where can you work?" required options={areas} />
              <Checks name="availability" label="When can you work?" required options={["Weekday mornings", "Weekday afternoons", "Evenings", "Saturdays", "Sundays", "Full time"]} />
              <Input name="experienceYears" label="Years of cleaning experience" required inputMode="numeric" defaultValue="0" className="max-w-[240px]" />
              <Checks name="categories" label="Experience in" options={categories} />
              <Checks name="skills" label="Skills" options={["Deep cleaning", "Laundry & ironing", "Machine scrubbing", "Carpet extraction", "Window cleaning", "Gardening", "Supervising a team"]} />
              <Checks name="languages" label="Languages" required options={["English", "Kiswahili", "Other"]} />
            </>
          ),
        },
        {
          title: "CV and consent",
          fields: ["cv", "referencesText", "consent", "code"],
          render: () => (
            <>
              <Input name="cv" type="file" label="CV" accept="application/pdf,image/jpeg,image/png" hint="PDF or photo, up to 5 MB. No CV? Leave it blank." />
              <Textarea name="referencesText" label="References" placeholder="Name, relationship and phone number of up to two people we may contact." />
              <Toggle
                name="consent"
                label={<>I agree to AUVIRA CARE processing my application data as set out in the <a className="underline" href="/legal/applicant-privacy" target="_blank">applicant privacy notice</a>. Only the recruitment team can see it.</>}
              />
              <p className="text-xs text-ink-soft">AUVIRA CARE never charges applicants any fee. If anyone asks you for money for a job, report it to us.</p>
            </>
          ),
        },
      ]}
    />
  );
}

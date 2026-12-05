"use client";
import Link from "next/link";

import { StepForm, CodeField } from "@/components/app/StepForm";
import { Checks, Input, Select, Textarea } from "@/components/app/fields";
import { submitContractRequest } from "@/server/actions/customer";
import { TIME_WINDOWS, contractRequestSchema } from "@/lib/schemas";
import { ACCESS_OPTIONS, CONTRACT_FREQUENCIES, CONTRACT_TERMS, WEEKDAYS, accessLabel } from "@/lib/contracts";
import { propertyTypes, kenyaAreas } from "@/config/services";

export function ContractForm({
  services,
  initial,
  minDate,
  signedIn,
}: {
  services: { value: string; label: string }[];
  initial: { service?: string; name?: string; phone?: string; email?: string };
  minDate: string;
  signedIn: boolean;
}) {
  const label = (v: unknown, list: readonly { value: string; label: string }[]) => list.find((x) => x.value === v)?.label ?? "—";
  return (
    <StepForm
      schema={contractRequestSchema}
      arrays={["visitDays"]}
      action={submitContractRequest}
      submitLabel={signedIn ? "Request my contract" : "Confirm my phone and request"}
      codeStep={(s) => <CodeField state={s} />}
      steps={[
        {
          title: "Service and property",
          fields: ["serviceSlug", "organisation", "propertyType", "bedrooms", "bathrooms", "sizeSqm", "area", "address"],
          render: () => (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Select name="serviceSlug" label="Service" required defaultValue={initial.service} options={services} />
                <Input name="organisation" label="Company or organisation" hint="Leave blank for a home." autoComplete="organization" />
                <Select name="propertyType" label="Property type" required options={propertyTypes} />
                <Input name="sizeSqm" label="Approximate size (m²)" inputMode="numeric" />
                <Input name="bedrooms" label="Bedrooms or rooms" inputMode="numeric" />
                <Input name="bathrooms" label="Bathrooms or washrooms" inputMode="numeric" />
              </div>
              <div className="grid gap-5 sm:grid-cols-[1fr_2fr]">
                <Input name="area" label="Area or estate" required list="areas" autoComplete="address-level2" />
                <Input name="address" label="Address" required placeholder="Building, floor, unit and road" autoComplete="street-address" />
              </div>
              <datalist id="areas">{kenyaAreas.map((a) => <option key={a} value={a} />)}</datalist>
            </>
          ),
        },
        {
          title: "Schedule and term",
          fields: ["frequency", "visitDays", "timeWindow", "termMonths", "startDate"],
          render: () => (
            <>
              <Checks name="frequency" type="radio" label="How often?" required defaultValues={["weekly"]} options={CONTRACT_FREQUENCIES.map(({ value, label }) => ({ value, label }))} />
              <Checks name="visitDays" label="Preferred days" options={[...WEEKDAYS]} hint="Pick as many days as visits a week. We confirm the exact days in your contract." />
              <div className="grid gap-5 sm:grid-cols-3">
                <Select name="timeWindow" label="Time window" options={[...TIME_WINDOWS]} defaultValue="Morning (8am–12pm)" />
                <Select name="termMonths" label="Contract length" required options={[...CONTRACT_TERMS]} defaultValue="6" />
                <Input name="startDate" type="date" label="Start date" required min={minDate} />
              </div>
            </>
          ),
        },
        {
          title: "Access and supervision",
          fields: ["access", "onsiteName", "onsitePhone", "customerNotes"],
          render: () => (
            <>
              <Checks name="access" type="radio" label="Who lets the team in and checks the work?" required defaultValues={["owner_present"]} options={[...ACCESS_OPTIONS]} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="onsiteName" label="Name of the person on site" hint="Needed if someone else will be there." autoComplete="off" />
                <Input name="onsitePhone" label="Their mobile number" inputMode="tel" placeholder="0712 345 678" autoComplete="off" />
              </div>
              <Textarea name="customerNotes" label="Anything else we should know" placeholder="Rooms or areas to cover, products to avoid, pets, parking, keys…" maxLength={2000} />
            </>
          ),
        },
        {
          title: "Contact and review",
          fields: ["contactName", "contactPhone", "contactEmail", "code"],
          render: (s) => (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="contactName" label="Your name" required defaultValue={initial.name} autoComplete="name" />
                <Input name="contactPhone" label="Mobile number" required defaultValue={initial.phone} autoComplete="tel" inputMode="tel" placeholder="0712 345 678" hint={signedIn ? undefined : "We text a code to confirm it is you."} />
                <Input name="contactEmail" type="email" label="Email" defaultValue={initial.email} autoComplete="email" className="sm:col-span-2" hint="For your contract and monthly invoices." />
              </div>
              <div className="rounded-[20px] bg-mist p-5">
                <p className="label text-ink-soft">Your request</p>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[150px_1fr]">
                  <dt className="text-ink-soft">Service</dt><dd className="font-semibold">{label(s.serviceSlug, services)}</dd>
                  <dt className="text-ink-soft">Where</dt><dd className="font-semibold">{String(s.area ?? "—")} · {String(s.propertyType ?? "")}</dd>
                  <dt className="text-ink-soft">How often</dt><dd className="font-semibold">{label(s.frequency, CONTRACT_FREQUENCIES)}{Array.isArray(s.visitDays) && s.visitDays.length ? ` · ${s.visitDays.join(", ")}` : ""}</dd>
                  <dt className="text-ink-soft">Term</dt><dd className="font-semibold">{label(String(s.termMonths ?? ""), CONTRACT_TERMS)}{s.startDate ? ` from ${String(s.startDate)}` : ""}</dd>
                  <dt className="text-ink-soft">Access</dt><dd className="font-semibold">{s.access ? accessLabel(String(s.access)) : "—"}</dd>
                  <dt className="text-ink-soft">Price</dt><dd className="font-semibold">Fixed per visit, in the contract we send you to accept</dd>
                </dl>
              </div>
              <p className="text-xs text-ink-soft">
                Nothing is charged now. We send you a written contract to review; it starts only once you accept it. See our{" "}
                <Link className="underline" href="/legal/terms">terms</Link> and <Link className="underline" href="/legal/privacy">privacy notice</Link>.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}

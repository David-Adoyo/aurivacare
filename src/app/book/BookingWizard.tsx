"use client";
import Link from "next/link";

import { StepForm, CodeField } from "@/components/app/StepForm";
import { Checks, Input, Select, Textarea, Toggle } from "@/components/app/fields";
import { submitBooking } from "@/server/actions/customer";
import { ADDONS, TIME_WINDOWS, bookingSchema } from "@/lib/schemas";
import { propertyTypes, kenyaAreas } from "@/config/services";
import { CONDITIONS, type PricingConfig } from "@/lib/pricing";
import { LivePrice } from "./LivePrice";

type Opt = { value: string; label: string; group: string };

export function BookingWizard({
  services,
  initial,
  minDate,
  signedIn,
  pricing,
}: {
  pricing: PricingConfig;
  services: Opt[];
  initial: { service?: string; area?: string; property?: string; date?: string; flexible?: boolean; name?: string; phone?: string; email?: string };
  minDate: string;
  signedIn: boolean;
}) {
  const label = (slug: unknown) => services.find((s) => s.value === slug)?.label ?? "—";
  return (
    <StepForm
      schema={bookingSchema}
      arrays={["addons"]}
      action={submitBooking}
      submitLabel={signedIn ? "Submit booking" : "Confirm my phone and book"}
      codeStep={(s) => <CodeField state={s} />}
      steps={[
        {
          title: "Service and property",
          fields: ["serviceSlug", "propertyType", "bedrooms", "bathrooms", "sizeSqm", "seats", "condition", "empty", "area", "address"],
          render: () => (
            <>
              <Select name="serviceSlug" label="Service" required defaultValue={initial.service} options={services.map((s) => ({ value: s.value, label: `${s.label} · ${s.group}` }))} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Select name="propertyType" label="Property type" required defaultValue={initial.property} options={propertyTypes} />
                <Input name="sizeSqm" label="Approximate size (m²)" inputMode="numeric" hint="Needed for lawns, compounds, floors and carpets. Optional for homes." />
                <Input name="bedrooms" label="Bedrooms" inputMode="numeric" />
                <Input name="bathrooms" label="Bathrooms" inputMode="numeric" />
                <Input name="seats" label="Sofa seats" inputMode="numeric" hint="Sofa & carpet cleaning only. Add carpet size in m² above." />
              </div>
              <Checks
                name="condition"
                type="radio"
                label="Condition of the space"
                defaultValues={["normal"]}
                options={CONDITIONS.map((c) => ({ value: c.value, label: `${c.label}: ${c.hint}` }))}
              />
              <Toggle name="empty" label="The property is empty (no furniture), for example before moving in or after moving out" />
              <div className="grid gap-5 sm:grid-cols-[1fr_2fr]">
                <Input name="area" label="Area or estate" required defaultValue={initial.area} list="areas" autoComplete="address-level2" />
                <Input name="address" label="Address" required placeholder="Building, floor, unit and road" autoComplete="street-address" hint="Shared only with the team assigned to your clean." />
              </div>
              <datalist id="areas">{kenyaAreas.map((a) => <option key={a} value={a} />)}</datalist>
              <LivePrice config={pricing} compact />
            </>
          ),
        },
        {
          title: "Date and time",
          fields: ["frequency", "date", "flexible", "timeWindow", "onsiteConfirmed", "onsiteName", "onsitePhone"],
          render: () => (
            <>
              <input type="hidden" name="frequency" value="one_time" />
              <p className="rounded-[16px] bg-mist px-4 py-3 text-sm">
                This books a <span className="font-semibold">one-time clean</span>. Need cleaning every week or month?{" "}
                <Link href="/regular-cleaning" className="font-semibold underline underline-offset-4">Set up a regular cleaning contract</Link>.
              </p>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input name="date" type="date" label="Preferred date" min={minDate} defaultValue={initial.date} required />
                <Select name="timeWindow" label="Time window" options={[...TIME_WINDOWS]} defaultValue="Any time" />
              </div>
              <Toggle name="flexible" defaultChecked={initial.flexible} label="I'm flexible on the date: suggest the best slot" />
              <div className="rounded-[20px] border border-lime-deep/40 bg-lime-soft/50 p-5">
                <p className="font-semibold">Someone needs to be there for the clean</p>
                <p className="mt-1 text-sm text-ink-soft">
                  For one-time cleans, please book a day when you, or an adult you trust, can be at the property for the whole visit: to let the team in, point out
                  priorities, and walk through the finished work with the team leader before they leave. Anything missed is fixed on the spot, which avoids
                  disagreements later. If nobody is there when the team arrives, the visit cannot go ahead and we will rebook it with you.
                </p>
                <Toggle name="onsiteConfirmed" label="I confirm that I, or someone I trust, will be at the property for the whole visit." />
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <Input name="onsiteName" label="Person on site, if not you" autoComplete="off" />
                  <Input name="onsitePhone" label="Their mobile number" inputMode="tel" placeholder="0712 345 678" autoComplete="off" />
                </div>
              </div>
            </>
          ),
        },
        {
          title: "Extras and access",
          fields: ["addons", "instructions"],
          render: () => (
            <>
              <Checks name="addons" label="Add-ons" options={ADDONS.map((a) => { const x = pricing.addons.find((y) => y.name === a); return { value: a, label: x ? `${a} (+KES ${x.priceKes.toLocaleString("en-KE")})` : a }; })} />
              <Textarea name="instructions" label="Access and special instructions" placeholder="Gate code, parking, pets, areas to skip, products to avoid…" maxLength={1500} />
              <LivePrice config={pricing} />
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
                <Input name="contactEmail" type="email" label="Email" defaultValue={initial.email} autoComplete="email" className="sm:col-span-2" hint="For your invoice and receipts." />
              </div>
              <div className="rounded-[20px] bg-mist p-5">
                <p className="label text-ink-soft">Your booking</p>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[140px_1fr]">
                  <dt className="text-ink-soft">Service</dt><dd className="font-semibold">{label(s.serviceSlug)}</dd>
                  <dt className="text-ink-soft">Where</dt><dd className="font-semibold">{String(s.area ?? "—")} · {String(s.propertyType ?? "")}</dd>
                  <dt className="text-ink-soft">When</dt><dd className="font-semibold">{s.date ? String(s.date) : "Flexible"} · {String(s.timeWindow || "Any time")} · One-time</dd>
                  <dt className="text-ink-soft">On site</dt><dd className="font-semibold">{s.onsiteName ? `${String(s.onsiteName)}${s.onsitePhone ? `, ${String(s.onsitePhone)}` : ""}` : "You"}, for the whole visit</dd>
                  {Array.isArray(s.addons) && s.addons.length > 0 && (<><dt className="text-ink-soft">Add-ons</dt><dd className="font-semibold">{s.addons.join(", ")}</dd></>)}
                </dl>
              </div>
              <LivePrice config={pricing} />
              <p className="text-xs text-ink-soft">
                By submitting you agree to our <Link className="underline" href="/legal/terms">terms</Link> and <Link className="underline" href="/legal/privacy">privacy notice</Link>. You pay only after you accept the price. If the property turns out to be materially different from what you describe, we may adjust the price before work starts.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}

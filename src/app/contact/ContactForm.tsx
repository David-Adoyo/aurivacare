"use client";
import Link from "next/link";

import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select, Textarea } from "@/components/app/fields";
import { sendContact } from "@/server/actions/customer";

export function ContactForm({ topic }: { topic?: string }) {
  return (
    <ActionForm action={sendContact} resetOnSuccess className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input name="name" label="Name" required autoComplete="name" />
        <Select name="topic" label="Topic" required defaultValue={topic ?? "Booking"} options={["Booking", "Quote", "Partner", "Careers", "Complaint", "Other"]} />
        <Input name="phone" label="Phone" inputMode="tel" autoComplete="tel" />
        <Input name="email" type="email" label="Email" autoComplete="email" />
      </div>
      <Textarea name="body" label="Message" required rows={6} />
      <div aria-hidden className="hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <p className="text-xs text-ink-soft">We use your details only to reply. See our <Link className="underline" href="/legal/privacy">privacy notice</Link>.</p>
      <SubmitButton className="btn btn-ink justify-self-start">Send message</SubmitButton>
    </ActionForm>
  );
}

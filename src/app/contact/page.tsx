import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHero } from "@/components/site/blocks";
import { ContactForm } from "./ContactForm";
import { T } from "@/components/ui/T";
import { getBusiness } from "@/server/business";
import { Phone, WhatsApp } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Contact", description: "Contact AUVIRA by phone, WhatsApp, email or the contact form.", alternates: { canonical: "/contact" } };

async function Form({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  await connection();
  const { topic } = await searchParams;
  return <ContactForm topic={topic} />;
}

export default async function Contact({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const b = await getBusiness();
  return (
    <>
      <PageHero eyebrow="Contact" title="Talk to a person." lead="Questions about a booking, a quote or working with us? We reply as quickly as we can." crumbs={[{ href: "/contact", label: "Contact" }]} tone="mist" />
      <section className="mx-auto grid max-w-[1320px] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:px-[clamp(32px,6vw,112px)]">
        <div className="grid h-fit gap-3">
          <a href={b.whatsappHref("Hello AUVIRA")} className="flex items-center gap-4 rounded-[20px] bg-navy p-5 text-paper on-dark"><WhatsApp /><span><span className="block font-semibold">WhatsApp</span><span className="text-sm text-paper/80"><T k="WHATSAPP" /></span></span></a>
          <a href={b.phoneHref()} className="flex items-center gap-4 rounded-[20px] bg-mist p-5"><Phone /><span><span className="block font-semibold">Phone</span><span className="text-sm text-ink-soft"><T k="PHONE" /></span></span></a>
          <div className="rounded-[20px] bg-mist p-5 text-sm">{b.str("SUPPORT_EMAIL") && <><p className="font-semibold">Customer support</p><p className="text-ink-soft"><a className="underline underline-offset-4" href={`mailto:${b.str("SUPPORT_EMAIL")}`}>{b.str("SUPPORT_EMAIL")}</a></p></>}{b.str("INFO_EMAIL") && <><p className="mt-3 font-semibold">General and business enquiries</p><p className="text-ink-soft"><a className="underline underline-offset-4" href={`mailto:${b.str("INFO_EMAIL")}`}>{b.str("INFO_EMAIL")}</a></p></>}<p className="mt-3 font-semibold">Hours</p><p className="text-ink-soft"><T k="SUPPORT_HOURS" /></p></div>
        </div>
        <div className="rounded-[28px] bg-paper p-6 ring-1 ring-line sm:p-8">
          <h2 className="display text-[1.9rem]">Send us a message</h2>
          <div className="mt-6">
            <Suspense fallback={<div className="h-96" />}>
              <Form searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
      </section>
    </>
  );
}

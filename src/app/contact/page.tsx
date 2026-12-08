import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { Faq, PageHero, Section } from "@/components/site/blocks";
import { ContactForm } from "./ContactForm";
import { T } from "@/components/ui/T";
import { getBusiness } from "@/server/business";
import { Phone, WhatsApp } from "@/components/ui/icons";

export const metadata: Metadata = { title: { absolute: "Contact AUVIRA · Cleaning company in Nairobi" }, description: "Call, WhatsApp or email AUVIRA for a cleaning booking, a business quote or help with an existing job. Office hours Monday to Friday, 9am to 5pm.", alternates: { canonical: "/contact" } };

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
      <Section id="which" title="The quickest way to reach us" tone="mist">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Book a clean", "The fastest route is online: choose your service, see the price and pick a date in a few minutes.", "/book", "Book a clean"],
            ["Get a business quote", "Offices, shops, schools, clinics, landlords and developers: tell us about the space and we send an itemised quotation.", "/quote", "Request a quote"],
            ["Help with a booking", "Reschedule, cancel, pay or report a problem from the booking page in your account, so the details are already there.", "/account", "My bookings"],
          ].map(([t, d, h, l]) => (
            <div key={h} className="rounded-[28px] bg-paper p-6">
              <h3 className="text-[1.1rem] font-bold">{t}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{d}</p>
              <Link href={h} className="mt-4 inline-block font-semibold underline underline-offset-4">{l}</Link>
            </div>
          ))}
        </div>
      </Section>
      <Section id="faq" title="Before you get in touch">
        <Faq
          id="faq-contact"
          items={[
            ["What should I include in my message?", "The service you need, the area of Nairobi, the size of the space (for example a two-bedroom apartment or a 300 m² office), your preferred dates and a phone number. Photos help for construction, debris and specialist jobs."],
            ["Can I book on WhatsApp?", "Yes. Send us the details on WhatsApp and we will help you book. Booking online is quicker if you want to see your price straight away."],
            ["When do you reply?", "During office hours, Monday to Friday 9am to 5pm, we reply as quickly as we can. Messages sent outside those hours are answered on the next working day."],
            ["I am a cleaning company. Who do I contact?", "Register on the partners page. Your company is verified online and you can then quote for contract opportunities."],
            ["I want to work as a cleaner.", "See our open vacancies and apply on your phone. AUVIRA never charges a fee to apply or to be hired."],
            ["How do I complain or report damage?", "Use \u201cSomething not right?\u201d on the booking page in your account, or contact us. Damage and safety incidents are handled first."],
          ]}
        />
      </Section>
    </>
  );
}

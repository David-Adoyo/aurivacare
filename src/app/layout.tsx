import type { Metadata, Viewport } from "next";
import { Inter_Tight, Manrope } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { StickyBar } from "@/components/layout/StickyBar";
import { RevealObserver } from "@/components/ui/Reveal";
import { businessDefaults, searchIndexing } from "@/config/business";
import { getBusiness } from "@/server/business";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const domain = String(businessDefaults.DOMAIN ?? "auvira.co.ke");

export const metadata: Metadata = {
  metadataBase: new URL(`https://${domain}`),
  title: {
    default: "AUVIRA · Professional cleaning & property care in Nairobi",
    template: "%s · AUVIRA",
  },
  description:
    "Book vetted cleaning teams for homes, offices, gardens and post-construction handovers in Nairobi, or request a project quote. Pay by M-Pesa once confirmed.",
  // No site-wide canonical: each page declares its own (a layout-level "/" would mark every page as a copy of the homepage).
  // Search engine ownership tags, set from env so verification needs no code change.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
  openGraph: {
    type: "website",
    siteName: "AUVIRA",
    locale: "en_KE",
    title: "AUVIRA · A better standard of clean",
    description: "Professional cleaning. Trusted people. Better spaces.",
  },
  twitter: { card: "summary_large_image" },
  // Previews are never indexed; production only when switched on (see searchIndexing).
  robots: searchIndexing() ? { index: true, follow: true } : { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#101c2c",
  width: "device-width",
  initialScale: 1,
};

// Organization schema: only confirmed facts (name, url). No ratings, no numbers.
const orgJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "AUVIRA",
  url: `https://${domain}`,
  slogan: "Professional cleaning. Trusted people. Better spaces.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const b = await getBusiness();
  return (
    <html lang="en-GB" className={`${interTight.variable} ${manrope.variable} antialiased`}>
      <body className="min-h-screen">
        <Header whatsapp={b.whatsappHref()} phone={b.phoneHref()} />
        <main id="main">{children}</main>
        <Footer />
        <StickyBar whatsapp={b.whatsappHref()} />
        <RevealObserver />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }} />
      </body>
    </html>
  );
}

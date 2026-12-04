/**
 * Image slots. Each slot has a shot brief for the commissioned photo shoot
 * ({{PHOTO_SHOOT}} in OPEN-QUESTIONS.md). Leave `src` empty to render an
 * art-directed placeholder; set `src` to a file in /public/images to go live.
 *
 * Never present placeholders as real AUVIRA staff, customers or jobs.
 */
export type ImageSlot = {
  src?: string;
  alt: string;
  brief: string;
  tone: "evergreen" | "sage" | "stone" | "mist";
};

export const images: Record<string, ImageSlot> = {
  hero: {
    alt: "An AUVIRA cleaner wiping a kitchen counter in a bright Nairobi apartment",
    brief: "Hero · crew mid-task in a bright Nairobi apartment, natural daylight, shallow depth of field",
    tone: "evergreen",
  },
  "hero-mobile": {
    alt: "A freshly cleaned living room with daylight across the floor",
    brief: "Hero mobile · 16:10 crop, finished living room, warm daylight",
    tone: "sage",
  },
  "family-residential": { alt: "A tidy apartment bedroom after a deep clean", brief: "Residential · made bed, clear surfaces, daylight", tone: "stone" },
  "family-commercial": { alt: "An open-plan office after evening cleaning", brief: "Commercial · empty open-plan office, polished floor", tone: "sage" },
  "family-construction": { alt: "A new-build interior free of builders' dust", brief: "Construction · new build, dust-free glazing, crew in PPE", tone: "mist" },
  "family-debris": { alt: "A cleared construction site with neatly bagged waste", brief: "Debris · cleared plot, sorted bags, licensed truck", tone: "stone" },
  "family-outdoor": { alt: "A freshly mown lawn in a Nairobi compound", brief: "Outdoor · mown lawn, trimmed hedge, morning light", tone: "sage" },
  "family-exterior": { alt: "A cleaner squeegeeing a large window", brief: "Exterior · squeegee on glass, reflections, detail", tone: "mist" },
  "family-specialist": { alt: "A sofa being steam cleaned", brief: "Specialist · upholstery extraction close-up", tone: "stone" },
  "family-hospitality": { alt: "A serviced apartment made ready for guests", brief: "Hospitality · folded towels, made bed, staged", tone: "sage" },
  ecosystem: {
    alt: "An AUVIRA team briefing before a commercial clean",
    brief: "Ecosystem · team briefing on site, uniforms, tablets, golden-hour light",
    tone: "evergreen",
  },
};

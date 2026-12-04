/**
 * Image slots. Current images were generated in Figma (file "AUVIRA — Website
 * Photography") as PLACEHOLDERS. They are AI-generated, must never be
 * presented as real AUVIRA staff, customers or jobs, and are replaced by the
 * commissioned shoot before launch ({{PHOTO_SHOOT}} in OPEN-QUESTIONS.md).
 * They carry no on-page tag; `aiGenerated: true` below tracks which to replace.
 */
export type ImageSlot = {
  src?: string;
  alt: string;
  brief: string;
  tone: "navy" | "sage" | "stone" | "mist";
  aiGenerated?: boolean;
  position?: string;
};

const ai = (src: string, alt: string, brief: string, position?: string): ImageSlot => ({
  src: `/images/${src}.jpg`,
  alt,
  brief,
  tone: "navy",
  aiGenerated: true,
  position,
});

export const images: Record<string, ImageSlot> = {
  hero: ai("hero", "A cleaner wiping a kitchen island in a bright, modern Nairobi apartment", "Hero · crew mid-task, bright apartment", "70% center"),
  "hero-mobile": ai("hero-mobile", "A sunlit, freshly cleaned living room with a light-oak floor", "Hero mobile · finished living room"),
  "family-residential": ai("family-residential", "A tidy apartment bedroom with fresh white linen after a deep clean", "Residential"),
  "family-commercial": ai("family-commercial", "An empty, spotless open-plan office at dusk", "Commercial"),
  "family-construction": ai("family-construction", "A cleaner wiping window frames in an empty new-build townhouse", "Construction & handover"),
  "family-debris": ai("family-debris", "A cleared construction plot with bagged waste beside a truck", "Debris & site clearance"),
  "family-outdoor": ai("family-outdoor", "A freshly mown lawn and trimmed hedge in a leafy compound", "Outdoor & lawn"),
  "family-exterior": ai("family-exterior", "A gloved hand drawing a squeegee across a large window", "Exterior & window"),
  "family-specialist": ai("family-specialist", "An extraction tool cleaning a light-grey fabric sofa", "Specialist"),
  "family-hospitality": ai("family-hospitality", "A serviced apartment bedroom with folded towels ready for guests", "Hospitality"),
  ecosystem: ai("ecosystem", "A cleaning team in navy uniforms briefing in a building lobby", "Team briefing"),
  business: ai("business", "A property manager reviewing a tablet in a freshly cleaned office lounge", "Business"),
  partners: ai("partners", "A cleaning company owner reviewing a contract beside an equipped service van", "Partners"),
  careers: ai("careers", "A trainer demonstrating microfibre technique to new cleaners", "Careers · training"),
  about: ai("about", "Professional cleaning tools laid out neatly on a stone surface", "About · tools still life"),
};

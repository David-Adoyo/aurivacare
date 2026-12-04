/**
 * Image slots. Current images were generated in Figma (file "AUVIRA — Website
 * Photography") as PLACEHOLDERS. They are AI-generated, must never be
 * presented as real AUVIRA CARE staff, customers or jobs, and are replaced by the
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
  business: ai("business-v2", "A facilities manager and a cleaning supervisor reviewing a checklist on a tablet in a spotless Nairobi office reception at sunset", "Business · client review in finished office", "38% center"),
  partners: ai("partners-v2", "A cleaning company owner and her team lead reviewing a job brief on a tablet beside a fully equipped service van", "Partners · company owner with equipped van", "45% center"),
  careers: ai("careers-v3", "A supervisor demonstrating microfibre technique with colour-coded cloths to three new team members", "Careers · training session", "center"),
  about: ai("about", "Professional cleaning tools laid out neatly on a stone surface", "About · tools still life"),
};

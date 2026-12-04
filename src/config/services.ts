/**
 * Service catalogue (Masterplan §6 Section 2, §7).
 * `quoteOnly` services always route to /quote. Everything else routes to
 * /book only once its slug is listed in {{LAUNCH_SERVICES}}.
 * `regulated` services are referral-only (Masterplan §9, §12).
 */

export type Service = {
  slug: string;
  name: string;
  keywords?: string[];
  quoteOnly?: boolean;
  regulated?: boolean;
};

export type ServiceFamily = {
  slug: string;
  name: string;
  short: string; // ≤14 words, homepage card
  image: string; // key in config/images.ts
  services: Service[];
};

export const families: ServiceFamily[] = [
  {
    slug: "residential-cleaning",
    name: "Residential Cleaning",
    short: "Regular, deep and one-off cleaning for apartments and homes.",
    image: "family-residential",
    services: [
      { slug: "regular-cleaning", name: "Regular home cleaning", keywords: ["mama fua", "house help", "weekly", "house cleaning"] },
      { slug: "deep-cleaning", name: "Deep cleaning", keywords: ["spring clean", "thorough"] },
      { slug: "move-out-cleaning", name: "Move-out cleaning", keywords: ["moving", "end of tenancy", "vacate", "move in"] },
      { slug: "laundry-and-ironing", name: "Laundry & ironing", keywords: ["mama fua", "clothes", "washing"] },
    ],
  },
  {
    slug: "commercial-cleaning",
    name: "Commercial Cleaning",
    short: "Offices, retail, schools, clinics and shared spaces, on your schedule.",
    image: "family-commercial",
    services: [
      { slug: "office-cleaning", name: "Office cleaning", keywords: ["workplace", "corporate"], quoteOnly: true },
      { slug: "retail-cleaning", name: "Retail & showroom cleaning", keywords: ["shop", "store"], quoteOnly: true },
      { slug: "school-cleaning", name: "School & campus cleaning", keywords: ["classroom"], quoteOnly: true },
      { slug: "clinic-cleaning", name: "Clinic cleaning", keywords: ["medical", "hospital"], quoteOnly: true },
    ],
  },
  {
    slug: "construction-cleaning",
    name: "Construction & Handover Cleaning",
    short: "From builders' dust to final sparkle, ready for occupation.",
    image: "family-construction",
    services: [
      { slug: "post-construction-cleaning", name: "Post-construction cleaning", keywords: ["after builders", "builders clean", "renovation", "new build"], quoteOnly: true },
      { slug: "handover-cleaning", name: "Pre-handover cleaning", keywords: ["handover", "snag"], quoteOnly: true },
      { slug: "renovation-cleaning", name: "Renovation clean-up", keywords: ["remodel", "after builders"], quoteOnly: true },
    ],
  },
  {
    slug: "debris-clearance",
    name: "Debris & Site Clearance",
    short: "Non-hazardous rubble, packaging and bulk waste, cleared responsibly.",
    image: "family-debris",
    services: [
      { slug: "rubble-removal", name: "Rubble & debris removal", keywords: ["waste", "construction waste", "skip"], quoteOnly: true },
      { slug: "bulk-waste-removal", name: "Bulk waste removal", keywords: ["junk", "furniture removal", "clutter"], quoteOnly: true },
      { slug: "site-clearance", name: "Site clearance", keywords: ["plot", "land clearing"], quoteOnly: true },
    ],
  },
  {
    slug: "outdoor-lawn-maintenance",
    name: "Outdoor & Lawn Maintenance",
    short: "Lawns, hedges, compounds and gardens kept neat year-round.",
    image: "family-outdoor",
    services: [
      { slug: "lawn-mowing", name: "Lawn mowing", keywords: ["grass", "garden"] },
      { slug: "hedge-trimming", name: "Hedge trimming", keywords: ["shrubs", "garden"] },
      { slug: "compound-cleaning", name: "Compound cleaning", keywords: ["yard", "parking"] },
      { slug: "garden-maintenance", name: "Garden maintenance", keywords: ["gardener", "landscaping"] },
    ],
  },
  {
    slug: "exterior-window-cleaning",
    name: "Exterior & Window Cleaning",
    short: "Windows, façades, gutters, driveways and solar panels.",
    image: "family-exterior",
    services: [
      { slug: "window-cleaning", name: "Window cleaning", keywords: ["glass"] },
      { slug: "facade-cleaning", name: "Façade cleaning", keywords: ["building exterior", "high-rise", "rope access"], quoteOnly: true },
      { slug: "gutter-cleaning", name: "Gutter cleaning", keywords: ["roof"] },
      { slug: "solar-panel-cleaning", name: "Solar panel cleaning", keywords: ["solar"] },
    ],
  },
  {
    slug: "specialist-cleaning",
    name: "Specialist Cleaning",
    short: "Carpets, upholstery, floors, degreasing and sanitisation.",
    image: "family-specialist",
    services: [
      { slug: "sofa-carpet-cleaning", name: "Sofa & carpet cleaning", keywords: ["sofa", "couch", "carpet", "rug", "upholstery", "mattress"] },
      { slug: "kitchen-degreasing", name: "Kitchen degreasing", keywords: ["grease", "commercial kitchen", "extractor"], quoteOnly: true },
      { slug: "floor-care", name: "Floor scrubbing & polishing", keywords: ["tiles", "terrazzo", "parquet"] },
      { slug: "water-tank-cleaning", name: "Water tank cleaning", keywords: ["tank", "reservoir"] },
      { slug: "fumigation", name: "Fumigation & pest control", keywords: ["pests", "bedbugs", "cockroaches", "termites"], quoteOnly: true, regulated: true },
    ],
  },
  {
    slug: "hospitality-property-care",
    name: "Hospitality & Property Care",
    short: "Airbnb turnovers, serviced apartments, hotels and tenant changeovers.",
    image: "family-hospitality",
    services: [
      { slug: "airbnb-turnover", name: "Airbnb turnover", keywords: ["short let", "holiday let", "bnb"] },
      { slug: "serviced-apartment-cleaning", name: "Serviced apartment cleaning", quoteOnly: true },
      { slug: "tenant-changeover", name: "Tenant changeover", keywords: ["landlord", "letting"] },
      { slug: "hotel-housekeeping", name: "Hotel housekeeping support", keywords: ["hotel"], quoteOnly: true },
    ],
  },
];

export const popular: { label: string; family: string; slug: string }[] = [
  { label: "Deep cleaning", family: "residential-cleaning", slug: "deep-cleaning" },
  { label: "Move-out cleaning", family: "residential-cleaning", slug: "move-out-cleaning" },
  { label: "Post-construction cleaning", family: "construction-cleaning", slug: "post-construction-cleaning" },
  { label: "Office cleaning", family: "commercial-cleaning", slug: "office-cleaning" },
  { label: "Sofa & carpet cleaning", family: "specialist-cleaning", slug: "sofa-carpet-cleaning" },
  { label: "Airbnb turnover", family: "hospitality-property-care", slug: "airbnb-turnover" },
  { label: "Lawn mowing", family: "outdoor-lawn-maintenance", slug: "lawn-mowing" },
  { label: "Water tank cleaning", family: "specialist-cleaning", slug: "water-tank-cleaning" },
];

export const serviceHref = (family: string, slug?: string) =>
  slug ? `/services/${family}/${slug}` : `/services/${family}`;

export const propertyTypes = [
  "Apartment",
  "House",
  "Office",
  "Commercial",
  "Construction site",
  "Outdoor area",
] as const;

/**
 * Area suggestions for the "Where?" field. This is a geography list for
 * autocomplete only: it does NOT mean AUVIRA CARE serves these places. Coverage
 * comes exclusively from {{SERVICE_AREAS}}.
 */
export const kenyaAreas = [
  "Kilimani", "Kileleshwa", "Lavington", "Westlands", "Parklands", "Spring Valley",
  "Runda", "Muthaiga", "Gigiri", "Karen", "Langata", "South B", "South C",
  "Upper Hill", "Hurlingham", "Riverside", "Loresho", "Kitisuru", "Rosslyn",
  "Nairobi CBD", "Ngong Road", "Kasarani", "Roysambu", "Embakasi", "Syokimau",
  "Ruaka", "Ruiru", "Kiambu", "Thika", "Rongai", "Kitengela", "Athi River",
  "Ngong", "Juja", "Limuru", "Mombasa", "Nyali", "Kisumu", "Nakuru", "Eldoret",
];

/** Look up a service (and its family) by slug. */
export function findService(slug: string | null | undefined): { family: ServiceFamily; service: Service } | null {
  if (!slug) return null;
  for (const family of families) {
    const service = family.services.find((s) => s.slug === slug);
    if (service) return { family, service };
  }
  return null;
}
export const findFamily = (slug: string) => families.find((f) => f.slug === slug) ?? null;
export const allServices = () => families.flatMap((f) => f.services.map((s) => ({ ...s, family: f.slug, familyName: f.name })));

/** Nairobi area copy for /locations and /locations/nairobi. Describes the kinds of property in each part of the city; coverage itself is confirmed at booking. */
export type Zone = { name: string; estates: string[]; text: string; links: { href: string; label: string }[] };

export const zones: Zone[] = [
  {
    name: "Westlands and Parklands",
    estates: ["Westlands", "Parklands", "Highridge", "Spring Valley", "Loresho"],
    text: "Apartment blocks, serviced apartments, short-let units and busy office towers. Regular home cleaning, Airbnb turnovers and office cleaning around working hours.",
    links: [{ href: "/services/hospitality-property-care/airbnb-turnover", label: "Airbnb turnover" }, { href: "/services/commercial-cleaning/office-cleaning", label: "Office cleaning" }],
  },
  {
    name: "Kilimani, Kileleshwa and Lavington",
    estates: ["Kilimani", "Kileleshwa", "Lavington", "Hurlingham", "Valley Arcade"],
    text: "Family apartments, townhouses and a steady flow of tenants moving in and out. Deep cleans, move-out cleans and tenant changeovers for landlords and agents.",
    links: [{ href: "/services/residential-cleaning/move-out-cleaning", label: "Move-out cleaning" }, { href: "/services/residential-cleaning/deep-cleaning", label: "Deep cleaning" }],
  },
  {
    name: "Karen, Langata and Runda",
    estates: ["Karen", "Langata", "Runda", "Muthaiga", "Gigiri", "Rosslyn"],
    text: "Larger homes with gardens, compounds, water tanks and solar panels. Home cleaning alongside lawn care, compound cleaning and specialist work.",
    links: [{ href: "/services/outdoor-lawn-maintenance", label: "Lawn and garden care" }, { href: "/services/specialist-cleaning/water-tank-cleaning", label: "Water tank cleaning" }],
  },
  {
    name: "Upper Hill, CBD and Kilimani offices",
    estates: ["Upper Hill", "CBD", "Ngong Road", "Community"],
    text: "Offices, clinics, banks and shops that need cleaning before opening or after closing, with proper eTIMS invoices and a fixed monthly schedule.",
    links: [{ href: "/services/commercial-cleaning", label: "Commercial cleaning" }, { href: "/regular-cleaning", label: "Cleaning contracts" }],
  },
  {
    name: "Ruaka, Kasarani and Thika Road",
    estates: ["Ruaka", "Kasarani", "Roysambu", "Kahawa", "Ridgeways", "Garden Estate"],
    text: "New apartment developments and family homes, many recently built. Post-construction cleans for developers and deep cleans for first occupants.",
    links: [{ href: "/services/construction-cleaning/post-construction-cleaning", label: "Post-construction cleaning" }, { href: "/services/construction-cleaning/handover-cleaning", label: "Handover cleaning" }],
  },
  {
    name: "South B, South C and Mombasa Road",
    estates: ["South B", "South C", "Nyayo Estate", "Imara Daima", "Mombasa Road"],
    text: "Apartments, family homes, warehouses and showrooms. Home cleaning, retail and showroom cleaning, and debris clearance after fit-outs.",
    links: [{ href: "/services/commercial-cleaning/retail-cleaning", label: "Retail cleaning" }, { href: "/services/debris-clearance", label: "Debris clearance" }],
  },
];

export const locationFaqs: [string, string][] = [
  ["Do you cover my estate?", "AUVIRA works across Nairobi. Enter your estate when you book: if we cannot reach it on your date, we tell you before you pay anything."],
  ["Do you charge extra for travel?", "Your price is confirmed before you pay, and nothing is added to it afterwards."],
  ["Can you clean several properties or branches?", "Yes. Businesses and landlords with several sites can have one contract, one schedule and one monthly eTIMS invoice. See cleaning contracts."],
  ["Do you work outside Nairobi?", "Our regular service is in Nairobi. For a project just outside the city, request a quote and we will tell you whether we can take it on."],
];

export const nairobiNeeds: { title: string; text: string }[] = [
  { title: "Dust in the dry season", text: "From December to March and June to October, red dust settles on sills, floors and furniture within days. Regular visits and well-sealed windows keep it under control." },
  { title: "Mud in the rains", text: "The long rains (March to May) and short rains (October to December) bring mud into entrances, stairwells and compounds. Entrances, mats and floors need more attention." },
  { title: "Hard water and stored water", text: "Limescale builds up on taps, showers and kettles, and most buildings rely on stored water. Bathrooms need descaling, and water tanks need cleaning at least once a year." },
  { title: "Constant construction", text: "New apartments go up every month. Fine building dust needs staged post-construction cleaning before anyone moves in." },
];

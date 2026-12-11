/**
 * Neighbourhood pages (/locations/nairobi/[area]). Each describes the kinds of property in the area
 * and what a clean there involves. Prices on the page are worked out live from Admin → Pricing for
 * that area, so the travel fee is always the real one. Coverage itself is confirmed at booking.
 */
export type Job = { slug: string; label: string; bedrooms?: number; bathrooms?: number; sizeSqm?: number; seats?: number };

export type Neighbourhood = {
  slug: string;
  name: string;
  /** Name the pricing zones know (used for the live travel fee and the booking link). */
  area: string;
  title: string;
  description: string;
  lead: string;
  intro: string[];
  homes: string[];
  plan: { title: string; text: string }[];
  jobs: Job[];
  covers: string[];
  faqs: [string, string][];
  nearby: string[];
};

export const neighbourhoods: Neighbourhood[] = [
  {
    slug: "kilimani",
    name: "Kilimani",
    area: "Kilimani",
    title: "Cleaning services in Kilimani",
    description: "House cleaning, deep cleaning and move-out cleaning in Kilimani apartments. Vetted AUVIRA teams, price confirmed before you pay by M-Pesa.",
    lead: "Apartment cleaning for Kilimani's tower blocks and short-lets: regular visits, deep cleans and move-out cleans, priced before you pay.",
    intro: [
      "Kilimani is mostly apartments: tall blocks off Argwings Kodhek, Lenana Road, Kindaruma Road and around Yaya Centre, with a lot of tenants moving in and out and a growing number of short-let units.",
      "That means most of our work here is regular cleaning for busy households, deep cleans at the start of a tenancy, move-out cleans that landlords and agents will sign off, and quick turnovers between guests.",
    ],
    homes: ["1–3 bedroom apartments in high-rise blocks", "Serviced and short-let apartments", "Penthouses and duplex units", "Small offices and studios in mixed-use blocks"],
    plan: [
      { title: "Building access", text: "Most blocks sign visitors in at the gate and send them up by lift. Add the block name, floor and unit to your booking, and tell security we are coming so the team is not kept at the gate." },
      { title: "Balconies and glass", text: "High floors collect dust on balcony rails, sliding doors and window tracks. Add balcony and interior windows if they need more than a wipe." },
      { title: "Move-in and move-out", text: "We clean to the checklist an agent inspects: inside cupboards, kitchen fittings, bathrooms descaled and floors done edge to edge." },
    ],
    jobs: [
      { slug: "regular-cleaning", label: "Regular clean, 2-bedroom apartment", bedrooms: 2, bathrooms: 2 },
      { slug: "deep-cleaning", label: "Deep clean, 2-bedroom apartment", bedrooms: 2, bathrooms: 2 },
      { slug: "move-out-cleaning", label: "Move-out clean, 2-bedroom apartment", bedrooms: 2, bathrooms: 2 },
      { slug: "airbnb-turnover", label: "Airbnb turnover, 1-bedroom", bedrooms: 1, bathrooms: 1 },
    ],
    covers: ["Argwings Kodhek Road", "Lenana Road", "Kindaruma Road", "Ralph Bunche Road", "Elgeyo Marakwet Road", "Around Yaya Centre", "Dennis Pritt Road", "Wood Avenue"],
    faqs: [
      ["Can you clean while I'm at work?", "Yes. Many Kilimani customers leave a key with the caretaker or security. Note who will let the team in when you book; everyone on the team is ID-checked."],
      ["Do you do end-of-tenancy cleaning for agents?", "Yes. Our move-out clean follows the checklist agents inspect, and landlords and agents can get an eTIMS invoice."],
      ["How soon can you come?", "Pick a date when you book. You see the available dates and your price before you pay anything."],
    ],
    nearby: ["kileleshwa", "lavington", "westlands"],
  },
  {
    slug: "westlands",
    name: "Westlands",
    area: "Westlands",
    title: "Cleaning services in Westlands",
    description: "Apartment, Airbnb and office cleaning in Westlands and Parklands. Vetted AUVIRA teams, written checklists, price confirmed before you pay.",
    lead: "Home, short-let and office cleaning in Westlands and Parklands, scheduled around traffic and working hours.",
    intro: [
      "Westlands mixes office towers, hotels and dense apartment blocks, from Woodvale Grove and Mpaka Road out to Parklands and Highridge. A lot of homes here are rented short-term or by people who travel for work.",
      "We plan Westlands visits around the traffic: early starts for homes, and evening or weekend slots for offices that need to be clean before the working day.",
    ],
    homes: ["Apartments in Westlands and Parklands blocks", "Serviced and short-let apartments", "Offices and co-working floors", "Shops and showrooms"],
    plan: [
      { title: "Short-let turnovers", text: "Fresh linen, bathroom and kitchen reset, restock check and photos for the host, timed between check-out and the next check-in." },
      { title: "Offices out of hours", text: "Office cleaning before opening or after closing, on a fixed schedule with one monthly eTIMS invoice." },
      { title: "Getting there on time", text: "We plan routes around Waiyaki Way and Ring Road traffic, and give you an arrival window when the booking is confirmed." },
    ],
    jobs: [
      { slug: "regular-cleaning", label: "Regular clean, 1-bedroom apartment", bedrooms: 1, bathrooms: 1 },
      { slug: "airbnb-turnover", label: "Airbnb turnover, 2-bedroom", bedrooms: 2, bathrooms: 2 },
      { slug: "deep-cleaning", label: "Deep clean, 2-bedroom apartment", bedrooms: 2, bathrooms: 2 },
      { slug: "window-cleaning", label: "Interior window cleaning, 2-bedroom", bedrooms: 2, bathrooms: 1 },
    ],
    covers: ["Westlands", "Parklands", "Highridge", "Woodvale Grove", "Mpaka Road", "Brookside", "Riverside Drive", "Spring Valley"],
    faqs: [
      ["Do you clean Airbnbs between guests?", "Yes. Book an Airbnb turnover for each changeover, or set up a regular plan if you host often."],
      ["Can you clean our office after hours?", "Yes. Request a quote for office cleaning with your hours, and we will set a fixed schedule and monthly invoice."],
      ["Is travel included in the price?", "Yes. The price you accept includes travel; nothing is added afterwards."],
    ],
    nearby: ["kilimani", "kileleshwa", "lavington"],
  },
  {
    slug: "lavington",
    name: "Lavington",
    area: "Lavington",
    title: "Cleaning services in Lavington",
    description: "House cleaning, deep cleaning and compound care for Lavington townhouses and family homes. Vetted teams, price confirmed before you pay.",
    lead: "Cleaning for Lavington's townhouses, maisonettes and family homes, inside and out.",
    intro: [
      "Lavington is leafy and residential: townhouses and maisonettes in gated compounds, standalone family homes, and newer apartment blocks around James Gichuru Road and Lavington Mall.",
      "Homes here tend to be larger, with gardens, staff quarters and more than one floor, so deep cleans take a bigger team and compound care is often booked alongside.",
    ],
    homes: ["Townhouses and maisonettes in gated compounds", "Standalone family homes with gardens", "Newer apartment blocks", "Home offices"],
    plan: [
      { title: "Bigger homes, bigger team", text: "For three or more bedrooms we send enough cleaners to finish in one working day, and the price shows the team size before you accept." },
      { title: "Inside and out", text: "Add compound sweeping, lawn mowing or hedge trimming so the outside matches the inside." },
      { title: "Gated compounds", text: "Tell the compound gate we are coming; the team carries ID and the booking reference." },
    ],
    jobs: [
      { slug: "regular-cleaning", label: "Regular clean, 3-bedroom home", bedrooms: 3, bathrooms: 3 },
      { slug: "deep-cleaning", label: "Deep clean, 3-bedroom home", bedrooms: 3, bathrooms: 3 },
      { slug: "lawn-mowing", label: "Lawn mowing, 300 m²", sizeSqm: 300 },
      { slug: "sofa-carpet-cleaning", label: "Sofa cleaning, 5 seats", seats: 5 },
    ],
    covers: ["James Gichuru Road", "Lavington Green", "Muthangari Road", "Gitanga Road", "Hatheru Road", "Around Lavington Mall", "Valley Arcade", "Mbaazi Avenue"],
    faqs: [
      ["Can you clean a four or five-bedroom house?", "Yes. Enter the bedrooms and bathrooms when you book and the price, team size and time are shown before you pay. Larger homes are checked by our team first."],
      ["Do you also do the garden?", "Yes. Lawn mowing, hedge trimming, compound cleaning and garden maintenance can be booked on their own or on the same day."],
      ["Do I need to provide cleaning products?", "No. Products and equipment are included in the price."],
    ],
    nearby: ["kilimani", "kileleshwa", "westlands"],
  },
  {
    slug: "kileleshwa",
    name: "Kileleshwa",
    area: "Kileleshwa",
    title: "Cleaning services in Kileleshwa",
    description: "Apartment cleaning, deep cleans and move-out cleans in Kileleshwa. Vetted AUVIRA teams, written checklists, pay by M-Pesa.",
    lead: "Regular, deep and move-out cleaning for Kileleshwa's family apartments, priced before you pay.",
    intro: [
      "Kileleshwa sits between Kilimani and Lavington, with family-size apartments along Othaya Road, Kandara Road and Laikipia Road, many with balconies, servants' quarters and shared compounds.",
      "Households here often book a regular weekly or fortnightly clean, with a deep clean every few months and a move-out clean when the lease ends.",
    ],
    homes: ["2–4 bedroom family apartments", "Apartments with servants' quarters", "Townhouses in small compounds", "Home offices"],
    plan: [
      { title: "Regular plans", text: "Weekly or fortnightly visits from a consistent team, with recurring plans scheduled together." },
      { title: "Kitchens and bathrooms", text: "Hard water leaves limescale on taps and showers; our deep clean descales bathrooms and degreases kitchens." },
      { title: "Balconies", text: "Add balcony cleaning to clear the dust and leaves that build up between visits." },
    ],
    jobs: [
      { slug: "regular-cleaning", label: "Regular clean, 3-bedroom apartment", bedrooms: 3, bathrooms: 2 },
      { slug: "deep-cleaning", label: "Deep clean, 3-bedroom apartment", bedrooms: 3, bathrooms: 2 },
      { slug: "move-out-cleaning", label: "Move-out clean, 3-bedroom apartment", bedrooms: 3, bathrooms: 2 },
      { slug: "sofa-carpet-cleaning", label: "Sofa cleaning, 3 seats", seats: 3 },
    ],
    covers: ["Othaya Road", "Kandara Road", "Laikipia Road", "Kileleshwa Ring Road", "Gatundu Road", "Mandera Road", "Oloitokitok Road", "Kangundo Road"],
    faqs: [
      ["Can I have the same cleaner each time?", "For regular plans we keep the same team where we can, and tell you before any change."],
      ["What if something on the checklist is missed?", "Tell us within 24 hours and we come back to re-clean it, free."],
      ["How do I pay?", "By M-Pesa from your account, once you have accepted the price."],
    ],
    nearby: ["kilimani", "lavington", "westlands"],
  },
  {
    slug: "karen",
    name: "Karen",
    area: "Karen",
    title: "Cleaning services in Karen",
    description: "House cleaning, deep cleaning, garden care and water tank cleaning for Karen homes. Vetted AUVIRA teams, price confirmed before you pay.",
    lead: "Cleaning and property care for Karen's larger homes: inside, outside and the water tanks.",
    intro: [
      "Karen homes sit on larger plots, often with gardens, staff quarters, water tanks, boreholes and solar panels. A full clean here covers more rooms and more ground than in town.",
      "Customers in Karen and Langata often combine a deep clean with lawn and compound care, or book a yearly water tank clean before the dry season.",
    ],
    homes: ["Large standalone homes on big plots", "Cottages and guest houses", "Townhouses in gated communities", "Homes with water tanks and solar panels"],
    plan: [
      { title: "Plan for the size", text: "Large homes get a bigger team so the job is finished in a day; the price and team size are shown before you pay." },
      { title: "Water and solar", text: "Water tank cleaning and solar panel cleaning are checked by our team first, then quoted from the tank size or panel area." },
      { title: "Pets and gates", text: "Let us know about dogs and the gate procedure in your booking notes so the team can get in safely." },
    ],
    jobs: [
      { slug: "deep-cleaning", label: "Deep clean, 4-bedroom home", bedrooms: 4, bathrooms: 4 },
      { slug: "regular-cleaning", label: "Regular clean, 4-bedroom home", bedrooms: 4, bathrooms: 3 },
      { slug: "lawn-mowing", label: "Lawn mowing, 600 m²", sizeSqm: 600 },
      { slug: "compound-cleaning", label: "Compound cleaning, 400 m²", sizeSqm: 400 },
    ],
    covers: ["Karen", "Langata", "Hardy", "Bogani Road", "Karen Road", "Marula Lane", "Miotoni", "Around The Hub Karen"],
    faqs: [
      ["Do you clean water tanks in Karen?", "Yes. Water tank cleaning is checked by our team and quoted from the tank size and access."],
      ["Is there a travel charge for Karen?", "The travel fee for your area is already in the price you see. Nothing is added after you accept."],
      ["Can you look after the garden as well?", "Yes. Lawn mowing, hedge trimming, compound cleaning and garden maintenance are all available."],
    ],
    nearby: ["runda", "lavington", "south-b-south-c"],
  },
  {
    slug: "runda",
    name: "Runda",
    area: "Runda",
    title: "Cleaning services in Runda",
    description: "House cleaning, deep cleaning and compound care in Runda, Muthaiga and Gigiri. Vetted, ID-checked AUVIRA teams, price confirmed before you pay.",
    lead: "Discreet, thorough cleaning for homes in Runda, Muthaiga and Gigiri.",
    intro: [
      "Runda is a gated estate of large family homes, close to Gigiri and the UN, with Muthaiga and Rosslyn nearby. Many households have staff and want a specialist team for deep cleans, moves and seasonal work.",
      "Security matters here, so every AUVIRA cleaner is ID-checked, carries the booking reference, and is registered with your gate before the visit.",
    ],
    homes: ["Large family homes in Runda estate", "Homes in Muthaiga, Gigiri and Rosslyn", "Diplomatic and expatriate residences", "Guest cottages"],
    plan: [
      { title: "Estate security", text: "Add the names your gate needs to your booking; we send the team list and booking reference in advance." },
      { title: "Moves and handovers", text: "Move-in and move-out cleans for relocating families, finished to a standard an agent or landlord will sign off." },
      { title: "Working with your staff", text: "Our deep clean focuses on what day-to-day cleaning can't reach: inside cupboards and appliances, grout, high surfaces and floors." },
    ],
    jobs: [
      { slug: "deep-cleaning", label: "Deep clean, 5-bedroom home", bedrooms: 5, bathrooms: 5 },
      { slug: "move-out-cleaning", label: "Move-out clean, 4-bedroom home", bedrooms: 4, bathrooms: 4 },
      { slug: "sofa-carpet-cleaning", label: "Sofa and carpet cleaning, 8 seats", seats: 8 },
      { slug: "garden-maintenance", label: "Garden maintenance, 800 m²", sizeSqm: 800 },
    ],
    covers: ["Runda estate", "Runda Grove", "Muthaiga", "Muthaiga North", "Gigiri", "Rosslyn", "Kitisuru", "Peponi Road"],
    faqs: [
      ["Are your cleaners vetted?", "Yes. Everyone on an AUVIRA team is ID-checked and trained to our written checklist."],
      ["Can you clean before we move in or out?", "Yes. Book a move-out clean or tenant changeover; larger homes are checked by our team first."],
      ["Do you invoice?", "Yes. You get an invoice and receipt for every job; companies and embassies can have eTIMS invoices."],
    ],
    nearby: ["karen", "westlands", "ruaka"],
  },
  {
    slug: "south-b-south-c",
    name: "South B and South C",
    area: "South C",
    title: "Cleaning services in South B and South C",
    description: "House cleaning, deep cleaning and sofa cleaning in South B, South C and Mombasa Road. Vetted AUVIRA teams, pay by M-Pesa.",
    lead: "Home cleaning for South B, South C and the estates along Mombasa Road.",
    intro: [
      "South B and South C are established family estates of maisonettes and apartments, close to Mombasa Road, Wilson Airport and the industrial area. Dust from the main roads and building works settles fast.",
      "Families here book regular cleans to keep on top of the dust, deep cleans before holidays and visitors, and sofa and carpet cleaning a couple of times a year.",
    ],
    homes: ["Maisonettes in South B and South C courts", "Apartments along Mombasa Road", "Family homes in Nyayo Estate and Imara Daima", "Small offices and shops"],
    plan: [
      { title: "Road dust", text: "Regular visits keep the dust from Mombasa Road and building sites from settling in; window tracks and sills get extra attention." },
      { title: "Sofas and carpets", text: "Fabric sofas and carpets hold dust and stains; our cleaning lifts both, priced by the number of seats." },
      { title: "Before and after visitors", text: "Book a deep clean before guests arrive, and a regular clean after they leave." },
    ],
    jobs: [
      { slug: "regular-cleaning", label: "Regular clean, 3-bedroom maisonette", bedrooms: 3, bathrooms: 2 },
      { slug: "deep-cleaning", label: "Deep clean, 3-bedroom maisonette", bedrooms: 3, bathrooms: 2 },
      { slug: "sofa-carpet-cleaning", label: "Sofa cleaning, 7 seats", seats: 7 },
      { slug: "window-cleaning", label: "Interior window cleaning, 3-bedroom", bedrooms: 3, bathrooms: 2 },
    ],
    covers: ["South B", "South C", "Nyayo Estate", "Imara Daima", "Mombasa Road", "Capital Hill", "Mugoya", "Akiba"],
    faqs: [
      ["Do you clean sofas at home?", "Yes. Sofa and carpet cleaning is done at your home and priced by the number of seats."],
      ["Do you cover Imara Daima and Nyayo Estate?", "Yes, across this side of the city. Enter your estate when you book; if we can't reach it on your date we tell you before you pay."],
      ["Do I need to be home?", "Someone needs to let the team in and be reachable. Add their name and number in the booking."],
    ],
    nearby: ["karen", "kilimani", "ruaka"],
  },
  {
    slug: "ruaka",
    name: "Ruaka",
    area: "Ruaka",
    title: "Cleaning services in Ruaka",
    description: "Post-construction, move-in and regular cleaning for Ruaka's new apartments. Vetted AUVIRA teams, price confirmed before you pay.",
    lead: "Move-in, post-construction and regular cleaning for Ruaka's new apartment blocks.",
    intro: [
      "Ruaka, just past the Nairobi–Kiambu boundary off Limuru Road, has grown fast: new apartment blocks go up every year, and many tenants are the first people to live in their unit.",
      "New units come with fine building dust, paint and grout residue. Developers book post-construction cleans before handover, and first tenants book a move-in deep clean.",
    ],
    homes: ["New-build apartment blocks", "Studios and 1–2 bedroom apartments", "Units being handed over by developers", "Shops on the ground floor of new blocks"],
    plan: [
      { title: "Building dust", text: "Post-construction cleaning happens in stages: dust removal, residue, then a final detail clean. It is quoted after a site check." },
      { title: "First tenants", text: "A deep clean before you move in gets the dust out of cupboards, tracks and fittings." },
      { title: "Several units", text: "Developers and landlords with several units get one quote, one schedule and one eTIMS invoice." },
    ],
    jobs: [
      { slug: "deep-cleaning", label: "Move-in deep clean, 2-bedroom apartment", bedrooms: 2, bathrooms: 2 },
      { slug: "regular-cleaning", label: "Regular clean, 1-bedroom apartment", bedrooms: 1, bathrooms: 1 },
      { slug: "post-construction-cleaning", label: "Post-construction clean (quoted after a site check)" },
      { slug: "tenant-changeover", label: "Tenant changeover, 2-bedroom apartment", bedrooms: 2, bathrooms: 2 },
    ],
    covers: ["Ruaka town", "Limuru Road", "Ndenderu", "Banana", "Gachie", "Two Rivers area", "Rosslyn Riviera", "Kiambu Road junction"],
    faqs: [
      ["Do you clean new apartments before handover?", "Yes. Request a quote for post-construction cleaning with the number of units; we check the site and quote in writing."],
      ["Is Ruaka in your service area?", "Yes. The travel fee for Ruaka is included in the price you see when you book."],
      ["Can you clean many units at once?", "Yes. Developers and landlords can book several units on one quote and one invoice."],
    ],
    nearby: ["runda", "westlands", "kilimani"],
  },
];

export const findNeighbourhood = (slug: string) => neighbourhoods.find((n) => n.slug === slug);

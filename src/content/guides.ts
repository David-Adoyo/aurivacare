/** Practical guides (Masterplan §13). Original copy; no statistics or unverifiable claims. */
export type Block = { h?: string; p?: string[]; list?: string[] };
export type Guide = { slug: string; title: string; description: string; family: string; minutes: number; body: Block[] };

export const guides: Guide[] = [
  {
    slug: "move-out-cleaning-checklist-nairobi",
    title: "Move-out cleaning checklist for Nairobi rentals",
    description: "A room-by-room checklist to hand back a rental in good condition, and what to agree with your landlord first.",
    family: "residential-cleaning",
    minutes: 6,
    body: [
      { p: ["Handing back keys goes more smoothly when the property is clean, empty and photographed. Start by asking your landlord or agent what condition they expect, and read the inventory you signed when you moved in."] },
      { h: "Before cleaning day", list: ["Remove everything: furniture, boxes and items in cupboards", "Arrange for water and power to stay on until after the clean", "Fix small damage you agreed to repair, such as nail holes", "Take dated photos of each room before you start"] },
      { h: "Kitchen", list: ["Inside and outside all cupboards and drawers", "Oven, hob and extractor degreased", "Fridge emptied, defrosted and wiped", "Sink and taps descaled", "Tiled splashbacks and grout"] },
      { h: "Bathrooms", list: ["Toilet, basin, bath or shower descaled and disinfected", "Shower screens and mirrors polished", "Extractor fan and vents dusted", "Grout and silicone cleaned"] },
      { h: "Every room", list: ["Ceilings and corners free of cobwebs", "Light switches, sockets and doors wiped", "Skirting boards and window sills", "Windows inside, and tracks vacuumed", "Floors vacuumed and mopped last"] },
      { h: "After the clean", p: ["Walk through with the checklist, take a second set of dated photos and keep them with your tenancy documents. If the landlord raises an issue, the photos help you agree what happened."] },
    ],
  },
  {
    slug: "post-construction-cleaning-stages",
    title: "The three stages of a post-construction clean",
    description: "Rough clean, detailed clean and final sparkle: what happens at each stage and when to book them.",
    family: "construction-cleaning",
    minutes: 5,
    body: [
      { p: ["Construction dust is fine and it settles for days. That is why professional builders' cleans are done in stages that follow the programme, rather than in one visit at the end."] },
      { h: "1. Rough clean", p: ["Once the dusty trades have finished, debris and packaging are removed and heavy dust is vacuumed. Floors are swept and protective coverings may be lifted."] },
      { h: "2. Detailed clean", p: ["Every surface is cleaned: frames, sills, switches, sockets, fittings, cupboards inside and out. Paint and cement splashes are treated with methods suited to each surface, tested first."] },
      { h: "3. Final sparkle", p: ["Just before inspection or handover, a light final clean removes the dust that has settled since, and glass, mirrors and fittings are polished."] },
      { h: "Booking tips", list: ["Share your programme and handover date when requesting a quote", "Tell us about access hours, lifts and parking for vehicles", "Agree how non-hazardous waste will be removed and evidenced", "Ask for photo evidence at each stage for your handover pack"] },
    ],
  },
  {
    slug: "how-to-choose-an-office-cleaning-company",
    title: "How to choose an office cleaning company in Kenya",
    description: "The questions to ask, the documents to check and what a good cleaning scope looks like.",
    family: "commercial-cleaning",
    minutes: 7,
    body: [
      { p: ["A good cleaning contract is mostly about clarity: who does what, when, to what standard, and how you will know it was done."] },
      { h: "Check the basics", list: ["Company registration and KRA PIN", "Tax compliance certificate", "County business permit", "Ability to issue eTIMS invoices", "Insurance appropriate to your site"] },
      { h: "Ask for a written scope", p: ["The scope should list areas, tasks, frequency, hours, consumables and who supplies them. Vague scopes lead to disputes."] },
      { h: "Ask how quality is checked", list: ["Checklists per area", "Supervisor visits", "Photo evidence or reports", "A named contact and response times for issues"] },
      { h: "Compare more than price", p: ["The cheapest quote often leaves things out. Compare the scope line by line, including staffing levels, equipment and consumables."] },
    ],
  },
  {
    slug: "airbnb-turnover-checklist",
    title: "An Airbnb turnover checklist that guests notice",
    description: "What to reset between guests, how to handle linen and how to keep evidence for disputes.",
    family: "hospitality-property-care",
    minutes: 5,
    body: [
      { p: ["Guests judge a stay in the first five minutes. A consistent turnover checklist protects your reviews and your property."] },
      { h: "Reset", list: ["Strip and remake beds with fresh linen", "Bathrooms cleaned and disinfected, fresh towels set out", "Kitchen cleared, dishes washed and put away", "Bins emptied and liners replaced", "Floors vacuumed and mopped"] },
      { h: "Restock", list: ["Toilet paper, soap and shampoo", "Coffee, tea and basics you provide", "Spare bulbs and batteries for remotes"] },
      { h: "Inspect and record", p: ["Photograph each room after the turnover and note any damage or missing items. Time-stamped photos help if you need to raise a claim."] },
    ],
  },
  {
    slug: "how-often-to-clean-a-water-tank",
    title: "How often should you clean a water tank?",
    description: "Signs your tank needs cleaning, what a proper tank clean involves and how to keep stored water safe.",
    family: "specialist-cleaning",
    minutes: 4,
    body: [
      { p: ["Stored water picks up sediment, algae and debris over time, especially in tanks exposed to sunlight or with loose lids. Cleaning at least once a year is a sensible baseline."] },
      { h: "Signs it is time", list: ["Visible sediment or slime", "Discoloured water or an unusual smell", "Insects or debris inside the tank", "It has been more than a year"] },
      { h: "What a proper clean includes", list: ["Tank drained and sludge removed", "Walls and floor scrubbed", "Sanitised with approved products", "Thorough rinse before refilling", "Lid and overflow checked for gaps"] },
    ],
  },
  {
    slug: "deep-clean-vs-regular-clean",
    title: "Deep clean or regular clean: which do you need?",
    description: "The difference between the two, and why most regular plans start with a deep clean.",
    family: "residential-cleaning",
    minutes: 4,
    body: [
      { p: ["A regular clean keeps a home in order. A deep clean resets it. If your home has not been professionally cleaned for a while, start with a deep clean so regular visits can maintain the standard."] },
      { h: "A regular clean covers", list: ["Reachable surfaces dusted", "Kitchen and bathrooms cleaned", "Floors vacuumed and mopped", "Beds made and rubbish removed"] },
      { h: "A deep clean adds", list: ["Inside cupboards and appliances", "Grout, limescale and soap scum", "Doors, frames, skirting and fittings", "Behind and under movable furniture"] },
    ],
  },
];

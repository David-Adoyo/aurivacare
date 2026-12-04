/**
 * Unique, factual copy for every family and service page (Masterplan §7).
 * Rules: UK English; no prices, statistics, ratings or guarantees unless a
 * {{TOKEN}} supplies them; describe what we do, not what we cannot prove.
 */

export type FamilyCopy = { title: string; lead: string; intro: string; why: string[]; faqs: [string, string][] };
export type ServiceCopy = { lead: string; includes: string[]; idealFor: string; faqs: [string, string][] };

export const familyCopy: Record<string, FamilyCopy> = {
  "residential-cleaning": {
    title: "Home cleaning in Nairobi",
    lead: "Regular, deep and move-out cleaning for apartments, maisonettes and family homes, done by vetted teams who follow one written method.",
    intro: "Whether you need a weekly reset or a top-to-bottom clean before guests arrive, we match the team and equipment to the size of your home and confirm the price before anything is charged.",
    why: ["One written cleaning method, from the kitchen to the last skirting board", "ID-verified cleaners who have completed AUVIRA CARE training", "Price confirmed before you pay, then M-Pesa in a few taps", "Reschedule or cancel online in line with our policy"],
    faqs: [
      ["Do I need to be home during the clean?", "No. Many customers leave access instructions with security or a caretaker. Add them in the booking and we will follow them exactly."],
      ["Do you bring cleaning products and equipment?", "Our supplies policy explains what the team brings and what we may ask you to provide. You can also ask us to use your own products."],
      ["Can I book the same cleaner each time?", "For recurring plans we aim to keep the same team so they learn your home. If anything changes we tell you in advance."],
    ],
  },
  "commercial-cleaning": {
    title: "Office and commercial cleaning",
    lead: "Scheduled cleaning for offices, shops, schools and clinics, planned around your opening hours and invoiced properly.",
    intro: "Every commercial contract starts with a site walk-through and a written scope. We agree frequency, hours, consumables and reporting, then send a quote you can share with procurement.",
    why: ["Written scope and schedule agreed before work begins", "KRA-compliant invoicing with eTIMS support for businesses", "Supervised teams with checklists and photo evidence", "One contact for multi-site and out-of-hours work"],
    faqs: [
      ["Can you clean outside business hours?", "Yes. Early-morning, evening and weekend schedules are common for offices and retail. Tell us your access hours in the quote request."],
      ["Do you provide washroom consumables?", "We can include consumables such as soap and paper in the contract, or work with your existing supplier. It is agreed in the scope."],
      ["Do you clean clinical areas?", "We clean clinics and consulting rooms to a written protocol. Specialist clinical waste is handled only by licensed providers."],
    ],
  },
  "construction-cleaning": {
    title: "Post-construction and handover cleaning",
    lead: "From builders' dust to a final sparkle: staged cleaning for new builds, renovations and handovers, ready for occupation.",
    intro: "Construction cleans are quoted after a site visit. We plan the rough clean, the detailed clean and the final sparkle around your programme, and record each stage with photos.",
    why: ["Staged plan that fits your construction programme", "HEPA vacuums and the right tools for fine dust", "Photo evidence at each stage for your handover pack", "Non-hazardous debris removed by licensed handlers"],
    faqs: [
      ["When should the clean be booked?", "Book once the trades have finished dusty work. For large sites we often clean floor by floor as each is released."],
      ["Do you remove paint and cement splashes?", "Yes, using methods suited to each surface. We test in an inconspicuous area first and flag anything that needs the contractor."],
      ["Can you work to a handover deadline?", "Yes. Share the deadline and access hours in the quote request and we will plan the team size around it."],
    ],
  },
  "debris-clearance": {
    title: "Debris and site clearance",
    lead: "Rubble, packaging and bulk waste cleared from sites and properties, with disposal at licensed facilities.",
    intro: "We clear non-hazardous waste only, and only through NEMA-licensed handlers. Every job closes with a disposal receipt, so you know where your waste went.",
    why: ["Non-hazardous waste only, through licensed handlers", "Disposal receipts uploaded to your job record", "Loading, sweeping and a tidy finish included in scope", "Quoted by volume and access after a site check"],
    faqs: [
      ["Do you take hazardous waste?", "No. Asbestos, chemicals, clinical and other hazardous waste must go to specialist licensed contractors. We can point you to the right service."],
      ["How do you price clearance?", "By estimated volume, access and distance to the licensed site. Photos in your quote request help us price quickly."],
      ["Will I get proof of disposal?", "Yes. Debris jobs are not closed until the disposal receipt from the licensed facility is on file."],
    ],
  },
  "outdoor-lawn-maintenance": {
    title: "Lawn, garden and compound care",
    lead: "Lawns, hedges, compounds and gardens kept neat, on a schedule that suits the season.",
    intro: "Book a one-off tidy or a regular visit. Teams bring their own mowers and trimmers and leave the compound swept and clippings removed or composted as you prefer.",
    why: ["Regular or one-off visits", "Teams bring mowers, trimmers and hand tools", "Clippings removed or composted on site, your choice", "Combine with compound and gutter cleaning"],
    faqs: [
      ["How often should a lawn be cut?", "In the rains, many Nairobi lawns need cutting every one to two weeks; in dry spells less often. We can suggest a schedule after the first visit."],
      ["Do you remove garden waste?", "We can bag and remove green waste, or leave it for composting. Say which in your booking."],
    ],
  },
  "exterior-window-cleaning": {
    title: "Window, façade and exterior cleaning",
    lead: "Windows, glass, gutters, driveways and solar panels, with high-level work done safely by certified teams.",
    intro: "Ground-level windows and gutters can be booked directly. Façades and high-level glazing are quoted after a survey and handled only by partners certified for work at height.",
    why: ["Streak-free glass using purified-water and squeegee methods", "High-level work only by work-at-height certified teams", "Gutters cleared and downpipes checked", "Solar panels cleaned with non-abrasive methods"],
    faqs: [
      ["Do you clean high-rise façades?", "Yes, through partners certified for rope access or powered platforms. These jobs are quoted after a site survey and method statement."],
      ["How often should solar panels be cleaned?", "Dust and bird droppings reduce output. Many owners clean every few months; we can suggest a schedule after inspecting the panels."],
    ],
  },
  "specialist-cleaning": {
    title: "Specialist cleaning",
    lead: "Sofas, carpets, mattresses, floors, kitchens and water tanks, cleaned with the right machines and methods.",
    intro: "Specialist work needs specialist kit. We use extraction machines for upholstery and carpets, rotary scrubbers for hard floors and food-safe methods for kitchens and water tanks.",
    why: ["Hot-water extraction for sofas, carpets and mattresses", "Scrubbing and polishing matched to tiles, terrazzo or wood", "Kitchen degreasing to a written procedure", "Pest control only through licensed providers"],
    faqs: [
      ["How long do sofas take to dry?", "Usually a few hours, depending on fabric and ventilation. We advise on drying when we finish."],
      ["Do you do fumigation?", "Fumigation and pest control are regulated. We arrange them through licensed pest-control providers and stay accountable for the job."],
    ],
  },
  "hospitality-property-care": {
    title: "Airbnb, short-let and property care",
    lead: "Turnovers, serviced apartments, tenant changeovers and hotel housekeeping support, ready for the next guest.",
    intro: "Hosts and property managers get a consistent turnover checklist, linen handling on request and photo evidence after every clean, so you can approve from anywhere.",
    why: ["Turnover checklist with before and after photos", "Linen and laundry handling on request", "Damage and missing-item reporting to the host", "Flexible same-day slots between check-out and check-in"],
    faqs: [
      ["Can you clean between same-day check-out and check-in?", "Yes, subject to availability. Tell us the window and the turnover checklist, and we will plan around it."],
      ["Do you restock guest supplies?", "We can restock from supplies you leave on site and report anything running low."],
    ],
  },
};

export const serviceCopy: Record<string, ServiceCopy> = {
  "regular-cleaning": { lead: "A dependable weekly, fortnightly or monthly clean that keeps your home in good order.", includes: ["Dusting reachable surfaces, skirting and switches", "Kitchen surfaces, hob exterior and sink cleaned", "Bathrooms and toilets cleaned and disinfected", "Floors vacuumed and mopped", "Beds made and rubbish taken out"], idealFor: "Busy households who want the house kept, not rescued.", faqs: [["Can I change what is cleaned each visit?", "Yes. Leave a note in your account or with the team; the core checklist stays the same."], ["What if I need to skip a week?", "Pause or reschedule your plan from your account."]] },
  "deep-cleaning": { lead: "A thorough top-to-bottom clean that reaches the places regular cleaning does not.", includes: ["Inside cupboards and wardrobes (emptied by you)", "Grout, limescale and soap scum treated", "Doors, frames, skirting and light fittings wiped", "Behind and under movable furniture", "Kitchen cabinet fronts and tiled splashbacks degreased"], idealFor: "Before guests, after an illness, at the change of season or to start a regular plan.", faqs: [["How long does a deep clean take?", "It depends on size and condition. We plan the team size so a typical apartment is completed in one visit."], ["Is the inside of the oven included?", "Inside oven and fridge are add-ons you can select when booking."]] },
  "move-out-cleaning": { lead: "An empty-property clean for moving out or moving in, aimed at a smooth handover.", includes: ["Every room emptied of dust and cobwebs", "Inside all cupboards, drawers and wardrobes", "Kitchen appliances inside and out where accessible", "Bathrooms descaled and disinfected", "Windows cleaned inside, floors finished"], idealFor: "Tenants handing back keys, landlords preparing a unit, buyers moving in.", faqs: [["Should the property be empty?", "Yes, for the best result. Furniture left behind may limit what we can reach."], ["Will this guarantee my deposit back?", "We clean to a thorough checklist, but deposit decisions belong to your landlord."]] },
  "laundry-and-ironing": { lead: "Washing, drying, ironing and folding done in your home by a trained team member.", includes: ["Sorting by colour and fabric", "Machine or hand washing as labelled", "Drying on lines or racks", "Ironing and folding", "Putting away on request"], idealFor: "Families who want the mama fua job done reliably, with clear care for fabrics.", faqs: [["Do you take laundry away?", "No. Laundry is done in your home using your machine or by hand."], ["What about delicate fabrics?", "We follow care labels and set aside anything marked dry-clean only."]] },
  "office-cleaning": { lead: "Daily, weekly or out-of-hours office cleaning, scoped to your floor plan and headcount.", includes: ["Desks, meeting rooms and reception", "Kitchens and break-out areas", "Washrooms cleaned and restocked", "Bins emptied and liners replaced", "Floors vacuumed, mopped or scrubbed"], idealFor: "Offices of any size that want consistent standards and one invoice.", faqs: [["Do you sign service-level agreements?", "Yes. Frequency, hours, response times and reporting are written into the contract."], ["Can we get eTIMS invoices?", "Yes. Add your KRA PIN to your quote request."]] },
  "retail-cleaning": { lead: "Shops and showrooms cleaned before opening or after closing, so customers see you at your best.", includes: ["Shop floor and fitting rooms", "Glass doors and display cabinets", "Counters and payment points sanitised", "Stockroom sweep and bin removal"], idealFor: "Boutiques, showrooms and multi-branch retailers.", faqs: [["Can you clean before opening?", "Yes. Early-morning schedules are common for retail."]] },
  "school-cleaning": { lead: "Classrooms, halls, washrooms and offices cleaned around the school timetable.", includes: ["Classrooms and desks wiped down", "Washrooms cleaned to a high-touch protocol", "Halls, corridors and staff rooms", "Term-break deep cleans"], idealFor: "Nursery, primary and secondary schools and colleges.", faqs: [["Are your staff vetted for schools?", "All AUVIRA CARE staff are ID-verified. Additional checks required by a school can be agreed in the contract."]] },
  "clinic-cleaning": { lead: "Clinics and consulting rooms cleaned to a written protocol with colour-coded equipment.", includes: ["Waiting areas and receptions", "Consulting rooms and high-touch surfaces", "Washrooms disinfected", "Colour-coded cloths to prevent cross-contamination"], idealFor: "Outpatient clinics, dental surgeries and pharmacies.", faqs: [["Do you handle clinical waste?", "No. Clinical waste must be collected by licensed medical-waste providers."]] },
  "post-construction-cleaning": { lead: "A staged builders' clean that turns a finished site into a space ready for handover.", includes: ["Rough clean: debris, packaging and heavy dust removed", "Detailed clean: frames, sills, sockets, fittings", "Paint, plaster and cement splashes treated", "Glazing cleaned inside and out where reachable", "Final sparkle before inspection"], idealFor: "Developers, contractors, and homeowners after a build or renovation.", faqs: [["Do you supply your own equipment?", "Yes, including HEPA vacuums for fine dust and access equipment where scoped."]] },
  "handover-cleaning": { lead: "A final inspection-ready clean before keys are handed to the owner or tenant.", includes: ["Final dusting of every surface", "Glazing and mirrors polished", "Sanitaryware and kitchen fittings polished", "Floors finished to suit the material", "Snag notes passed to you"], idealFor: "Developers and agents preparing units for handover.", faqs: [["Can you clean unit by unit?", "Yes. We can clean units as they are released and report each with photos."]] },
  "renovation-cleaning": { lead: "Clean-up after a kitchen, bathroom or full-home renovation, so you can move back in.", includes: ["Dust removed from walls, ceilings and fittings", "Cupboards cleaned inside and out", "Floors cleaned to suit the finish", "Packaging and offcuts cleared"], idealFor: "Homeowners after a remodel.", faqs: [["Should the builders finish first?", "Yes. Book once dusty work is complete, otherwise dust will settle again."]] },
  "rubble-removal": { lead: "Rubble and construction debris loaded and removed to licensed disposal sites.", includes: ["Loading by hand or with site equipment", "Transport by licensed waste handlers", "Disposal at NEMA-licensed facilities", "Disposal receipt on your job record"], idealFor: "Building sites, renovations and plots.", faqs: [["How is it priced?", "By volume, access and distance. Photos help us quote quickly."]] },
  "bulk-waste-removal": { lead: "Old furniture, packaging and clutter removed responsibly.", includes: ["Collection from inside the property", "Sorting for reuse or recycling where possible", "Licensed disposal of the rest", "Area swept after removal"], idealFor: "Moving house, office clear-outs and estate clearances.", faqs: [["Do you take electronics?", "E-waste needs specialist recyclers. Tell us what you have and we will advise."]] },
  "site-clearance": { lead: "Overgrown plots and sites cleared of vegetation and non-hazardous waste.", includes: ["Bush and vegetation cutting", "Removal of non-hazardous waste", "Licensed disposal with receipts", "Final site tidy"], idealFor: "Plot owners, developers and property managers.", faqs: [["Do you remove trees?", "Large tree felling may need permits and specialists. We will advise after a site visit."]] },
  "lawn-mowing": { lead: "Lawns cut evenly with neat edges, on a one-off or regular basis.", includes: ["Mowing to your preferred height", "Edges trimmed", "Clippings bagged or composted", "Paths swept"], idealFor: "Homes and compounds of every size.", faqs: [["Do I need my own mower?", "No. Teams bring their own equipment."]] },
  "hedge-trimming": { lead: "Hedges and shrubs shaped and trimmed to keep them healthy and tidy.", includes: ["Hedges cut to shape and height", "Shrubs pruned", "Trimmings collected and removed", "Area swept"], idealFor: "Homes, estates and commercial compounds.", faqs: [["How tall a hedge can you trim?", "Most domestic hedges. Very tall hedges may need access equipment, which we will quote for."]] },
  "compound-cleaning": { lead: "Driveways, parking areas and compounds swept and washed.", includes: ["Sweeping and litter picking", "Pressure washing where suitable", "Drains cleared of debris", "Bins area cleaned"], idealFor: "Homes, apartment blocks and offices.", faqs: [["Do you pressure wash?", "Yes, on suitable surfaces. We test first to avoid damage."]] },
  "garden-maintenance": { lead: "Regular garden care: weeding, planting and general upkeep.", includes: ["Weeding beds and borders", "Pruning and deadheading", "Watering and light planting", "Green waste removed"], idealFor: "Homeowners who want a gardener on a schedule.", faqs: [["Can you plant new beds?", "Light planting is included; landscaping projects are quoted separately."]] },
  "window-cleaning": { lead: "Clear, streak-free windows and glass inside and out at ground and first-floor level.", includes: ["Glass cleaned inside and out", "Frames and sills wiped", "Mirrors and glass doors", "Insect screens brushed where removable"], idealFor: "Homes and low-rise offices.", faqs: [["Do you clean high windows?", "High-level glazing is quoted separately and done only by certified teams."]] },
  "facade-cleaning": { lead: "Building façades and high-level glazing cleaned by certified work-at-height teams.", includes: ["Survey and method statement", "Rope access or powered platform as appropriate", "Glazing, cladding and signage cleaned", "Ground area protected and cleaned after"], idealFor: "Office blocks, apartments and commercial buildings.", faqs: [["Is this insured?", "Façade work is only awarded to partners holding valid work-at-height certification and the insurance required for the job."]] },
  "gutter-cleaning": { lead: "Gutters and downpipes cleared so rainwater drains as it should.", includes: ["Leaves and debris removed", "Downpipes checked for blockages", "Debris bagged and removed", "Photos of the finished gutters"], idealFor: "Homes before and during the rainy seasons.", faqs: [["How often should gutters be cleaned?", "Before each rainy season is a good rule, more often under trees."]] },
  "solar-panel-cleaning": { lead: "Solar panels cleaned with soft brushes and purified water to remove dust and droppings.", includes: ["Visual inspection before cleaning", "Non-abrasive cleaning of panels", "Frames and mounts wiped", "Report of any visible damage"], idealFor: "Homes and businesses with rooftop or ground-mounted panels.", faqs: [["Will cleaning damage the panels?", "We use soft brushes and purified water, never abrasive pads or harsh chemicals."]] },
  "sofa-carpet-cleaning": { lead: "Sofas, carpets, rugs and mattresses deep-cleaned with hot-water extraction.", includes: ["Fabric test before cleaning", "Pre-treatment of marks", "Hot-water extraction", "Grooming and drying advice"], idealFor: "Homes with children or pets, and anyone after a fresh start.", faqs: [["Can every stain be removed?", "Many can, some cannot. We test first and tell you honestly what to expect."]] },
  "kitchen-degreasing": { lead: "Commercial kitchens degreased to a written procedure, including canopies and extract hoods.", includes: ["Canopies and filters degreased", "Walls, floors and equipment cleaned", "Food-safe chemicals and procedures", "Before and after photos for your records"], idealFor: "Restaurants, hotels, canteens and cloud kitchens.", faqs: [["Do you clean ductwork?", "Deep ductwork cleaning is specialist work; we arrange it through qualified partners where needed."]] },
  "floor-care": { lead: "Hard floors scrubbed, stripped, sealed or polished to suit the material.", includes: ["Floor assessment and test patch", "Machine scrubbing", "Stripping and resealing where required", "Polishing or buffing"], idealFor: "Tiles, terrazzo, vinyl and wood in homes and businesses.", faqs: [["Can you restore terrazzo?", "Light restoration and polishing, yes. Heavy grinding is quoted after inspection."]] },
  "water-tank-cleaning": { lead: "Water tanks drained, scrubbed and sanitised so stored water stays clean.", includes: ["Tank drained and sludge removed", "Walls scrubbed", "Sanitised with approved products", "Rinsed and refilled"], idealFor: "Homes, apartment blocks and businesses with storage tanks.", faqs: [["How often should tanks be cleaned?", "At least once a year, more often if you notice sediment."]] },
  fumigation: { lead: "Pest control and fumigation arranged through licensed providers, with AUVIRA CARE managing the job.", includes: ["Referral to a licensed pest-control provider", "Treatment plan explained before work", "Safety and re-entry guidance", "Follow-up visit where included"], idealFor: "Homes and businesses dealing with bedbugs, cockroaches, termites or rodents.", faqs: [["Why can't you book this instantly?", "Pest control is regulated in Kenya. It is carried out only by licensed providers after an assessment, so we arrange it by quote."]] },
  "airbnb-turnover": { lead: "Guest-ready turnovers between check-out and check-in, with photo evidence for the host.", includes: ["Full clean to a turnover checklist", "Beds made with fresh linen", "Kitchen reset and restocked from your supplies", "Photos and damage report to the host"], idealFor: "Airbnb and short-let hosts.", faqs: [["Can you handle linen?", "Yes, using linen you keep on site, or we can arrange laundry."]] },
  "serviced-apartment-cleaning": { lead: "Daily or weekly housekeeping for serviced apartments, to hotel-style standards.", includes: ["Daily or weekly servicing", "Linen changes to schedule", "Amenity replenishment from your stock", "Room-by-room reporting"], idealFor: "Serviced apartment operators.", faqs: [["Do you provide a supervisor?", "For larger contracts, yes. It is agreed in the scope."]] },
  "tenant-changeover": { lead: "Units cleaned between tenancies so they are ready to show and let.", includes: ["Empty-unit deep clean", "Kitchen and bathrooms descaled", "Walls spot-cleaned", "Photo report for the landlord"], idealFor: "Landlords and letting agents.", faqs: [["Can you work with the agent directly?", "Yes. We can coordinate keys and access with your agent."]] },
  "hotel-housekeeping": { lead: "Housekeeping support for hotels during peaks, refurbishments or staff shortages.", includes: ["Room attendants to your standards", "Public area cleaning", "Night cleaning teams", "Supervisor on larger contracts"], idealFor: "Hotels, lodges and guest houses.", faqs: [["Will staff follow our SOPs?", "Yes. We brief teams on your standard operating procedures."]] },
};

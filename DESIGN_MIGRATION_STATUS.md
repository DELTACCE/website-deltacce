# DATARA "Expedition" redesign — status

DONE
- Palette migrated everywhere in src/datara + src/services (old violet/yellow -> Expedition paper/ink/magenta/lime/teal)
- datara.css and dataraFluid.css rewritten (tokens, Unbounded / Bricolage Grotesque / DM Mono, riso grain, tickets, boarding pass, tapes, notes, dark-context buttons)
- New: floating pill DataraNavbar, DataraFooter, DataraLayout (skip link), Primary/Secondary pill buttons, SectionHeading, StatusBadge
- New: ticket-style EventCard, departure-style Countdown tiles
- New: TopoBackground (live contour map canvas) replaces DataFlowBackground; DataraFluidLayout supports tone="ink"|"paper"
- Wordmark extracted from the HTML -> src/datara/assets/datara-wordmark.webp
- Production build compiles.

- DataraHome rebuilt to the reference design (datara-v2-expedition.html):
  hero mega-letters + rotating BUILD/RISE badge, cable-car that rides the line on
  scroll, boarding pass with live countdown + calendar link, marquee tapes,
  split-flap Departures board, admit-one tickets + Main Day flight plan,
  HACKnSKY route profile, notice board, pillars, crew manifest, partner stamp
- dataraHome.css added; every selector scoped under .datara-home (plus a
  data-reveal scope hook that stays visible without IntersectionObserver)
- RoadmapContainer re-themed as the split-flap departures board (keeps
  aria-label "Festival Roadmap", sr-only labels, loading/error/empty states)
- Admin re-themed beyond the palette: Unbounded headings, pill controls,
  ticket-radius cards/dialogs/tables, DM Mono table heads (dataraAdmin.css)
- Event builder renderer given the paper surface, halftone print and
  perforated section dividers (datara.css)
- DELTA main site palette migrated to Expedition (tailwind.config.js,
  index.css, IntroScreen, Brand page, TeamCard avatars, CustomCursor)
- Tests updated to the new design; `npm test` is green (537/537).

DESIGN DECISIONS
- Public pages keep the no-phone / no-tel: policy: crew cards link to
  /datara/contact instead of showing numbers
- HACKnSKY section sits above Featured Events (design styling, reordered)
- Hero CTA "Explore events" routes to /datara/events; "See the route"
  scrolls to the departures board

NOT DONE
- Admin dark theme still uses the same token set (no separate Expedition
  dark palette)

# Fifty-Four — v1 Spec

As of 2026-11-26 · Eric

## Overview

Fifty-Four is a map-centred, highly visual static site that helps curious adults understand modern Africa: its 54 nations, their recent history, the peoples who span borders, and the lives of real people.

It reads like a good magazine you can explore, not a textbook. Each view opens with a hook, gives a short answer, then offers depth on demand.

**Goals**

- Make the gap between colonial borders and the continent's peoples visible at a glance.
- Show how the map changed from 1950 to today, through independence, wars, coups and peace deals.
- Put real, named people at the centre, with everyday life alongside hardship.
- Source every claim one tap away.

**Non-goals for v1**

- Live news or real-time updates (the site is a yearly snapshot).
- Full coverage of all 54 countries.
- Lesson plans, quizzes or classroom features.

## Decisions locked

| Decision | What it means in practice |
| --- | --- |
| Audience: curious adults | Magazine tone, guided tours plus free roaming, inline tooltips for terms like Sahel or AU, every view has a shareable URL. |
| Yearly snapshot | One data year for everything (target: 2025). Every card says "as of 2025". Events after that wait for the next yearly refresh. |
| Contested places: state who claims what | Disputed borders drawn dashed. Each gets a short neutral note on the claimants and their positions. Applies to Western Sahara, Somaliland, Abyei and the Ilemi Triangle. |
| MVP scope | Peoples-vs-borders lens, independence slider, 10 country pages, 10 stories, 2 to 3 guided tours. |

## MVP features

Five features ship in v1. Everything hangs off one full-screen map of Africa.

1. **Map shell.** Pan and zoom map with country outlines, a lens toggle bar, a time slider docked at the bottom, and a side panel that opens on tap. Disputed borders are drawn dashed.
2. **Peoples-vs-borders lens.** The signature view. Ethnic homeland polygons sit over modern borders. Groups split by a border are highlighted. Tapping a group lists every country it lives in, with a short note on how the border came to cut through it.
3. **Independence slider.** Scrub 1950 to 2025. Countries fill in on their independence date, and dated events (coups, wars, peace deals, apartheid's end, new states) pop up as markers. Story beats include Ghana in 1957, the 17 countries of 1960, and South Sudan in 2011.
4. **Country pages (10).** A snapshot card (as of 2025), a 1950 to today timeline, five events that shaped the country, neighbours and shared peoples, and a "how it connects" mini-graph of blocs, rivers and languages.
5. **Stories (10).** One named person per MVP country, pinned on the map and linked to the lens or event their story illustrates.

**Guided tours (2 to 3).** About 5 minutes each, scripted map moves with short captions:

- How the borders were drawn
- The 1960 independence wave
- One people, four countries: the Somali

## MVP countries and story slots

| Region | Country | Split people it showcases | Story slot (person to find) |
| --- | --- | --- | --- |
| West | Nigeria | Hausa, Yoruba, Fulani | Creative or tech worker in Lagos |
| West | Niger | Hausa, Fulani | Herder or farmer facing climate change |
| West | Ghana | Ewe | Teacher, trader or musician |
| West | Togo | Ewe | Cross-border trader |
| West | Senegal | Fulani, Wolof | Fisher, or returnee from Europe |
| East / Horn | Kenya | Maasai, Somali | Mobile-money entrepreneur or runner |
| East / Horn | Tanzania | Maasai | Guide, farmer or Swahili poet |
| East / Horn | Ethiopia | Somali, Oromo, Afar | Coffee grower or young professional in Addis |
| East / Horn | Somalia | Somali | Diaspora returnee or journalist |
| Southern | South Africa | Zulu, Tswana, Sotho | Someone born around 1994 (the "born free" generation) |

Central and North Africa are not covered. Swapping Togo for DR Congo and Niger for Egypt fixes that, at the cost of the Ewe and Hausa pairs.

Story mix targets: at least 5 of 10 about everyday life rather than crisis, a balance of genders, ages from early 20s to elders.

## Data sources and licensing

These candidates have NOT been checked yet. Confirming each license is the first task of M0.

| Need | Candidate source | What it gives | License to confirm |
| --- | --- | --- | --- |
| Country borders | Natural Earth | Admin-0 boundaries, disputed areas layer | Public domain |
| Ethnic homelands (historical) | Murdock ethnographic map, digitised by Nathan Nunn | ~800 group polygons | Academic use, check redistribution |
| Ethnic groups (mid-century) | GREG (ETH Zurich) | Group polygons worldwide | Check |
| Politically relevant groups over time | GeoEPR / Ethnic Power Relations | Groups and power access by year | Check |
| Snapshot indicators | World Bank WDI, UN World Population Prospects | Population, median age, urbanisation, GDP per person, internet use | Open, with attribution |
| Governance | V-Dem | Regime type and democracy indices | Check |
| Public opinion | Afrobarometer | Survey results by country | Check |
| Conflict events | ACLED | Dated, geolocated events | Registration; may restrict redistributing raw data |
| Dates, leaders, blocs, languages | Wikidata | Structured facts with references | CC0 |

Ethnic maps are simplifications. Every peoples layer carries a visible note on its source, date and limits.

## Data model and pipeline

A Python and DuckDB build turns raw sources into static JSON and TopoJSON files that the front end loads. Written content lives as Markdown with frontmatter and passes review before it is merged.

| Entity | Key fields | Links to |
| --- | --- | --- |
| country | iso3, name, independence_date, colonial_power, capital, snapshot indicators (as of 2025) | peoples, events, stories, blocs |
| people (ethnic group) | id, name, alt_names, languages, homeland polygon, source layer | countries (many-to-many) |
| event | id, date, type (independence, coup, war, peace, election, other), countries, summary, sources | countries, stories |
| story | slug, person name, place (lat/lon), year, theme, body, media, consent and license record | country, people, events |
| dispute | id, area polygon, claimants, neutral note, sources | countries |
| bloc / river / language | id, name, members | countries |
| source | id, title, url, accessed date | any claim |

Every event, snapshot figure and dispute note carries at least one source id. The build fails if a claim has none.

Pipeline: two lanes meet only at the static build.
- Data lane: raw sources → Python + DuckDB → JSON + TopoJSON → site. Rebuilt at each yearly refresh.
- Content lane: Claude Code draft → verifier agent → Eric review → `content/` Markdown → site. No content file reaches the site without Eric's approval.

## Page structure and URLs

| Route | What it shows |
| --- | --- |
| `/` | The map, default lens, a hook line and tour entry points |
| `/?lens=peoples&year=1960` | Map state is in the URL, so any view can be shared |
| `/country/ken` | Country page (ISO3 code) |
| `/people/somali` | People page: where they live, how borders split them, related stories |
| `/event/1960-year-of-africa` | Event page with map context |
| `/story/<slug>` | Long-form story with photos or audio, plus a "see on the map" link |
| `/tour/<slug>` | Guided tour player |
| `/disputes` | Every contested area and who claims what |
| `/about` | Sources, methods, snapshot year, corrections |

Every page gets a share preview card. On phones the side panel becomes a bottom sheet, and the time slider collapses to a year button.

## Story sourcing and ethics

Stories are about real, named people telling their own lives; never invented or composite. Every story has a written consent and license record before it ships.

Sources, in order of preference:
1. Commissioned first-person pieces from African writers and photographers, paid at a fair rate.
2. Licensed republication from African-led outlets and photo agencies.
3. Creative Commons interviews and oral-history archives, with attribution.

Rules:
- The subject or creator approves the final text and the map pin's precision. Pins can be city-level only.
- At least half the stories are about everyday life.
- No photos of children without a guardian's consent; no identifying details for anyone at risk.
- Credit writer, photographer and subject; link to the original where one exists.
- Takedown and correction requests honoured within days; process listed on `/about`.

## Content verification workflow

Same draft → verifier → Eric review pipeline as Explore NJ.

1. **Draft.** Claude Code writes the content file from the sources table. Every factual sentence carries a source id.
2. **Verify.** A separate agent that did not write the draft opens each cited source, checks dates, names, numbers and "who claims what" wording, and flags any unsupported sentence.
3. **Neutrality pass.** Contested topics get a second check for loaded words and missing claimants.
4. **Eric review.** Eric approves, edits or rejects. Only approved files merge.
5. **Yearly refresh.** Rebuild snapshot data, add the year's major events, re-run the verifier on changed pages.

Stories skip step 1: they arrive from their writers and go through fact-check, consent check and Eric review.

## Tech stack and build plan

- **Data:** Python, DuckDB, GeoPandas or Shapely for geometry, mapshaper for simplifying to TopoJSON.
- **Front end:** React + Vite, MapLibre GL for the map, D3 for the slider and mini-graphs.
- **Content:** Markdown with frontmatter in `content/`, validated against a schema at build time.
- **Hosting:** GitHub Pages, static only.

Milestones:
1. **M0, sources:** confirm licenses, download raw data, pick the ethnic layer.
2. **M1, map shell:** borders, disputed areas, side panel, URL state.
3. **M2, peoples lens:** homeland polygons, split-people highlighting, people pages.
4. **M3, independence slider:** independence dates for all 54 countries, event markers for the 10 MVP countries.
5. **M4, country pages:** 10 pages through the verification pipeline.
6. **M5, stories and tours:** 10 stories sourced and approved, 2 to 3 tours scripted.
7. **M6, launch:** share cards, about page, phone layout pass.

## Open questions

- [ ] Visual style (mockups use a dark atlas + light reading pages, saffron accent for peoples, teal for countries — provisional).
- [ ] Swap Togo and Niger for DR Congo and Egypt?
- [ ] Default ethnic layer: Murdock or GREG?
- [ ] Budget for commissioned stories and photos; partner outlet?
- [ ] Final name and domain (working name: Fifty-Four).
- [ ] Public repo on GitHub Pages like Explore NJ?

## After the MVP

- More lenses: nations now (choropleths), languages, connections (blocs, rivers, migration, rail).
- Remaining 44 country pages, in batches by region.
- "Then and Now" split screen, same pattern as the NJ changes site.
- Audio versions of stories; translations into French, Swahili and Arabic.

# 0001 — Data licenses, ethnic layer, projection

Date: 2026-11-27 · Status: accepted

## Decisions (Eric, 2026-11-27)

- **Site is non-commercial.** No ads, sponsorship tiers or paid features.
- **Repo and site are public.** Derived data files carry the licence their sources require (V-Dem → CC BY-SA 4.0; GeoEPR and EPR-TEK → CC BY-NC-SA 4.0).
- **Ethnic layer: GeoEPR 2021**, joined across borders with **EPR-TEK 2021** (both CC BY-NC-SA 4.0, permitted because the site is non-commercial). Murdock and GREG were rejected: neither states a licence, so neither can be published without the authors' permission.
- **Projection: Web Mercator** (MapLibre default) instead of the mockups' azimuthal equal-area.
- **ACLED excluded from v1.** Dated events come from Wikidata and cited sources.

## License check (2026-11-27, each source's own page)

| Source | License | Publish derived data? |
|---|---|---|
| Natural Earth | Public domain | Yes |
| Wikidata | CC0 | Yes |
| World Bank WDI | CC BY 4.0 (check third-party indicators) | Yes |
| UN WPP 2024 | CC BY 3.0 IGO per UN publications; dataset page not yet confirmed | Pending |
| V-Dem | CC BY-SA 4.0 | Yes, share-alike |
| Afrobarometer | Copyright; free use with citation | Cited figures only |
| GeoEPR / EPR-TEK | CC BY-NC-SA 4.0 | Yes, non-commercial + share-alike |
| GREG | None stated | No |
| Murdock (Nunn) | None stated | No |
| ACLED | Proprietary EULA | No |

The machine-readable version is `pipeline/sources.json`; the build only publishes sources with `redistribute: "yes"`.

## Natural Earth disputed areas in Africa (v5.1.1, `ne_10m_admin_0_disputed_areas`)

All four spec areas are present:

| Area | NE rows | NE note (NE's wording, not ours) |
|---|---|---|
| Western Sahara | 2 (Moroccan-administered part; "Indeterminate" part east of the berm) | "Admin. by Morocco; Claimed by Western Sahara" / "Self admin.; Claimed by Morocco" |
| Somaliland | 1 | "Self admin.; Claimed by Somalia" |
| Abyei | 1 | "Admin. by Sudan; Claimed by South Sudan" |
| Ilemi Triangle | 2 (one Kenyan-administered; one South Sudan row named "Ilemi Triange", no note) | "Admin. by Kenya; Claimed by South Sudan" |

Also in Africa or African-claimed: Bir Tawil, Halayib Triangle, Mayotte, Doumera Island, Mbane Island, Spanish plazas off Morocco, Tiran and Sanafir, Îles Éparses (Glorioso, Juan de Nova, Europa, Bassas da India, Tromelin), Chagos/Diego Garcia. **Not present: Kafia Kingi.**

NE's notes are terse and not neutral enough to ship (e.g. Ilemi omits Ethiopia's historical interest). We write our own sourced notes; NE supplies geometry only.

In both the 10m and 50m countries layers, NE treats **Somaliland as a sovereign country** (ADM0_A3 `SOL`, ISO_A3 `-99`). The build merges it back into Somalia's outline and draws the Somaliland–Somalia line dashed, so it is shown neither as a country nor erased.

## GeoEPR layer: first look (2021 release, downloaded 2026-11-27)

- 1,685 polygons, WGS84, one per group *per country per period*. Fields: `statename`, `group`, `gwgroupid`, `from`, `to`, `type`, `sqkm`.
- Only politically relevant groups, so groups are coarser than an ethnographic map. Latest period ends 2021, not 2025; the peoples note must say so.
- Cross-border links come from EPR-TEK (`tekid`). TEK 440 joins Somali groups in Kenya, Somalia, Djibouti (`Isaas (Somali)`) and Ethiopia (`Somali (Ogaden)`), which is the "one people, four countries" view.
- MVP peoples are present, with caveats for M2:
  - **Somalia:** only one `Somali` polygon, type `Statewide`, for 1991–2004; nothing after 2004.
  - **Maasai:** its own group in Tanzania, but in Kenya it is part of `Kalenjin-Masai-Turkana-Samburu`.
  - **Hausa / Fulani:** in Nigeria they are part of `Hausa-Fulani and Muslim Middle Belt`; Niger has `Hausa`; Senegal has `Pulaar (Peul, Toucouleur)`.
  - **Ewe:** Ghana `Ewe` and Togo `Ewe (and related groups)`, linked by TEK 405.
  - **Zulu, Tswana, South Sotho, Pedi:** present in South Africa from 1995.
- Display names and how to describe lumped groups are content decisions for M2, through the verifier and Eric's review.

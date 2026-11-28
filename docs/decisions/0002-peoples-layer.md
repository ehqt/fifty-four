# 0002: How the peoples lens uses GeoEPR and EPR-TEK

Status: accepted (2026-11-27)

## Decisions

- **Data year.** The lens shows each group's latest GeoEPR period and is labelled "as of 2021". GeoEPR 2021 ends there, so it does not claim the site's 2025 snapshot year.
- **Unit you tap.** A GeoEPR group in one country (`sel=group:<gwgroupid>`).
- **Split.** A group counts as split when an EPR-TEK link joins it to a group in another of the 54 countries. A people page is one EPR-TEK link (`/people/tek-<id>`, `sel=people:tek-<id>`).
- **Names.** Group names are shown as GeoEPR spells them, and EPR-TEK links have no names of their own. A link's title is its members' names, for example "Ewe / Ewe (and related groups)". Shorter names such as "Somali", and the spec's `/people/somali` URLs, would be content and go through draft → verifier → Eric review. There is a slot for them; none are set yet.
- **No area.** Groups coded Statewide, Dispersed, Aggregate or Migrant, and groups whose latest period ends before 2021, are listed but not drawn. Each one shows the reason. An older group is kept only if an EPR-TEK link names it, as with Somalia's Somali (1991–2004).
- **Geometry.** Group areas are simplified (0.02°) and clipped to the simplified Natural Earth outlines, so they sit exactly on the map's borders.
- **Border notes.** Each link has a `note` ("how the border cut through"), `[placeholder]` until sourced. `validate.py` fails the build if a note has text but no source id.
- **License.** `peoples.topojson` and `peoples.json` are CC BY-NC-SA 4.0, as GeoEPR and EPR-TEK require.

## Known limits

- Big umbrella links dominate the lens, such as EPR-TEK 301 (Arab groups from Morocco to Yemen) and 410 (Fulani across seven countries).
- Five countries list no groups: Cabo Verde, Eswatini, Madagascar (GeoEPR's latest Madagascar period ends in 2001), São Tomé and Príncipe, and Seychelles.
- Eight more list groups but draw none: Burkina Faso, Burundi, Gambia, Lesotho, Mauritius, Rwanda, Somalia and Tunisia. Their groups are coded without a regional area, end before 2021, or appear only in EPR-TEK.
- GeoEPR's areas are those of politically relevant groups, not complete homelands.

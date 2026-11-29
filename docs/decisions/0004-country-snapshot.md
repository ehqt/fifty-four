# 0004: Country snapshot figures

Status: proposed (2026-11-29), for Eric's review.

## Decision

| Field | Source | Year shown |
| --- | --- | --- |
| Capital | CIA World Factbook, final edition (Government > Capital), with "note - ..." tails dropped | n/a |
| Population | World Bank WDI `SP.POP.TOTL` (from UN WPP) | 2025 for all 54 |
| Urban population (% of total) | WDI `SP.URB.TOTL.IN.ZS` (from UN WUP) | 2025 for all 54 |
| GDP per person (current US$) | WDI `NY.GDP.PCAP.CD` | 2025 except Eritrea and South Sudan (no data since 2020: `[placeholder]`) |
| Internet use (% of population) | WDI `IT.NET.USER.ZS` (from ITU) | latest, mostly 2024; Sudan and South Sudan have none since 2020 |
| Median age | CIA World Factbook, 2025 estimate | 2025 |

- **Rule.** Use the snapshot year (2025); if a country has no 2025 value, use the latest year from 2020 on and show that year in brackets. Older than 2020 stays `[placeholder]`.
- **Licences.** Each WDI indicator's own metadata says CC BY 4.0 (checked 2026-11-29). The Factbook is public domain.
- **Why not UN WPP for median age.** SPEC.md names it, but none of its pages state a licence for the data files (checked 2026-11-29), so `un-wpp-2024` stays `redistribute: pending`. The Factbook's 2025 estimate is public domain.
- **Pinning.** The WDI API serves the current release; `pipeline/sources.lock.json` records the sha256 of the files we built from (WDI last updated 2026-11-11).
- **Contested places.** WDI and the Factbook report Somalia as one country, including Somaliland, and Morocco's figures follow their own conventions; the snapshot does not adjust for any dispute.

## How it connects (blocs, shared waters, languages)

- **Source.** The CIA World Factbook, final edition (January 2026), for all three, so the section has one "as of" date.
- **Why not Wikidata**, which SPEC.md names for blocs and languages. Checked 2026-11-29:
  - Its bloc memberships are incomplete. The East African Community has one member and IGAD none.
  - Its official languages mix in national languages. It lists Badyara and Balanta as official in Senegal.
  - Its query service was rate-limited to one request a minute during an outage.
- **Blocs.** The African Union and the eight regional economic communities the AU recognises: AMU, CEN-SAD, COMESA, EAC, ECCAS, ECOWAS, IGAD and SADC. Each is shown as the Factbook's "International organization participation" lists it, keeping qualifiers. For example, Burkina Faso, Mali, Niger and Sudan show "AU (suspended)", and the three Sahel states no longer list ECOWAS.
  - The Factbook's lists are not complete. Some countries' CEN-SAD and ECCAS memberships are missing, so the page doesn't count members.
- **Shared waters.** These are the Factbook's "Major rivers" and "Major lakes" entries that say "shared with".
  - A water shows on a country if that country's entry lists it, or if another country's entry names it.
  - Names are reduced to their English form, so "An Nīl (Nile)" becomes "Nile".
  - Countries that list no shared water, such as Somalia, say so.
- **Languages.** The Factbook's "Languages" text, verbatim.

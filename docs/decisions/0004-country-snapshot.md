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

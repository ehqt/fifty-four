# 0003: Independence dates come from the CIA World Factbook

Status: accepted (2026-11-27); per-country choices below await Eric's review.

## Decision

- **Source.** The final edition of the CIA World Factbook, which the CIA stopped publishing on 2026-02-04. It is public domain. We use the factbook.json mirror (CC0), pinned to commit `783ed27` (2026-01-22). Registry id: `cia-factbook-2026`.
- **Why not Wikidata.** Wikidata's "inception" (P571) is not an independence date. It gives Nigeria 1963 (republic), Sierra Leone 1971, Comoros 2001, Cape Verde 1990 and Liberia 1822, several dates for Ethiopia and Libya, and only a year for 14 countries. None of the 54 has an independence event (P793) with a date.
- **Rule.** A country's slider date is the first full date in its Factbook "Independence" text. The panel quotes the whole text. A different date can be set in `pipeline/config/independence_overrides.json`, with a reason. The build fails if the override's date isn't in the Factbook text.
- **Slider.** A country counts as independent at year Y if its date falls in or before Y. The slider runs from 1950 to 2025 on the Nations lens only. The peoples lens is GeoEPR as of 2021.

## For review: where the first-date rule makes a choice

| Country | Slider date (first in text) | Other dates in the Factbook text |
| --- | --- | --- |
| Tanzania | 26 April 1964 (union with Zanzibar) | 9 Dec 1961 Tanganyika independent; 10 Dec 1963 Zanzibar; 29 Oct 1964 renamed |
| South Africa | 31 May 1910 (Union formed) | 22 Aug 1934 Status of the Union Act; 31 May 1961 republic; 27 Apr 1994 majority rule |
| Egypt | 28 February 1922 | 18 Jun 1953 republic; 18 Jun 1956 British troops withdrawn |
| Senegal | 4 April 1960 | 20 Aug 1960 full independence after the Mali Federation ended |
| Guinea-Bissau | 24 September 1973 (declared) | 10 Sep 1974 from Portugal |
| Somalia | 1 July 1960 | 26 Jun 1960 British Somaliland independent |
| Ethiopia | none ("oldest independent country in Africa") | shown as independent throughout |

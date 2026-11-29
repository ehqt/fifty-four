---
slug: independence-1960
title: The 1960 independence wave
status: approved
verifier: "Checked every caption against web/public/data/independence.json (cia-factbook-2026) and raw/cia-factbook-2026/africa/gh.json. The counts were recomputed under the rule that a country is independent in year Y if its date falls in or before Y, and Ethiopia always is. End of 1955: 5 (EGY 1922, ETH, LBR 1847, LBY 1951, ZAF 1910), which matches the caption, including ZAF's date being the 1910 Union. In 1960: 17 dates, from CMR 1960-01-01 to MRT 1960-11-28, which matches. End of 1965: 37, which matches. Later dates: MOZ 1975-06-25, AGO 1975-11-11, ZWE 1980-04-18, NAM 1990-03-21 '(from South African mandate)', ERI 1993-05-24 and SSD 2011-07-09 (the last), all matching. Ghana: '6 March 1957 (from the UK)'; gh.json Background: 'Ghana in 1957 became the first Sub-Saharan country in colonial Africa to gain its independence', correctly attributed to the Factbook. Guinea '2 October 1958 (from France)'; Senegal '4 April 1960 (from France); 20 August 1960 (full independence after federation with Mali is dissolved)'; Somalia's 26 June and 1 July merger text; Nigeria '1 October 1960 (from the UK)'. The intro's 'final edition' matches pipeline/sources.json ('The World Factbook, final edition (CIA, January 2026)'). Each step's sel matches its caption, and the nations lens with each step's year fits. Neutrality: the Somalia step follows the Factbook and takes no Somaliland position. Minor, for Eric: 'the last colonies in the south' is the tour's own framing. The Factbook dates are not labelled as colonial (Namibia's is 'from South African mandate')."
steps:
  - lens: nations
    year: 1955
    center: [17, 2]
    zoom: 2.4
    caption:
      - "By the end of 1955, the Factbook's dates make five of today's 54 countries independent: Ethiopia, Liberia, Egypt, Libya and South Africa, whose date is the forming of the Union in 1910. [cia-factbook-2026]"
  - lens: nations
    year: 1957
    center: [-1.0, 7.7]
    zoom: 4.6
    sel: event:gha-1957-independence
    caption:
      - "On 6 March 1957, Ghana became independent from the United Kingdom, the first Sub-Saharan country in colonial Africa to do so, in the Factbook's words. [cia-factbook-2026]"
  - lens: nations
    year: 1958
    center: [-10.0, 10.6]
    zoom: 4.6
    sel: country:GIN
    caption:
      - "Guinea followed on 2 October 1958, independent from France. [cia-factbook-2026]"
  - lens: nations
    year: 1960
    center: [12, 6]
    zoom: 2.7
    caption:
      - "In 1960 alone, 17 countries became independent, from Cameroon on 1 January to Mauritania on 28 November. [cia-factbook-2026]"
  - lens: nations
    year: 1960
    center: [-14.8, 15.1]
    zoom: 4.8
    sel: event:sen-1960-independence
    caption:
      - "Senegal's independence came in two steps: from France on 4 April 1960, and in full on 20 August, after the federation with Mali was dissolved. [cia-factbook-2026]"
  - lens: nations
    year: 1960
    center: [45.2, 5.5]
    zoom: 4.2
    sel: event:som-1960-independence
    caption:
      - "British Somaliland became independent on 26 June 1960 and Italian Somaliland on 1 July, and the two merged that day to form the Somali Republic. [cia-factbook-2026]"
  - lens: nations
    year: 1960
    center: [7.5, 9.4]
    zoom: 4.6
    sel: event:nga-1960-independence
    caption:
      - "On 1 October 1960, Nigeria became independent from the United Kingdom. [cia-factbook-2026]"
  - lens: nations
    year: 1965
    center: [20, -5]
    zoom: 2.5
    caption:
      - "By the end of 1965, 37 countries were independent on these dates; the last colonies in the south followed later, among them Mozambique and Angola in 1975, Zimbabwe in 1980 and Namibia, from South African mandate, in 1990. [cia-factbook-2026]"
  - lens: nations
    year: 1993
    center: [38.3, 15.8]
    zoom: 4.8
    sel: event:eth-1993-eritrea-independence
    caption:
      - "Eritrea became independent from Ethiopia on 24 May 1993. [cia-factbook-2026]"
  - lens: nations
    year: 2011
    center: [30.4, 7.2]
    zoom: 4.6
    sel: country:SSD
    caption:
      - "South Sudan, the last of the 54 to become independent on these dates, separated from Sudan on 9 July 2011. [cia-factbook-2026]"
---
Watch the map fill in on the independence dates of the CIA World Factbook's final edition. [cia-factbook-2026]

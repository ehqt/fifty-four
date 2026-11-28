# Content

Written content lives here. Nothing in this folder reaches the site until Eric has approved it (SPEC.md, "Content verification workflow").

## Events: `content/events/<id>.md`

```markdown
---
id: gha-1966-coup            # <iso3>-<year>-<slug>, same as the file name
date: 1966-02-24             # YYYY-MM-DD, or YYYY-MM / YYYY when the source gives no day
type: coup                   # independence | coup | war | peace | election | other
countries: [GHA]             # ISO3, one or more of the 54
title: Short neutral headline
status: draft                # draft -> verified -> approved (or rejected)
verifier: ""                 # verifier agent's note when it changes status
---
One factual sentence per line, each ending with its citation ids. [cite-id]
A second sentence can cite two sources. [cite-a, cite-b]
```

Rules, enforced by `pipeline/build_events.py` and `pipeline/validate.py`:

- **Citations.** Every sentence ends with `[ids]`. Each id is a citation in `content/citations.json` or a dataset in `pipeline/sources.json`.
- **Title.** The title must be supported by the sentences' citations.
- **Publishing.** Only `status: approved` events are published to `web/public/data/events.json`. `npm run events:preview` also shows drafts, for local review only. The build check rejects any unapproved event in the published file, so a preview build can't be deployed.
- **Who sets the status.** Only Eric sets `approved`. The verifier agent may set `verified` or leave the file as `draft` with a note.

## Citations: `content/citations.json`

One entry per page that was actually opened:

```json
{ "id": "bbc-ghana-profile", "title": "Ghana country profile", "publisher": "BBC News",
  "url": "https://...", "accessed": "2026-11-27" }
```

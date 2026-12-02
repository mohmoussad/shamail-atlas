# Project Status — Shamail Atlas

Last updated: 2026-12-02

## Phase 3 graph interaction update

The graph schema is version 2 and generator version 3. The local hadith editor can explicitly classify the Prophet as the subject of a description or action report. Descriptive gold links are separate from recorded transmission paths and analytics. The graph uses wider ELK spacing, wrapped Arabic labels, and a zoom cap. Node and edge details open in a contextual RTL popover; the former below-canvas details box was removed. Generated graph files were regenerated from the unchanged canonical source records. Existing records with unspecified relation remain `unknown` until an owner classifies them in the local editor and regenerates data. Lint, typecheck, 70 unit/API tests, data validation, and the public artifact build pass. An isolated Chromium Edge fixture verified narrator, transmission, and descriptive popovers, Escape and outside close, original-path highlighting, desktop and mobile rendering, and mobile touch selection without browser page errors. Screenshots are in `artifacts/phase3/`. Large synthetic graph performance and every viewport-boundary case remain unmeasured.

## Phase 3 progress

The checkout currently has empty canonical source arrays. The older Phase 2 statement below
about a draft hadith is no longer accurate for this checkout. No source records were changed
by the Phase 3 work.

Implemented: pure directed graph aggregation with exact original path references, distinct
hadith/path/occurrence counts, narrator and chapter summaries, deterministic public and
admin generated files, source-hash stale detection, public validation and artifact allowlist,
Cytoscape graph route, basic graph modes, path selection, PNG/JSON export, narrator analytics
table with CSV export, and navigation from existing pages. The committed public dataset is
empty; populated rendering was checked using an isolated fixture.

Verification: 58 backend and 11 frontend tests pass; lint, typecheck, validation, and public
build pass. Isolated Chromium Edge testing with two overlapping paths and a non-root base
path passed graph rendering, path selection, chapter mode, analytics navigation, zoom,
PNG/JSON downloads, mobile loading, and same-origin requests; first render was 570 ms on
that machine. A synthetic 500-hadith/1,500-path fixture generated 221 nodes and 580 edges
in 62 ms, with a 919,878-byte graph JSON artifact. Large-graph browser layout time was
not measured. The fixture was never written to canonical source data; the canonical public
build was restored afterward.

A clean `npm ci` check on Windows was blocked by `EPERM` while replacing Rollup's native
binary. `npm install --offline --ignore-scripts` restored `node_modules`; lint, typecheck,
tests, validation, and the public build were rerun afterward. A clean Linux install was
not available in this environment.

Remaining Phase 3 work: richer narrator/chapter
analytics and profile panels, frequent complete-path routes, robust graph schemas and
data-quality checks, large-graph browser layout measurement, and full UI tests.
The graph page currently rebuilds the Cytoscape instance after search changes and does not
yet meet the desired incremental update performance. Phase 2 live GitHub Pages deployment
remains unverified. Continue next by adding narrator relationship and chapter summary panels
from the generated analytics, then test large-graph layout and interaction performance.

## Phase 2 implementation

The working tree contains the local administration app and a static public read-only build. This Phase 2 baseline was not deployed. The currently checked-out source arrays are empty. Generated statistics and metadata are in `data/generated/` and validate against the current source.

Local mode uses React, Vite, Material UI, and the local Express API for CRUD, isnad paths, import/export, backup, and restore. Public mode uses a separate hash router and a static JSON provider. It has no administrative routes or write provider. GitHub Pages is the intended sole public host; Express remains local only.

## Data publication

- Source: `data/source/narrators.json`, `chapters.json`, and `hadiths.json`.
- Generated: `data/generated/statistics.json`, `metadata.json`, the three public graph analytics files, and local-only `admin-graph.json`.
- `npm run generate:data` runs locally and writes generated files after source schema and referential integrity checks.
- `npm run validate:data` reads without changing data; it checks source hash, schemas, versions, counts, and statistics.
- `npm run build:public` validates committed data, prepares eight allowlisted public JSON files, builds public mode, and verifies the deployment artifact. It does not regenerate derived data.
- Draft hadiths are excluded from public JSON and public statistics. The current dataset is empty.
- Narrator, chapter, hadith, and isnad notes are currently in the public field allowlist. The owner should review their content before publication.
- Backups remain in ignored `backups/`; they are not part of the public build.

See `README.md` for the exact publishing commands, Git restore procedure, Pages setup, and troubleshooting.

## Verification boundary

The implementation includes tests for publishing, mode selection, static provider behavior, local CRUD, persistence, and backup/restore. A local Chromium smoke test verified the production public build at `/shamail-atlas/`, including same-origin JSON loading, read-only routes, detail pages, search, filtering, and refresh with an isolated published-record fixture. A successful local build and browser test do not establish that a GitHub Pages deployment has succeeded; a live deployment remains unverified.

## Out of scope

Graph visualization and graph generation, advanced narrator analytics, authentication, online editing, databases, and external hosting remain outside Phase 2.

# Project Status — Shamail Atlas

Last updated: 2026-12-01

## Phase 2 implementation

The working tree contains the local administration app and a static public read-only build. This baseline is not committed or deployed yet. The original narrator, chapter, and draft hadith records have been preserved in `data/source/`. Generated statistics and metadata are in `data/generated/` and validate against the current source.

Local mode uses React, Vite, Material UI, and the local Express API for CRUD, isnad paths, import/export, backup, and restore. Public mode uses a separate hash router and a static JSON provider. It has no administrative routes or write provider. GitHub Pages is the intended sole public host; Express remains local only.

## Data publication

- Source: `data/source/narrators.json`, `chapters.json`, and `hadiths.json`.
- Generated: `data/generated/statistics.json` and `metadata.json`.
- `npm run generate:data` runs locally and writes generated files after source schema and referential integrity checks.
- `npm run validate:data` reads without changing data; it checks source hash, schemas, versions, counts, and statistics.
- `npm run build:public` validates committed data, prepares five allowlisted public JSON files, builds public mode, and verifies the deployment artifact. It does not regenerate derived data.
- Draft hadiths are excluded from public JSON and public statistics. The current dataset has one draft hadith and therefore zero public hadiths.
- Narrator, chapter, hadith, and isnad notes are currently in the public field allowlist. The owner should review their content before publication.
- Backups remain in ignored `backups/`; they are not part of the public build.

See `README.md` for the exact publishing commands, Git restore procedure, Pages setup, and troubleshooting.

## Verification boundary

The implementation includes tests for publishing, mode selection, static provider behavior, local CRUD, persistence, and backup/restore. A local Chromium smoke test verified the production public build at `/shamail-atlas/`, including same-origin JSON loading, read-only routes, detail pages, search, filtering, and refresh with an isolated published-record fixture. A successful local build and browser test do not establish that a GitHub Pages deployment has succeeded; a live deployment remains unverified.

## Out of scope

Graph visualization and graph generation, advanced narrator analytics, authentication, online editing, databases, and external hosting remain outside Phase 2.

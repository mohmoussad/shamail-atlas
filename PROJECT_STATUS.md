# Project Status — Shamail Atlas

Last updated: 2026-12-01

## Current state

Complete for the requested data-collection and management phase. The application builds,
passes lint, typechecks, and passes its automated test suite. The UI is Arabic and RTL;
source code, API contracts, tests, and documentation are in English.

## Delivered scope

### Workspace and tooling

- npm workspaces for `shared`, `backend`, and `frontend`.
- Shared TypeScript types, Zod schemas, constants, Arabic comparison helpers, and dataset
  integrity validation.
- Root commands for development, production build, tests, typechecking, and linting.
- Vite proxy from the frontend to the Express API.
- ESLint flat configuration with TypeScript and React Hooks rules.
- Git ignore rules that keep `data/*.json` tracked while excluding temporary writes and
  generated backups.

### Backend

- Express REST API with consistent Arabic error messages and structured error codes.
- JSON persistence through a serialized per-store mutex.
- Atomic temporary-file writes with rename and a Windows replacement fallback.
- Read-time file validation and a health endpoint that reports degraded files without
  modifying them.
- Corrupted files are preserved and produce explicit `DATA_CORRUPTED` responses.
- Stable ID generation for narrators, chapters, hadiths, and Isnad paths.
- Narrator, chapter, and hadith services with validation, partial update semantics,
  referential integrity, and deletion protection.
- Ordered Isnad paths with independent narration lines, notes, and termination.
- Arabic-normalized search and duplicate warning groups.
- Statistics for the dashboard and for individual narrators, including distinct hadiths,
  path count, occurrence count, teachers, students, chapters, and hadith rows.
- Full and per-collection export.
- Import validation and preview, explicit confirmation, automatic backup, and rollback
  on write failure.
- Timestamped backups, backup listing, and restore with a safety backup.
- Production mode serves the built frontend and SPA fallback.

### Frontend

- Arabic RTL Material UI theme with a bundled Arabic variable font.
- Dashboard with totals, status distribution, integrity status, and recent entities.
- Narrator list, search, generation filter, duplicate warnings, create/edit form, and
  details page with relation statistics.
- Chapter management with search, create/edit dialog, usage protection, and hadith links.
- Hadith list with search, chapter/status/narrator filters, pagination, and status chips.
- Hadith form with source fields, status, notes, unsaved-change blocking, and three save
  actions.
- Interactive Isnad builder with:
  - narrator search and inline creation;
  - insertion above/below and at the end;
  - arrow and drag-and-drop reordering;
  - duplicate/repeated-narrator warnings;
  - multiple paths, path duplication, and copying from another hadith;
  - per-path notes and termination;
  - reversible display without changing stored order.
- Hadith details page with paths, source information, reverse display, previous/next
  navigation, edit, and guarded delete.
- Data page for export, backup creation, backup restore, and validated import preview
  with explicit confirmation.
- Not-found and route error pages.

## Verification results

Executed from the repository root:

| Command | Result |
| --- | --- |
| `npm run lint` | Passed with no warnings or errors |
| `npm run typecheck` | Passed for shared, backend, and frontend |
| `npm run build` | Passed for shared, backend, and frontend |
| `npm run test` | 6 test files, 42 tests passed |

The production frontend build reports a large single JavaScript chunk warning (MUI and
React Router in one bundle). This is a performance note, not a build failure, and does
not affect the requested functionality.

A production-mode browser smoke test was also run against a temporary data directory:
creating a chapter, narrators, and a hadith with an ordered path; dashboard totals;
hadith details and path reversal; the edit form; and desktop/mobile layouts with the
right-anchored navigation all worked without console errors.

## Test coverage summary

- Startup creation of missing data files and backup directory.
- Persistence across application restart.
- Concurrent mutation serialization without lost writes.
- Atomic replacement and temporary-file cleanup.
- Corrupted JSON preservation and clear failure responses.
- Failed dataset replacement rollback.
- Narrator CRUD, validation, duplicate-name allowance, search normalization, duplicate
  warnings, and deletion protection.
- Chapter CRUD, unique numbers, validation, and deletion protection.
- Hadith CRUD, partial updates, unique numbers, unique Isnad IDs, ordered paths, and
  reference validation.
- Verification requiring at least one non-empty Isnad.
- Full and per-collection export.
- Import preview, confirmation requirement, backup creation, validation failure without
  partial writes, and malformed payload handling.
- Backup listing, restore, automatic safety backup, path traversal rejection, and missing
  backup errors.
- Dashboard and narrator statistics, including the distinction between distinct
  hadiths, Isnad paths, and occurrences.

## Data and operational notes

- Production data lives in `data/narrators.json`, `data/chapters.json`, and
  `data/hadiths.json`.
- Backups live in `backups/` and are ignored by Git except for `.gitkeep`.
- The server binds to `127.0.0.1:4000` by default. Vite uses `127.0.0.1:5173` in
  development.
- `SHAMAIL_DATA_DIR`, `SHAMAIL_BACKUPS_DIR`, `PORT`, and `HOST` provide environment
  overrides.
- Data files are UTF-8, two-space indented JSON with a trailing newline.
- Automated tests use temporary directories and do not touch production data.

## Explicitly out of scope for this phase

- Graph or network visualization of narrator relations.
- Automatic authenticity grading or automatic narrator identification.
- External hadith APIs, remote databases, authentication, and multi-user access control.
- Docker packaging and deployment infrastructure.

These are exclusions from the requested phase, not unfinished placeholders in the current
implementation.

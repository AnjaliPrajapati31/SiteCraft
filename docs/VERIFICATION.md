# Verification record

## Interview submission

The final MySQL suite passed 71 tests with 318 assertions. TypeScript checking, the production frontend build and Compose configuration validation also passed. A browser rendering check verified full-width hero background colour, a separate section text colour and a heading override. The logo check exercised all four illustrated categories and the initials fallback.

## Earlier baseline checks

| Check | Result |
| --- | --- |
| PHP feature/unit suite | **62 tests passed; 237 assertions** |
| TypeScript | `tsc --noEmit` passed |
| Production frontend | `npm run build` passed |
| Composer metadata and lockfile | `composer validate --no-check-publish` passed |
| MySQL migrations | All application migrations executed against isolated MySQL 8.0 |
| Actual PDF parsing | Text extracted with `smalot/pdfparser`, saved, and converted to pending evidence-backed facts |
| Windows launcher | Start, stop and restart exercised; application health, login and public website returned HTTP 200 |
| Browser | Login, dashboard, desktop editor, live heading preview, draft save, publication review, version 2 creation and mobile dashboard inspected |
| Viewports | Desktop 1440 × 1000; mobile 390 × 844; viewport override reset afterward |

The project-specific tests cover ownership boundaries, required review, conflicting phone numbers, fabricated extraction, invalid model output, single-section regeneration, stale generation, atomic rollback, stale publication, immutable snapshots, unpublishing, candidate source selection, restricted social pages, missing API keys, uploads and public-image access.

## What was not externally verified

- **Live Gemini/Tavily requests:** no user API credentials were supplied. Real adapters are implemented; provider response paths are tested using HTTP mocks. A configured key still needs working model access and quota.
- **External hosting:** no Laravel host/domain/database credentials were supplied. Public publication was verified locally; no internet deployment was performed.
- **GitHub:** the repository and CI workflow are prepared locally; no remote account action or hosted CI run was performed.
- **Production mail:** the local Laravel log mailer is configured. Password reset and verification behaviour is tested; real delivery needs SMTP configuration.
- **OCR/social scraping:** scanned PDFs and restricted platforms intentionally use manual-input fallbacks.

## Local runtime note

The Windows sandbox reported PHP file-read/write permission metadata as false even for readable/writable workspace files. Local development used an actual-write probe in the portable PHP runtime and an equivalent local PHPUnit bootstrap file-existence check. These are environment compatibility adjustments, not application logic or relaxed assertions. They are outside the clean source archive; Composer installs upstream dependencies on another machine.

## Repeat checks

On the configured local computer, start the application/database with `Start-Sitecraft.ps1`, then run `Test-Sitecraft.ps1`. On a standard PHP/Node installation, use the README commands. Tests use the dedicated `sitecraft_test` database and must never be pointed at useful application data.

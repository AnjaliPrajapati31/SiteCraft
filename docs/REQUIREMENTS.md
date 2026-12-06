# Mapping to the supplied Laravel project guide

| Requirement | Implementation | Demonstration / qualification |
| --- | --- | --- |
| Laravel + PHP backend | Official Laravel 13 React starter, controllers, Eloquent and migrations | PHP 8.4 runtime; lockfile included |
| React + TypeScript + Inertia | Workspace, onboarding, source review, editor and public renderer | TypeScript checked; frontend built |
| Tailwind + shadcn/ui | Tailwind 4, shadcn Button/Input/Dialog and custom application styling | Responsive dashboard and editor |
| MySQL | Users, businesses, sources, uploaded files, business facts, websites, sections and versions | Real MySQL 8 used for application and tests |
| Starter-kit authentication | Fortify registration/login, password reset, profile and two-factor flows | Authentication tests pass; production mail needs SMTP |
| Flexible onboarding | Any mix of business details, social links, listing, notes, photos, PDFs and price lists | Generation waits for a confirmed business name |
| PDF extraction | `smalot/pdfparser` job stores original extracted text | Actual PDF parsing test passes; scanned PDFs use manual fallback |
| Images | Private uploads, Gemini transcription and owner-reviewed facts; the first draft uses uploaded photos | Only current public-snapshot references are publicly accessible |
| Webpage extraction | Tavily Extract via a fixed provider endpoint | Needs Tavily key; inaccessible sources report a manual fallback |
| Social and Google listing links | Saved as sources; restricted platforms receive an explicit fallback | No scraping bypass; no claim of guaranteed access to platform data |
| Business research | Tavily Search background job | Results remain candidates, with titles, URLs and source snippets |
| Duplicate-business resolution | Business matches screen: owner selects or ignores each source | No automatic identity selection or merging |
| Fact provenance | Source ID, original text, evidence quote, retrieved date, confirmation status/date | Evidence visible in fact and source panels |
| Conflicts | Competing singleton values shown; confirming one rejects alternatives | Publication blocked while facts remain pending |
| Unknowns stay unknown | Missing contact, hours, delivery and products are omitted | No fake testimonials or invented contact fields |
| Gemini JSON generation | Real HTTP adapter with JSON Schema, server validation and constrained copy | Live provider execution awaits user keys; mocked success/failure tests pass |
| Predefined templates | Signal, Fiesta, Jelly, Relay, Prism | Same structured content rendered through five designs |
| Content editing | Forms, image picker, colour/theme settings and visibility controls | Immediate React preview; persisted through Laravel |
| Visual selection | Click a preview section to select its editor | Desktop/mobile preview controls |
| Section regeneration | Dedicated endpoint and queue job for only the requested section | Preserves other sections, image selection and visibility |
| Background processing | Laravel database queues with timeouts, status/error reporting and retry UI | Worker must run; provider calls have bounded HTTP timeouts |
| Authorization and validation | Owner checks on every workflow endpoint, CSRF, throttling, whitelists | Cross-owner and invalid-reference tests pass |
| Draft/public separation | Draft sections plus immutable version snapshots | Public route reads only the selected published snapshot |
| Publishing checks | No pending facts/candidates/jobs, visible hero, validated references, owner review | Transaction and revision check prevent inconsistent publication |
| Public website URL | `/sites/{slug}` | Local public route verified; external host not configured |
| Source panel | Sources & facts / source library | Evidence is accessible to the business owner |
| Git + GitHub | Local Git repository, ignore rules, lockfiles, GitHub Actions MySQL workflow | No remote push or GitHub account action performed |
| Laravel-compatible hosting | Production deployment guide included | Not deployed; needs a PHP host, domain, secrets and production DB |

## Scope decisions

- The guide recommends completing one journey before expanding. This implementation provides that journey and five reusable themes.
- Custom domains and subdomains are explicitly deferred in the guide; path-based publication is implemented.
- AI copy is constrained to approved headings and confirmed facts, trading unrestricted prose for a stronger factual guarantee.
- Users can edit their own prose; an explicit owner review acknowledges those assertions. The app does not certify that human-entered statements are objectively true.
- Live Gemini/Tavily credentials and an external hosting destination are the remaining configuration dependencies. They are not simulated or silently replaced.

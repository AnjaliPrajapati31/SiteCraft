# Sitecraft — AI Builds My Website

A Laravel application that turns business documents, links and owner-confirmed facts into an editable, publishable website. Built for an interview demonstration, with a complete manual workflow and real Gemini/Tavily adapters.

## Run with Docker Desktop (Windows)

Start Docker Desktop in Linux container mode. Open PowerShell in the folder containing
`compose.yaml`. Docker builds the PHP 8.4 runtime, Composer dependencies and frontend.
Both the web app and queue worker use the same image and private upload folder.

1. Keep your existing `.env` and `storage/app` when updating. For a fresh setup run
   `Copy-Item .env.example .env`. Set your MySQL connection details and database name.
   For MySQL on your Windows machine use `DB_HOST=host.docker.internal` and your
   MySQL port. For managed MySQL use your provider hostname and port. The database
   must exist and permit connections from Docker.
2. Set `GEMINI_API_KEY` for extraction and website generation, and `TAVILY_API_KEY`
   for web search and public page extraction. Keep `QUEUE_CONNECTION=database`.
3. Run `docker compose build`. **Only on a fresh setup with an empty APP_KEY**, run
   `docker compose run --rm app php artisan key:generate`.
4. Run `docker compose run --rm app php artisan migrate`, then `docker compose up -d`.
5. Visit http://localhost:8000 and register. For the next session run
   `docker compose up -d`. To stop both services run `docker compose down`.

After a source update run `docker compose up -d --build`; Docker reuses dependency
layers when lockfiles are unchanged. After editing API keys restart both services
with `docker compose restart`. Inspect background work with `docker compose logs -f worker`.
These Compose settings serve the local interview demo; a public deployment requires a public PHP host and URL.

## Try the owner workflow

Choose a template, add whatever business details are available, and submit **Create AI draft**.
The worker reads documents and accessible pages, searches for matching businesses, and prepares
facts for review. In **Business matches** choose the correct listings. In **Business facts**
confirm evidence or resolve conflicting values. If a profile blocks access or a PDF is scanned,
supply the missing text in **Sources**. Once the evidence is ready, generation starts automatically.
Open **Preview website**, then **Edit and publish** to adjust sections, regenerate one, or approve publication.
**Manage website** in Sources & facts offers draft clearing and permanent project removal.

## Images and appearance

The worker inspects uploaded photos and PDFs with Gemini. It crops embedded photographs from menus or uses an illustration when a PDF has a clear subject and no usable photo. Illustrations are labeled on the website. Set `GEMINI_IMAGE_MODEL` if your account uses a different Gemini image-generation model. Extracted files are private until included in a published section. In **Edit and publish → Design → Component appearance**, select a component, adjust its colours or typography, and save the draft. Publish when ready.

After updating an existing Docker installation, run `docker compose build`, `docker compose run --rm app php artisan migrate` and `docker compose up -d`. This release adds columns for component styles and derived images.

## Technology

Laravel 13, PHP 8.4, MySQL 8, React 19, TypeScript, Inertia 3, Tailwind CSS 4, shadcn/ui, Gemini, Tavily, `smalot/pdfparser`, Laravel Storage and database queues. Authentication comes from the official Laravel React starter kit and Fortify. Vite is the frontend build tool. No substitute backend or database is used.

## What works

- Register, sign in, reset passwords, manage a profile and configure two-factor authentication.
- Enter a business name and any business category. Optionally add a social profile, a PDF of up to 10 MB, city and notes. The profile can appear as a contact link. PDF text is used for fact review.
- Upload PDF/JPG/PNG files, save extracted PDF text, add notes or public website URLs.
- Search with Tavily and explicitly accept/reject candidate business sources.
- Extract evidence-backed candidate facts with Gemini; review quotes, provenance, dates and conflicts.
- Confirm one conflicting contact value and reject alternatives explicitly through the review UI.
- Generate structured website sections from confirmed facts; reject unknown fact IDs and unsupported model wording.
- Choose from five templates, including Signal, Fiesta, Jelly, Relay and Prism. Edit text, images, visibility and accent colour with desktop/mobile previews.
- Regenerate one section while preserving other sections, images and visibility.
- Save drafts atomically with revision checks; prevent slow AI jobs from overwriting newer edits.
- Review and publish an immutable snapshot at `/sites/{slug}`. Later draft changes do not affect that publication.
- Inspect publishing history and unpublish while preserving old versions.
- Keep uploaded files private; expose only images referenced by the currently published snapshot.

## Quick start on this computer

Set the MySQL connection in .env and run php artisan migrate before launching. The Windows launcher manages the local PHP server and Laravel queue worker.

From PowerShell in this project folder:

```powershell
.\Start-Sitecraft.ps1
```

Then open **http://127.0.0.1:8000**. The launcher uses built frontend assets; Node/Vite do not need to remain running. To stop the services started by this launcher:

```powershell
.\Start-Sitecraft.ps1 -Stop
```

To repeat the build, TypeScript check and tests on this computer while MySQL is running, use `.\Test-Sitecraft.ps1`.

Local demo credentials after running the optional demo seeder:

```text
Email:    demo@sitecraft.test
Password: DemoPassword!2026
```

Sweet Crumbs and Lumière Studio are **fictional fixtures**, not real businesses or AI research results. The starter demo includes one publication and a conflicting phone-number example. The demo seeder refuses production environments.

## Install on another computer

Prerequisites: PHP 8.4+ with `pdo_mysql`, `mbstring`, `fileinfo`, `curl`, `openssl`, `zip`, `intl`, `gd`, DOM/XML; Composer 2; Node 24; and MySQL 8. Use UTF-8 (`utf8mb4`). PHP should allow `upload_max_filesize=10M`, `post_max_size=12M`, and at least `memory_limit=256M` for PDF parsing.

```sh
composer install
cp .env.example .env
php artisan key:generate
```

Create **sitecraft** and **sitecraft_test** in your local MySQL instance. The test suite migrates/clears `sitecraft_test`; never point it at a database containing useful data.

```sql
CREATE DATABASE sitecraft CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE sitecraft_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Set the correct connection details in `.env` (the example defaults to port 3306):

```dotenv
APP_URL=http://127.0.0.1:8000
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=sitecraft
DB_USERNAME=your_mysql_user
DB_PASSWORD=your_mysql_password
QUEUE_CONNECTION=database
DB_QUEUE_RETRY_AFTER=240
```

Then:

```sh
php artisan migrate
php artisan db:seed --class=SitecraftDemoSeeder
npm ci
npm run build
php artisan serve --host=127.0.0.1 --port=8000
```

In a second terminal:

```sh
php artisan queue:work --tries=1 --timeout=180
```

For frontend development, run `npm run dev` in another terminal. Run `npm run build` when preparing the demo. Do not ship a `public/hot` file to hosting.

## Connect real AI and search

Add your own keys **only to the server's `.env` file**:

```dotenv
GEMINI_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-2.5-flash
TAVILY_API_KEY=your_tavily_key
```

Choose a Gemini model available to your account that supports JSON Schema structured output. The model name is configurable rather than hard-coded into application logic.

After changing configuration:

```sh
php artisan config:clear
php artisan queue:restart
```

Restart `queue:work` if you do not have a process supervisor. The Settings screen shows whether keys are configured; it does not claim that credentials or quotas have been verified. Without keys, the manual fact → editor → publication workflow remains functional, while AI/search controls explain what is missing.

Sources: [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search), [Laravel deployment](https://laravel.com/php/docs/13.x/deployment).

## Why this approach resists invented facts

1. Original extracted text is stored before model processing.
2. Every extracted value and evidence quote must appear verbatim in the source. Invalid quotes are discarded.
3. Extracted facts stay pending until the owner reviews them. Search matches are candidates, never automatically selected.
4. Gemini chooses approved marketing headings and confirmed fact IDs. PHP assembles factual text from those saved records. Prices/contact details cannot be invented by model output.
5. Unknown fields are omitted. No testimonials or claims are fabricated.
6. Manual copy is an owner assertion and requires explicit review before publication; the system cannot independently verify a human's free-text assertions.

**Deliberate tradeoff:** AI wording is constrained to an approved headline vocabulary plus extractive factual text. This is less creatively flexible than unconstrained copy generation, but gives a clear, testable factual guarantee. The owner can freely refine the draft. Expanding the vocabulary or adding a separate claim-verification step is a sensible future extension.

## Validation

```sh
npm run types:check
npm run build
php artisan test
```

The suite uses a real MySQL test database. Provider responses are mocked to exercise both valid and adversarial JSON without spending API credits. Tests cover authentication, cross-owner denial, conflicts, publication gates, draft isolation, stale revisions, atomic rollback, image access, PDF text extraction, source selection, restricted platforms, missing keys and section regeneration.

See [docs/VERIFICATION.md](docs/VERIFICATION.md) for the final results and explicit limits, [docs/INTERVIEW.md](docs/INTERVIEW.md) for a demo script, and [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) for the supplied guide's feature mapping.

## Deploy to Laravel-compatible hosting

Use a PHP/MySQL host with a persistent queue worker (Laravel Forge, a VPS, or equivalent). This is a Laravel server application; it is not deployable as a static website or a Cloudflare Worker.

1. Provision a MySQL 8 instance through your hosting provider or use an existing instance. Create an empty database and a dedicated application user with access to that database.
2. Configure the web document root to this project's **public/** directory.
3. Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://your-domain`, a unique `APP_KEY`, MySQL credentials, provider keys, `SESSION_SECURE_COOKIE=true`, and working SMTP credentials. Set DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME and DB_PASSWORD from your MySQL provider. If the provider requires a CA certificate, set MYSQL_ATTR_SSL_CA to its absolute path on the Laravel host. Clear any stale DB_URL, which takes precedence over the individual settings.
4. Run `composer install --no-dev --optimize-autoloader`, `npm ci`, `npm run build`, and `php artisan migrate --force`.
5. Run `php artisan optimize`; start a supervised `php artisan queue:work --tries=1 --timeout=180`. Keep database queue retry-after above the job timeout (default here: 240 seconds).
6. Make `storage/` and `bootstrap/cache/` writable by the application user. Persist and back up MySQL and `storage/app/private/` across releases.
7. Use HTTPS, set upload limits, and restart workers after each deployment.
8. Do **not** run the demo seeder in production, deploy `.env` in source control, or expose the project root as the web root.

The app serves private and published images through an access-controlled route, so `storage:link` is not required. Custom domains/subdomains, OCR for scanned PDFs and automated social-platform bypasses are intentionally outside this version; the supplied guide allows manual fallbacks and public URL paths.

## Git and GitHub

This project includes a Git repository, lockfiles, `.gitignore` and a GitHub Actions workflow using MySQL. No GitHub repository has been created or pushed because no destination/account was supplied. After creating your repository, add its remote and push the project. Keep keys out of commits.

## Main code

- `app/Http/Controllers/WorkspaceController.php`: authenticated workflow endpoints and publication transactions.
- `app/Services/`: Gemini/Tavily adapters, quote extraction and structured-content validation.
- `app/Jobs/`: background source, research and generation work.
- `app/Models/` and `database/migrations/`: ownership, evidence, drafts and version history.
- `resources/js/components/sitecraft/`: onboarding, evidence review, editor and the shared public renderer.
- `resources/js/pages/workspace.tsx`: dashboard, navigation, templates and integration settings.
- `tests/Feature/SitecraftTest.php`: the project-specific behavioural and safety tests.

The official Laravel starter remains MIT-licensed; dependency licences remain their respective owners'.

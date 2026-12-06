# Sitecraft

Sitecraft turns a business owner's documents, photos, links and notes into a website. It builds a draft from confirmed information, lets the owner edit it, and publishes a version at `/sites/{slug}`.

## Run the interview demo

Allow Docker Desktop to use Linux containers. You need Docker Compose and a reachable MySQL 8 instance. The image includes PHP, Composer, Node tooling and the compiled frontend. The seeded demo works without provider keys.

1. **Open the project.** Clone or extract the submission, then open a terminal in the directory containing `compose.yaml`. For a fresh checkout, create the environment file.

   ```powershell
   Copy-Item .env.example .env
   ```

   On macOS or Linux use `cp .env.example .env`. For an existing installation, keep its `.env`, `APP_KEY` and `storage/app` directory.

2. **Connect MySQL.** Create an empty database named `sitecraft` and give the application user permission to create tables and read and write data in it. An administrator can create the database with:

   ```sql
   CREATE DATABASE sitecraft CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

   Set the following values in `.env`. For MySQL on a Windows or macOS Docker Desktop host, use `host.docker.internal`. For hosted MySQL, use the provider's hostname and port. The database must accept connections from the container.

   ```dotenv
   APP_URL=http://localhost:8000
   DB_CONNECTION=mysql
   DB_HOST=host.docker.internal
   DB_PORT=3306
   DB_DATABASE=sitecraft
   DB_USERNAME=your_database_user
   DB_PASSWORD="your_database_password"
   QUEUE_CONNECTION=database
   ```

3. **Build and initialise the app.** Run these from the project directory. Run `key:generate` only for a new installation with an empty `APP_KEY`.

   ```sh
   docker compose build
   docker compose run --rm app php artisan key:generate
   docker compose run --rm app php artisan migrate
   docker compose run --rm app php artisan db:seed --class=SitecraftDemoSeeder
   docker compose up -d
   ```

4. **Open the demo.** Visit [Sitecraft](http://localhost:8000) and sign in with `demo@sitecraft.test` and `DemoPassword!2026`. The local seeder creates two fictional businesses. Sweet Crumbs has a published bakery website, and Lumière Studio has conflicting phone numbers to review. [View the seeded public website](http://localhost:8000/sites/sweet-crumbs-demo).

## What to try

- Open **Sweet Crumbs → Edit website → Design**. Under **Section colours**, choose **Hero**, change **Entire section background**, then **Section text colour**. Under **Individual component**, give the heading its own colour or typeface. Save the draft, compare it with the public site, then publish the revision.
- Open **Lumière Studio → Sources & facts**. Compare the evidence for the two phone numbers and confirm one. Sitecraft rejects the competing value.
- To try live generation, set `GEMINI_API_KEY` and `TAVILY_API_KEY` in `.env` and restart the services with `docker compose restart app worker`. Use `GEMINI_MODEL` and `GEMINI_IMAGE_MODEL` to select models your account can access. Create a website with a template and a menu, photo, or listing. Review business matches and pending facts. The worker generates the first draft once the required reviews are complete.
- **Unpublish** takes the public site offline and retains its history. **Clear draft** removes draft sections and keeps the publication. **Delete website** on the project card or in the editor asks for confirmation, then permanently removes that business, its uploads, draft, and publications.

## Technology stack

| Layer | Implementation |
| --- | --- |
| Application | Laravel 13, PHP 8.4, Fortify authentication |
| Interface | React 19, TypeScript, Inertia 3, Tailwind CSS 4, shadcn/ui components, Vite |
| Data and jobs | MySQL 8, Laravel database queue, private file storage |
| Research and generation | Tavily search and extraction, Gemini structured generation, vision and optional illustration generation |
| Document processing | Smalot PDF Parser, Poppler page rendering, PHP GD image crops |
| Local runtime | Docker Compose with web and worker services sharing one application image |

## Architecture

```mermaid
flowchart LR
    Owner[Owner in browser] --> Web[Laravel and Inertia]
    Web --> DB[(MySQL)]
    Web --> Files[Private uploads]
    Worker[Laravel queue worker] <--> DB
    Worker <--> Files
    Worker <--> APIs[Gemini and Tavily]
    Reader[Public visitor] --> Route["/sites/{slug}"]
    Route --> Version[Published snapshot in MySQL]
```

Laravel stores each source and queues its processing. The worker extracts candidate facts and their evidence. Owner confirmation gates generation. The editor and public page use the same React renderer. Publishing writes a snapshot of content, images, category and styling, so visitors see the approved version while editing continues.

## Running again and troubleshooting

| Task or symptom | Command or check |
| --- | --- |
| Start or stop local services | `docker compose up -d` or `docker compose down` |
| Install a source update | `docker compose build`, then `docker compose run --rm app php artisan migrate`, then `docker compose up -d` |
| Site opens but generation waits | Check pending facts and business matches, then run `docker compose ps` and `docker compose logs --tail=100 worker` |
| Database connection fails | Verify the hostname, port, database name, credentials and network access from Docker |
| Gemini returns HTTP 404 | Verify the configured model and generation method are available to your key, then restart the worker |
| Port 8000 is occupied | Stop the old local server or change the host port in `compose.yaml` and `APP_URL` |

**Automated tests** use a separate, disposable MySQL database named `sitecraft_test`. Create it and grant the test user access before running the command below. The suite recreates tables in this database.

```sh
docker compose run --rm -e APP_ENV=testing -e DB_DATABASE=sitecraft_test app php vendor/phpunit/phpunit/phpunit
```

For an online demo, deploy the web application and a persistent worker, configure an HTTPS `APP_URL`, and persist MySQL and private uploads across releases. The included Compose configuration binds the demo to localhost.

See [DECISIONS.md](DECISIONS.md) for implementation choices, scope cuts and next steps.

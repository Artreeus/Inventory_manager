# ICT Asset & Service Management

Versity tracks ICT assets, assignments, transfers, maintenance, and service requests. It uses Next.js, PostgreSQL, and Prisma.

## Local development

Use Node.js 22 and a running PostgreSQL instance. Copy `.env.example` to `.env` and update `DATABASE_URL` for your local database.

```sh
npm ci
npx prisma generate
npm run db:deploy
npm run db:seed
npm run dev
```

Open http://localhost:3000. The development seed adds demonstration data and shared demo credentials. Use a dedicated development or test database for this command.

### Development warnings

- **Hydration and browser extensions.** Urban VPN Proxy’s content script sets `bis_skin_checked` and `bis_register` on pages before React hydrates. If those names appear in a warning, reload localhost in a clean profile with extensions disabled or restrict the extension’s access to the local site. If a warning persists in the clean profile, use its diff to investigate the component. [Next.js hydration errors](https://nextjs.org/docs/messages/react-hydration-error)
- **Cold compilation and Windows disk timing.** Next.js compiles routes on their first development request and reuses its Turbopack cache on subsequent requests. Its slow-filesystem heuristic can flag a local NTFS drive. Check whether the warning and slow timings recur before changing the development environment. [Next.js local development guide](https://nextjs.org/docs/app/guides/local-development)
- **Offline font builds.** Inter, Noto Sans Bengali, and JetBrains Mono are bundled as WOFF2 subsets, so development and production builds can load them without contacting Google Fonts. [Font licenses](public/fonts/licenses)

## Production setup

Configure `DATABASE_URL` and set `APP_URL` to the public HTTPS URL. Terminate TLS at a reverse proxy that preserves the public host, overwrites forwarded client IP headers, and limits request size. Persist and back up PostgreSQL and `STORAGE_LOCAL_DIR`. The app uses local file storage and in-process rate limits, so this setup runs a single app instance.

Run `npm run db:deploy` to apply migrations. On a fresh database, provide the following values through the environment or a secret manager and run `npm run db:bootstrap` once.

- `BOOTSTRAP_ORGANISATION_NAME`
- `BOOTSTRAP_ADMIN_NAME`
- `BOOTSTRAP_ADMIN_EMAIL`
- `BOOTSTRAP_ADMIN_PASSWORD`, a unique password of 16 to 128 characters with uppercase, lowercase, numbers, and symbols

Bootstrap creates the organisation, administrator, roles, default categories, and SLA policies. Remove the bootstrap password from the environment after initialization. Sign in to configure wings, departments, and employees.

Set `MAX_UPLOAD_MB` at build and runtime when changing the default 10 MB attachment limit. Administrators can choose a lower limit in Settings. Allow the configured file size plus 1 MB for multipart form data at the reverse proxy. Configure `SMTP_*` for self-service and administrator-initiated password resets.

Build with `npm run build` and start with `npm run start`. For Docker Compose, set `POSTGRES_PASSWORD` to a strong URL-safe value and run `docker compose up --build -d`. Compose applies migrations and binds the app to localhost for the reverse proxy. Run `npm run db:bootstrap` inside the app container with the bootstrap environment variables. Check `/api/health` for database readiness.

To enable automatic closure of resolved tickets, schedule `npm run tickets:auto-close` with your deployment scheduler. Provide `DATABASE_URL` and set `TICKET_MAINTENANCE_ACTOR_EMAIL` to an active account with global ticket access and ticket close permissions. The job uses the period configured in Settings and records the closure in ticket history and the audit log.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm audit --omit=dev
```

The browser suite starts the production build, signs in with the development fixtures, and writes test records. Point it at a seeded test database and set `PLAYWRIGHT_PORT` if port 3000 is in use. Set `PLAYWRIGHT_BASE_URL` to use an already running test server.

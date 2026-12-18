# christaeloranta.fi

Personal website of Christa Eloranta — developer, designer, and maker. Live at [christaeloranta.fi](https://christaeloranta.fi).

## Tech stack

| Tool                                                             | Why                                                                                                          |
| :--------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| [Astro](https://astro.build)                                     | Ships minimal JavaScript by default, making the site fast without sacrificing a component-based workflow.    |
| [Tailwind CSS v4](https://tailwindcss.com)                       | Utility-first CSS that keeps styles close to markup and removes the need for a separate design-system layer. |
| [TypeScript](https://www.typescriptlang.org)                     | Catches mistakes at edit time instead of at runtime.                                                         |
| [Cloudflare Workers](https://developers.cloudflare.com/workers/) | Production runtime, using the Astro adapter and Static Assets.                                               |
| ESLint + Prettier + Husky                                        | Consistent code style enforced automatically on every commit.                                                |

## Project structure

```
src/
├── assets/         # Images and fonts processed by Astro
├── components/
│   ├── layout/     # Header, Footer
│   ├── ui/         # Reusable UI components (Button, Hero, Accordion…)
│   └── form/       # Contact form and inputs
├── layouts/        # Page wrappers
├── pages/          # File-based routing — each file becomes a URL
├── server/db/      # Internal transaction boundary; no hosted connection enabled
└── styles/         # Global CSS and font definitions
public/             # Static files served as-is (robots.txt, images)
migrations/         # Reviewed transactional database foundation
tests/db/           # Disposable real-PostgreSQL integration tests
```

## Commands

Use Node **24.23.0** and its bundled npm **11.21.3**. The project pins these in
`.node-version`, `package.json` and CI. With an already installed fnm version,
run `fnm use` from this directory; `fnm exec --using=24.23.0 npm ci` also works
without changing the default version. Install a missing version only with the
machine owner's approval. Volta users should use the existing project pins;
avoid activating both managers in one shell.

Run from the project root:

| Command                | Action                               |
| :--------------------- | :----------------------------------- |
| `npm ci`               | Install the locked dependency tree   |
| `npm run dev`          | Start dev server at `localhost:4321` |
| `npm run build`        | Type-check and build for production  |
| `npm run preview`      | Preview the production build locally |
| `npm run format`       | Format all files with Prettier       |
| `npm run lint`         | Lint the codebase with ESLint        |
| `npm run format:check` | Check formatting without edits       |
| `npm run typecheck`    | Check Astro and TypeScript           |

Prettier automatically discovers `prettier.config.mjs`. Private documentation and
local archived research outputs are excluded from quality checks. Historical PoC
source stays in the research commit rather than this release. Do not copy `.env`, private documents or hosting credentials into
isolated test copies or public build inputs.

On Windows, npm adds ancestor `node_modules/.bin` directories to script PATH.
If scripts fail with a missing Node path, inspect those shims and the selected
Node version. Use a clean project path when testing; do not change global PATH,
shell profiles or old shims automatically.

CI uses read-only repository permissions and SHA-pinned actions. Dependabot
proposes weekly compatible dependency updates; major updates remain separate.
Security updates are not put in the weekly version-update group. Repository
security-update settings must be verified separately; config alone does not
enable them. Review update PRs and run the same checks before merging.

Run `npm run build` followed by `npm test` for contact-provider fixtures,
deployment-manifest safeguards and actual local workerd regressions against the
built site. Tests load no environment
files, persist no data and never send external messages. `.gitattributes` keeps text checkouts in LF format, including
on Windows; no global Git or fnm configuration change is needed.

`npm run test:db` creates a disposable PostgreSQL cluster on loopback with only
fictional data, tests the foundation migrations/RLS/transactions, then stops
and removes that cluster. It never uses an existing server or a database URL.
Point `ATELIER_TEST_PG_BIN` at an already installed PostgreSQL binary directory;
Windows otherwise checks `C:\Program Files\PostgreSQL\17\bin`, and Unix uses
`pg_config --bindir`. CI uses the Ubuntu runner's PostgreSQL 16 binaries.
Do not install or change a global database service automatically.

The local foundation has no hosted binding or active schedule. Its combined
Astro Worker delegates ordinary traffic to Astro; protected integration probes
require explicit test configuration. `scripts/migrate.mjs` exports a
checksum-checked transactional migration runner. Provision restricted application,
jobs and migration roles separately in an approved environment. Migration 0002
requires the provider-owned Auth session table and narrow migration-owner read
permission; it never creates or replaces provider Auth tables. Disposable tests
create an explicit fictional stand-in. Never apply these migrations to an
unreviewed or production database.

`withTransaction` accepts internal server context. Managed signature/identity
verification, current application authorization and RLS are separate layers;
calling the transaction helper alone does not authenticate anyone. Tests cover
local signed identity/MFA contracts, revocable access, durable events, media
boundaries and dump/restore. Real provider MFA/recovery, hosted TLS/Hyperdrive,
Storage, webhook delivery, email, Cron and independent monitoring remain gates.

The current form uses Web3Forms directly from the browser, including a native
POST fallback. Its browser validation, timeout and honeypot are not server-side
abuse guarantees. A same-origin sender is a separate approved scope decision.
Astro supplies hash-based CSP for static HTML and SSR. `public/_headers` covers
Static Assets; middleware covers Worker-generated responses. Keep their baseline
security values and runtime tests in sync. The observed public HSTS scope is
preserved. Existing images are optimized during the build; the portfolio needs
no Images, KV, database, session or secret binding.

The owner approved PR #5 and the portfolio production cutover on 2026-12-18.
The www site now runs on Workers from release commit `1a56d0d`, after successful
same-run CI and protected-environment owner approval. Public HTTP/TLS, owner
browser checks and provider runtime review passed. Phase 1A is complete.
Vercel M1 is retained as the return path and still handles the apex redirect.
Its automatic builds are paused. Workers source and preview URLs remain disabled;
the separate test hostname remains protected by Access. Local phase 1B was
authorized on 2026-12-18 after the encrypted private-document backup and recovery
test, which both passed. The database foundation is in progress; gates B/C remain
open. See [status](docs/implementation-status.md) and
[deployment](docs/deployment.md).

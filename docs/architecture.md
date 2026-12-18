# Application architecture

Classification: public. Conditionally accepted by the owner, 2026-12-06.

The approved direction is one modular Astro application for the existing personal
website and Atelier. The target uses Cloudflare Workers, Supabase PostgreSQL and
primary Storage in the EU, Supabase Auth with TOTP, Stripe Checkout and Resend.
The primary domain data path is pg through Hyperdrive with query caching disabled
and restricted database roles. Cloudflare Cron wakes a durable PostgreSQL
inbox/outbox. Images is conditional on hosted image-processing verification.

Server-rendered pages reuse the current components and design system. Business
rules stay in ordinary TypeScript; runtime-specific connections remain small.
Every protected resource requires server authorization. Transactions, retries
and reconciliation preserve business consistency.

EU storage does not make global Workers processing EU-only. Provider agreements,
transfers, regions, recovery and hosted integration tests remain acceptance gates.
Vercel is the fallback if the foundation fails those gates; two production
architectures will not be built in parallel.

M0 and M1 were separately approved and released on Vercel. The owner accepted
local phase 1A in PR #5 and authorized its separate protected Free test on
2026-12-07. Worker-specific Access is an approved bounded exception for this
portfolio test; it does not replace future webshop resource authorization.
No database, payment, email or background-job integration is activated. Existing
images use build-time optimization; sessions and remote bindings are disabled.
The owner separately approves other services, charges, DNS, production
release and merging the migration into main. Full requirements, costs and operational
details remain private; see [documentation](README.md) and [status](implementation-status.md).

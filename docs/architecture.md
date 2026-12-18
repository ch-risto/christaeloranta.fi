# Application architecture

Classification: public. Conditionally accepted by the owner, 2026-12-06.
Current portfolio status updated 2026-12-18.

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

M0 and M1 were separately approved and released on Vercel. The owner separately
approved and released the existing portfolio on Workers on 2026-12-18 through
PR #5, release `1a56d0d`. Public HTTP/TLS, owner browser checks and provider
runtime review passed; phase 1A is complete. Vercel M1 remains the
return path and still handles the apex redirect. The separate test retains its
Worker-specific Access, a bounded exception that does not replace future webshop
resource authorization.
No database, payment, email or background-job integration is activated. Existing
images use build-time optimization; sessions and remote bindings are disabled.
The portfolio release does not accept the full technical foundation or webshop
release: gates B/C remain open. Local phase 1B was authorized on 2026-12-18
after verified encrypted private-document backup and recovery. Both passed on
2026-12-18; the first local database increment was accepted as a development
basis. The development branch now contains managed identity/access adapters,
durable events and media/recovery foundations, gated off by default. Local tests
do not establish hosted service compatibility. Other services,
charges and future production changes require separate approval. Independent
encrypted private-document backup and a recovery test precede broader work.
Full requirements, costs and operational
details remain private; see [documentation](README.md) and [status](implementation-status.md).

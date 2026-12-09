# Deployment approval

Classification: public. Updated 2026-12-10.

M0 PR #2 and M1 PR #4 received separate owner merge/release approval. M1's
Vercel production release was verified at `b0ff14c`, including public pages,
assets/fonts, CV, canonical/sitemap, analytics removal, headers and sampled
browser controls. The preceding working deployment remained available in the
rollback dialog; the dialog was cancelled. No rollback was executed.

Current production remains on Vercel. Its Git integration can automatically
publish a main merge, independently of GitHub Actions. The migration branch
intentionally refuses Vercel builds before generating Worker output; failed
Vercel migration previews are expected. Existing integrations and settings are
unchanged. A future migration merge requires an explicit plan for that automatic
production integration, as well as a separate routing/release approval.

## Local Cloudflare application

Use the existing project Node/npm pins and normal `npm ci`, `npm run dev`,
`npm run build`, `npm run preview` and `npm test` commands. Development and
preview use workerd through the adapter. Tests start the built Worker with local
bindings, no persistent data, no environment files and no external provider calls.
They use Wrangler's test-only `unstable_dev` API; review that API on tool upgrades.

Wrangler's source configuration uses the maintained Astro Worker entrypoint.
The build produces `dist/client` and `dist/server/wrangler.json`; use the latter
for deployment tooling. Do not hand-edit generated output as an application fix.
Both `workers_dev` and `preview_urls` are disabled in committed configuration.
No account ID, routes, private runtime variables or storage/database bindings
are needed for this portfolio. Never run a non-dry-run deploy without approval.

Astro supplies hash-based CSP in prerendered HTML and SSR headers. Static assets
bypass middleware and receive the shared baseline/security headers from
`public/_headers`. Astro middleware adds the corresponding SSR headers while
preserving Astro's CSP, and supplies a baseline for framework error responses.
Asset-generated redirects do not inherit `_headers`; hosted redirect/TLS behavior
must be checked separately. Test `workers.dev` responses use noindex for static
assets and SSR; noindex is not authentication.

The HSTS scope matches the observed public production response:
`max-age=63072000`. Do not infer a broader public-domain policy from a Vercel
preview hostname. Camera, microphone, geolocation and payment remain disabled by
Permissions-Policy. Review the relevant permissions when implementing future
approved media/payment flows; do not broaden them preemptively.

`.dev.vars.example` documents the current absence of private runtime values.
Keep `.dev.vars*`, `.env*`, `.wrangler`, private documents and credentials out of
Git, public assets and artifacts. Do not copy production values into local tests.
Remote bindings are disabled. CI has read-only GitHub permissions, locked installs
and runtime regressions. Only the final step of the guarded manual deployment job
can receive the protected environment's deployment credential.

## Production preparation, authorized 2026-12-10

The owner accepted the completed protected test and authorized Workers Paid,
bounded runtime verification and concrete cutover preparation. This does not
authorize main merge, changes to Vercel automation, production application
deployment or domain/DNS attachment. Request those together with the reviewed
source SHA, current routing snapshot, execution sequence and verified return path.

One `deploy-reviewed` job serves both targets. Manual dispatch from the migration
branch selects `cloudflare-test`; main selects `cloudflare-production`. Each
requires its own enabled repository approval marker and exact approved SHA,
successful CI in the same run and the selected environment's owner approval.
Both environments must restrict their branches and disable admin bypass. Keep
distinct Worker-scoped credentials under the same environment-secret key;
install/build receive none. No push or pull request can deploy.

`scripts/prepare-cloudflare-deployment.mjs test|production` validates the built
portfolio configuration and writes only the selected target manifest. The older
test command delegates to this shared validator. Both targets have a bounded
CPU budget. Production uses a distinct Worker with `workers_dev=false`,
`preview_urls=false`, no routes and only ASSETS. Query-string redaction is enabled;
invocation request logs and traces are disabled. Existing test Access remains.
The public hostname remains canonical and thank-you remains noindex.

Account, token, secret and billing operations remain owner-performed. Prepare
the production environment and existing-Worker-scoped token without enabling
the production approval marker. No application is deployed during preparation.
Do not merge until the reversible Vercel autodeploy control has been verified.

## Accepted protected test, historical setup

On 2026-12-07 the owner accepted local phase 1A at `4665bf4` and authorized the
private guide's separate protected Workers Free test. The scope includes necessary
Zero Trust Free and Worker-specific Access, a denying bootstrap, a protected
GitHub environment, a time-limited test-Worker-only deployment token, hosted tests
and a test-Worker version rollback. It is a bounded Access exception for 1A.
Account, agreement, payment, MFA, API-token and secret steps are owner-performed
or individually approved. No additional Git integration is needed. Actual account
setup requires separate evidence. Worker-specific protection and the authenticated
denying bootstrap were checked on 2026-12-09. Environment protection, a real
approval wait and the owner's approval were verified before deploying the
separately approved source `0e9412c`. The protected application deployment and
hosted regressions succeeded. A real version rollback to the bootstrap and return
to the same application version passed with Access retained. Provider metrics
were collected; production CPU capacity acceptance remains open. The owner closed
the temporary deployment-approval marker and its disabled state was verified.

The original `deploy-test` job ran only on manual dispatch from the
exact migration branch in the intended repository. Both the repository's approval
marker and full approved commit SHA must match; successful validation in the same
run precedes the environment approval. Checkout pins that SHA. Install/build
receive no Cloudflare credential; only the final deploy step receives it.
`scripts/prepare-cloudflare-test.mjs` rejects routes, account overrides, new
bindings, schedules and other unreviewed configuration, then writes a separate
manifest for the test Worker with preview URLs disabled. Tests exercise those
rejections. Manual deployments are serialized and a routine push cannot cancel
a running manual deploy.

Workflow code does not configure or prove GitHub environment protection. The owner
must verify required review, branch restrictions, disabled admin bypass and
environment-only secret storage before enabling the approval marker. An actual
manual run must visibly wait for owner approval before any deployment credential
becomes available. The private guide records exact setup and evidence.

Before exposing the app, verify access protection for HTML, SSR and assets without
an authenticated session. Keep preview/version URLs disabled, exclude real data
and external messages, and verify hosted headers, redirects, TLS and resource
limits. A free plan may be sufficient for the initial test; confirm the account
and actual CPU limits before assuming it is adequate. Paid activation requires
separate approval. Local wall-clock timings are not hosted CPU measurements.

The test uses no custom domain, production route, nameserver or DNS change.
Retain the existing Vercel M1 deployment and domain attachment. A later production
cutover needs a read-only routing snapshot, hosted regressions, an owner release
window and a verified return route to Vercel. Worker version rollback alone does
not restore DNS or future databases/media. No data migration is part of 1A.

Sources: [Astro adapter](https://docs.astro.build/en/guides/integrations-guide/cloudflare/),
[static headers](https://developers.cloudflare.com/workers/static-assets/headers/),
[Worker access protection](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)
and [Vercel rollback](https://vercel.com/docs/instant-rollback).

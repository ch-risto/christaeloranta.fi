# Deployment approval

Classification: public. Updated 2026-12-18.

## Current portfolio release

The owner separately approved PR #5 and the existing portfolio production cutover
on 2026-12-18. Approved head `c325a6c` and base `b0ff14c` produced merge `1a56d0d`
with the same source tree. Its [manual production run](https://github.com/ch-risto/christaeloranta.fi/actions/runs/50261316043)
passed same-run CI and visibly waited for protected-environment owner approval
before deployment. The www site now runs on Workers. Public HTTP/TLS, owner
browser checks and provider runtime review passed. Phase 1A is complete.

Vercel automatic builds were paused before merge. The released M1 deployment and
its domain attachments remain the return path for at least a week and thereafter
until a separate removal decision. The apex retains its existing Vercel redirect;
other subdomains, DNS records and services are unchanged. Only www was attached
as a Worker Custom Domain. Account-specific routing and recovery details are private.

## Local application and checks

Use the existing project Node/npm pins and normal `npm ci`, `npm run dev`,
`npm run build`, `npm run preview` and `npm test` commands. Development and
preview use workerd through the adapter. Tests use local bindings, no persistent
data or environment files, and no external provider calls. Review Wrangler's
test-only `unstable_dev` API when upgrading tooling.

The build produces `dist/client` and `dist/server/wrangler.json`. Do not hand-edit
generated output as an application fix. Existing images are compiled at build
time; no Images, session, storage or database binding is needed. Remote bindings
are disabled. Keep environment files, private documents and credentials out of
Git, public assets, isolated checks and artifacts.

Astro provides hash-based CSP for static HTML and SSR. `public/_headers` covers
Static Assets; middleware covers generated responses and preserves page CSP.
Asset redirects do not inherit `_headers`, so verify hosted redirect/TLS behavior
separately. Preserve the observed HSTS scope and review permissions only when a
future approved feature requires them. Thank-you remains noindex; public pages
remain indexable. Test-host noindex is separate from authentication.

## Future reviewed publication

Work in a separate branch and PR. Review the exact public file list and diff,
pass formatting, lint, typecheck, build and relevant regressions, and obtain owner
merge/release approval. After merge, identify the resulting main SHA and its
return version. A merge alone cannot deploy to Workers.

The shared manual deployment job selects distinct test and production targets.
The current test target is restricted to the migration branch; production runs
only from main. Each requires its own temporary approval marker and exact
approved SHA, successful validation in the same run and the selected protected
environment's owner approval. Environment protection, branch restrictions and
disabled admin bypass must be verified outside workflow code. Never approve an
unexpected SHA, environment or target, or continue if the approval wait is absent.

Checkout pins the run SHA. Install/build receive no Cloudflare credential; only
the final deploy step receives its environment credential. Manifest preparation
rejects unreviewed configuration. Production has only Static Assets, a bounded
CPU budget, disabled source/preview URLs and no manifest-managed routing.
The separately attached production Custom Domain is managed through the reviewed
account procedure. Request invocation logs and tracing remain disabled, with
query-string redaction enabled. The separate test retains Worker-specific Access.

After a successful run, close temporary deployment approval and verify the saved
state. Read back the published version and settings, then check the public site,
fresh SSR/errors, assets, SEO, headers and provider runtime metrics. Confirm
Worker origin using routing/version evidence and fresh responses, rather than a
200 status or `Server: cloudflare` alone. Real contact messages are owner-performed.
Token rotation and secret/account changes remain owner-performed or individually
approved; credentials never belong in chat, Git, logs or artifacts.

## Recovery and remaining gates

Use the private release-specific recovery procedure for an essential regression.
Worker version rollback changes application code; it does not restore DNS to
Vercel. The retained M1 return path requires the separately documented www routing
restoration. Keep Vercel builds paused while main targets Workers. Do not remove
Vercel or move the apex redirect without a separate decision.

The protected test's real version rollback and restoration were accepted before
production. No production rollback was needed during this cutover. This release
contains no data migration. It neither accepts gate B nor releases the full
webshop at gate C. Phase 1B remains unstarted. Independent encrypted private-
document backup and a recovery test are prerequisites for broader implementation.

Sources: [Astro adapter](https://docs.astro.build/en/guides/integrations-guide/cloudflare/),
[static headers](https://developers.cloudflare.com/workers/static-assets/headers/),
[Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
and [Worker recovery](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).

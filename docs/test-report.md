# Verification record

## Local identity and integration foundations, 2026-12-18

The isolated public-source export passed formatting, lint, typecheck (61 files,
zero diagnostics) and build on Windows. The 41 local tests passed, including
the existing site/deployment regressions, managed Auth/TOTP SDK contracts,
stream/body limits, and an approved-only monitoring transport fixture. Auth JWKS
verification, Stripe WebCrypto and actual raster re-encoding/EXIF removal also
passed in local workerd with the Images emulator. The built combined Astro
Worker accepted a local scheduled event with integrations disabled; foundation
HTTP paths remained 404 without protected-test configuration.

All 27 database tests passed on disposable PostgreSQL 17rc1 clusters. They
cover baseline and upgrade migrations, RLS/roles,
live provider/application sessions, absolute/idle expiry, MFA freshness,
revocation/reopening, resource scopes and one-time link exchange, concurrent job
leases/fencing/retry, durable webhook receipt/application, private media access,
scheduler health and real dump/restore with fictional file manifests. Recovery
quarantines old jobs, holds new work and replays revocations/removals. The fake
provider session table and transport fixtures never replace a hosted provider.

These are local results. Hosted Auth recovery, actual provider webhook/email
delivery, TLS/Hyperdrive/cache/roles, bucket policies, Images/phone/quotas,
real Cron/interruption, independent backup/monitoring and measured recovery remain
open gate B requirements. There is no checkout/order/payment fulfillment,
customer workflow or functional commerce acceptance in this increment.
No external service, hosted binding or schedule was activated. The draft PR's
checks identify the exact Linux revision; the earlier database-only CI below is
not evidence for the expanded foundation.

The first Linux run passed all 41 application tests but exposed timestamp
precision in the expiry fixture. Session creation now derives both expiry
bounds from one timestamp, including the supported equal-bound policy; the
fixture likewise uses one statement timestamp. The full Windows database suite
passed after this correction. The PR checks track the corrected Linux result.

## First local database foundation increment, 2026-12-18

In the updated isolated source export, `format:check`, lint, typecheck
(37 files, zero diagnostics), build, all 28 existing Worker regressions and
all 10 PostgreSQL foundation checks passed. The database checks cover migration
repeatability/checksum history, DDL and data rollback, restricted runtime roles,
RLS denial, membership revocation, pooled and concurrent actor isolation, and
recovery after a terminated connection. Fixtures create and remove their own
loopback cluster; they do not connect to existing databases or use production
credentials.

The installed local binary reports PostgreSQL **17rc1**. This is bounded local
evidence, not acceptance of a production database version. At source `d148466`,
[Linux CI 50341753365](https://github.com/ch-risto/christaeloranta.fi/actions/runs/50341753365)
passed locked installation, formatting, lint, typecheck, build, 28 Worker tests
and all 10 database checks on PostgreSQL **16.16**. Deployment was skipped.
The first Linux attempt exposed a fixture startup dependency on the system
socket directory; the fixture now uses only loopback TCP. No Supabase/Hyperdrive/TLS or managed
login/MFA integration has been verified. Internal transaction actor fixtures
are not identity verification. Gate B remains open and phase 1B is incomplete.

## Private-document continuity preparation, 2026-12-18

The current documentation and ignore-rule changes were checked in an isolated
export of 123 tracked public files, without Git metadata, private documents,
real environment files or production credentials. Node 24.23.0/npm 11.21.3,
locked `npm ci`, formatting, lint, typecheck (33 files, zero diagnostics), build
and all 28 existing local Worker regressions passed. The build retained the
existing Shiki/CSP configuration warning; no application or CSP input changed.
No hosted CI, deployment or new external message was performed.

Specification v1.3 acceptance and the conditional local 1B authorization are
recorded. The encrypted independent document backup and separate-directory
recovery passed, including all 38 document hashes, the manifest and archive.
Local foundation implementation is now authorized; gates B/C remain open. Local website
regressions do not establish hosted foundation acceptance.

## Portfolio production cutover, 2026-12-18

The owner approved PR #5 head `c325a6c` against base `b0ff14c`. Merge `1a56d0d`
has exactly the approved source tree. Its [production run](https://github.com/ch-risto/christaeloranta.fi/actions/runs/50261316043)
passed formatting, lint, typecheck, build and regressions, then visibly waited
for the production environment's owner approval before deployment. Provider
read-back confirmed the active version and reviewed settings. The owner confirmed
that temporary production approval was closed after success.

The public www cutover passed 633 assertions over 71 anonymous GET requests:
four pages, 29 assets including all nine fonts and unchanged CV, CSP hashes,
security headers, canonical/Person data, sitemaps/robots and public indexing,
thank-you noindex, canonical redirects and query preservation, and private/build
input 404s. TLS hostname and trust verification passed. Fresh SSR and a unique
404 path had no Vercel origin headers or cache-hit evidence; the routing and
active-version evidence independently support Worker origin. A successful old
Vercel cached response alone was not treated as cutover proof.

The retained Vercel M1 alias kept its expected content hash. The existing apex
redirect retained path/query, other sampled services remained unchanged, test
Access still challenged anonymous requests and production source URLs stayed
disabled. No rollback was needed. No real contact message was sent by the agent.

The owner confirmed home/about/contact appearance, mobile navigation, accordion
and empty-form field errors without sending a message. This is bounded
owner-reported browser evidence, not comprehensive accessibility certification.
The owner reported no runtime errors and sampled CPU below the configured
limit in the production Worker. These are bounded provider metrics, not a load
or cold-start test. Phase 1A is complete. The owner also confirmed a successful
real contact-form test, email receipt and the final thank-you/reload check;
the agent sent no message.

The earlier dated sections below are historical evidence; their former approval
or deployment-waiting statements do not describe the current release.

## Accepted hosted test and production preparation, 2026-12-10

The owner accepted the protected deployment at `0e9412c`, its 24/24 CI tests,
162 hosted assertions, Access protection, two-way recovery exercise and approval
closure. The owner separately authorized and activated Workers Paid and approved
bounded runtime verification and concrete production preparation. The existing
application version passed a six-request SSR/404 sample with no runtime errors;
provider CPU was recorded per invocation. The owner applied a bounded Worker CPU
limit and the saved setting was verified. This does not certify future webshop
capacity or a cold-start distribution.

The prepared shared deployment job uses distinct targets and protected environments:
test only from the migration branch, production only from main, exact approved
SHA and approval marker, successful same-run CI and owner environment approval.
Only its final step receives the selected environment's credential. Production
has no public source URL or routing and has a bounded CPU limit. Invocation
request logs and traces are disabled; provider aggregate metrics remain available.
Both manifests passed Wrangler dry-run with only Static Assets.

In the isolated public-source copy, formatting, lint, typecheck (33 files, zero
diagnostics), build and 28/28 regressions passed. The existing locked installation
was reused; dependencies were not updated. Remote CI must belong to the new
reviewed preparation commit; the earlier deployment run is not its evidence.
No production deployment, merge or domain/integration change has occurred.

The historical results below retain their dates and scope.

## Protected application test, 2026-12-09

The owner separately approved source `0e9412c`. Its
[manual CI/deployment run](https://github.com/ch-risto/christaeloranta.fi/actions/runs/48361492831)
passed validation, including 24/24 regressions, and visibly waited for the protected
environment's owner approval before deploying. Application content remained behind
Worker-specific Access; sampled anonymous HTML/SSR/assets required authentication
and the disabled version URL returned 404.

Authenticated hosted checks passed 162 assertions across sanitized GET-only network
captures: four pages, headers/CSP hashes, canonical/JSON-LD, redirects and query
preservation, private/unknown 404s, images/CSS, all nine fonts, CV byte identity,
robots and sitemaps. Empty-form validation sent no message. Bounded desktop and
392 px mobile-emulation checks confirmed layout, menu navigation and keyboard
operation; this is not physical-device, cross-browser or comprehensive accessibility
certification. No new real contact message was sent.

Provider CPU/error/quota metrics were read for the deployed app. No runtime errors
were observed in the small sample, but adequate Free CPU margin for production
was not established. A real version rollback to the denying bootstrap and return
to the same application version passed: the bootstrap denied requests, restored
root/SSR pages returned 200, and anonymous Access protection remained in place.
Previews remained disabled and no custom domains or routes were added. The owner
closed temporary deployment approval and its disabled state was independently
verified. No additional application release was started.
Private evidence and the proposed cutover sequence stay outside public history.
Production remains on Vercel; no migration merge, routing or integration change.

The earlier sections below retain their original scope; their pending deployment
statements are superseded by this current record.

## Protected bootstrap checks, 2026-12-09

Read-only checks confirmed anonymous Access redirects on the root, SSR and
sampled asset paths. Dashboard inspection confirmed a single Worker-specific
All traffic policy restricted to the owner's exact email, a one-hour session,
disabled preview URLs and no custom domains or routes. After the owner signed in,
the actual hosted bootstrap returned 403 with no-store and noindex headers.
Application behavior remains unverified. No settings were saved,
application deployed or contact message sent. Account details and evidence remain
in the local private documentation.

The current public-source snapshot passed format:check, lint, typecheck (32 files,
zero diagnostics), build and 24/24 regressions again in the isolated copy on
Node 24.23.0/npm 11.21.3. All 122 public source files were compared against the
working tree. The existing locked installation was reused; npm ci was not rerun
in this continuation. These local checks do not certify hosted CPU or quotas.

## Protected-test workflow preparation, 2026-12-07

The owner accepted the local migration in PR #5 at `4665bf4` and authorized its
separate protected Free test. That commit's push and PR Linux CI were re-read and
both were successful. The following deployment-workflow changes require their
own source review and CI; the earlier runs do not certify them.

A new isolated public-source copy without `.env`, private documents or hosting
credentials passed normal `npm ci`, format:check, lint, typecheck (32 files, zero
diagnostics), build and all 24 tests on Node 24.23.0/npm 11.21.3. All nineteen
existing regressions remain; five new tests reject unsafe deployment manifests,
including new bindings/schedules, routes/account overrides, unexpected source or
asset paths and enabled source URLs. Workflow YAML parsing and a separate static
inspection confirmed the manual event, repository/branch/SHA gates, same-run CI
dependency, read-only permissions and final-step-only credential references.
This is source validation, not proof of remote environment protection.

The prepared test manifest passed Wrangler dry-run with only ASSETS and 39 static
files. No application deployment or hosted Access/CPU/rollback result is claimed.
The existing unused Shiki inline-style build warning remains; CSP was not weakened.
Account-specific setup and evidence stay private. The current Vercel site was
sampled read-only as the URL/canonical/HTTPS comparison baseline. Production
routing and integrations were unchanged; no form was submitted.

## Current release and local migration, 2026-12-06

M0 PR #2 and M1 PR #4 were explicitly approved, merged and released on the
existing Vercel site. M1 production at `b0ff14c` was Ready; its
[main Linux CI](https://github.com/ch-risto/christaeloranta.fi/actions/runs/47687678119)
passed. Four pages, 16 resource requests including nine fonts, CV byte identity,
robots/sitemaps, canonical/Person data, analytics removal, static/SSR CSP hashes
and general headers passed production HTTP checks. Only thank-you is noindex;
it remains excluded from the sitemap. The previous known-good deployment remained
available in the rollback dialog; no rollback was executed.

The owner reported no corrections after checking home/about appearance, mobile
layout/navigation, accordion appearance/opening, Finnish form errors, Tab/Enter,
a real test-message send and email receipt, a brief screen-reader test and a
second browser. These are owner-reported manual checks. Browser/reader identity
and comprehensive WCAG conformance were not established by that report. The agent
sent no new real message. Separate bounded production browser checks confirmed
form validation, skip-link focus, accordion keyboard operation and mobile navigation.

Phase 1A is a local portfolio migration based on that release. It uses Astro
7.4.14, Cloudflare adapter 14.4.10, Wrangler 4.171.0 and workerd 1.20261201.1,
with unchanged Node 24.23.0/npm 11.21.3. Normal locked installation, lint,
format:check, typecheck and build passed locally; Astro checked 30 files with
zero diagnostics. All nineteen regressions passed. Commit-specific Linux CI
is attached to the migration PR and must pass independently.

Nineteen regressions retain the thirteen M1 checks. Five contact-helper tests use
fictional fetch responses; the remaining fourteen exercise or inspect the actual
Cloudflare build and local workerd: four pages, inline/JSON-LD hashes, assets,
fonts/CV, SEO, form markup, native accordion, static/SSR/error headers, 404/private
paths, canonical redirects, test-host noindex, no unused service provisioning and
an explicit refusal to build this branch on Vercel. No generated handler is run
as a substitute Node server. No environment files or production credentials are
loaded by the runtime tests.

Normal `npm run dev` and `npm run preview` served home and SSR thank-you in local
workerd. A native Chrome fixture test covered HTTP failure, malformed JSON,
loading/disabled state, timeout, retained fields, explicit-success navigation,
and native no-JS POST followed by a local 303 and SSR thank-you. Reloading did
not resubmit. Five fictional POSTs stayed on loopback; the fixture's interception
is private instrumentation and is not shipped. JavaScript and device emulation
were restored. Unmodified built preview samples covered the existing typography,
backgrounds, mobile menu/navigation, native accordion keyboard behavior and
392/320 px reflow. This is bounded browser evidence, not cross-browser or full
accessibility certification for the migration.

The new dependency audit/triage is separate from the historical Vercel exception;
no forced overrides or vendor patches are used. Build-time optimization needs no
hosted Images service, and disabling sessions avoids automatic KV provisioning.
Only the Static Assets binding is present. A local deployment dry run packaged
the Worker without uploading it; no hosted deployment is claimed.

Official documentation establishes the static `_headers` versus SSR middleware
boundary. Local tests verify application responses, but cannot prove hosted
Access protection, TLS, routing, CPU quotas, account permissions, rollback or
external provider behavior. These remain the next approved hosted-test gate.
The migration is not merged or deployed; the released Vercel site remains live.

## Historical phase 0 and M0 records

The reports below retain their original scope, dates and limitations; earlier
approval statements are superseded by the current record above.

## Phase 0 and M0 pre-release history

Classification: public. 2026-12-06. Baseline commit: `13a2d5d`.

Checks used an isolated Git export without `.env`, private documents or linked
hosting credentials. Node 22.23.2, npm 10.9.8, Windows. No production mutations,
form submissions, deployments or real payments occurred.

| Check                                          | Result                                                        |
| ---------------------------------------------- | ------------------------------------------------------------- |
| Locked install with lifecycle scripts disabled | Passed; 579 packages                                          |
| npm run format:check, lint, typecheck, build   | Attempted; npm Windows shell wrapper failed with a path error |
| Direct installed ESLint                        | Passed                                                        |
| Direct installed Astro check                   | Passed; 25 files, zero errors/warnings/hints                  |
| Direct installed Astro build                   | Passed; local Vercel output and sitemap generated             |
| Direct baseline Prettier check                 | Failed; 16 pre-existing formatting deviations                 |
| Existing business tests                        | None found; no test script                                    |
| Public HTTP samples                            | Successful responses; did not execute browser JavaScript      |
| Desktop/mobile/browser accessibility           | Not run; browser access host unavailable                      |

Direct commands used the installed tools and unchanged project configuration:
`node node_modules/eslint/bin/eslint.js .`,
`node node_modules/astro/bin/astro.mjs check`,
`node node_modules/astro/bin/astro.mjs build` and
`node node_modules/prettier/bin/prettier.cjs --check .`.
They are not represented as successful npm-script wrapper runs or a remote CI run.
Dependency/security evidence and specific findings are retained privately.

All 21 new public Markdown files passed the installed Prettier check. Local
Markdown links passed validation and `git diff --check` reported no whitespace
errors. That documentation-stage change set contains documentation and ignore rules only;
application code, configuration, dependencies and lockfile were not changed.
No remote CI result is claimed. Research does not certify the unreleased webshop
or WCAG compliance.

The separately authorized Cloudflare experiment is recorded in its
[archived README](https://github.com/ch-risto/christaeloranta.fi/blob/f2f9ced/research/cloudflare-poc/README.md). Local workerd checks cover the
Astro build/SSR, nine existing routes and the bounded compatibility probes.
Provider HTTP fixtures are distinguished from real loopback PostgreSQL and
cryptographic checks. This is additional research evidence, not a hosted
integration, rollout or security certification. The earlier baseline report
above remains a record of the preceding documentation stage.

The final review also tested an updated toolchain in isolated copies and
investigated the Windows command-wrapper and formatter configuration behavior.
These are research candidates, not updates applied to the application. An
existing successful Linux CI run was inspected read-only; it does not certify
the new candidate. Current DNS was sampled read-only. Browser and production
HTTP limitations remain recorded privately. Hosted identity, payment, storage
and recovery checks remain explicit foundation/release gates.

The final unchanged-dependency export passed direct lint, typecheck and build.
Its full formatting check failed; the earlier baseline count above is historical.
The five public Markdown files changed in this final review passed a separate
formatting check. The updated isolated candidate passed normal locked install
and npm scripts after correcting its formatter setup and using a neutral path.

## M0 maintenance verification

Gate A was conditionally accepted by the owner on 2026-12-06. M0 implementation
is authorized; its acceptance, foundation verification and production release
remain separate. Historical phase-0 results above are not M0 test results.

The current M0 source passed a normal locked install in the project working tree
and an isolated public-source export, using Node 24.23.0/npm 11.21.3. The export
passed npm lint, format:check, typecheck (30 files, zero diagnostics) and build.
The Vercel output targets nodejs24.x. Ten local routes, 21 asset requests and the
actual generated fetch handler for the SSR page passed. No form was submitted.

Three prerendered pages retained visible text, canonical/SEO/schema data,
images and form fields compared with the earlier build. Six static resources,
including CV and sitemap files, were byte-identical. Expected generator-version
and icon symbol/title markup changes are excluded from the visible-text
comparison; screen-reader behavior and visual appearance remain unverified.
The browser access host was unavailable. The local handler harness does not
certify hosted Vercel routing or external form delivery.

Dependency findings and residual-risk review remain private. Generated output
was checked for private paths and known private literals; this heuristic does
not replace review. Global manager and shell settings were not changed. The
Linux CI result must belong to this maintenance revision; an older main run or
research-copy test is not a substitute. Exact revision evidence stays private
and the repository's commit checks identify the remote run.

Maintenance source revision `b4b4ff1` passed the new
[Linux CI run](https://github.com/ch-risto/christaeloranta.fi/actions/runs/47652967439):
version verification, normal locked install, formatting, lint, typecheck and
build all succeeded. This is current M0 evidence, not the historical main run.
The following documentation-only result record does not change application inputs.

## Final owner review of M0

The owner reported completing the visual review and confirmed that project-local
fnm selection and npm dev work normally. The agent then verified Node 24.23.0 /
npm 11.21.3 from the normal login shell's fnm installation. The installed project
version was present and the default remained unchanged. No reinstall, portable Node, PATH
override or global configuration change was used for these final checks.
Normal npm ci, lint, format:check, typecheck and build all passed in the project.
The visual review is owner-performed evidence, not an automated browser or WCAG test.

The full comparison with main includes the earlier public governance and approval
documents. The optional local Cloudflare experiment is retained in research
history and excluded from the final release tree; application formatting remains
mechanical. Private requirements, evidence and local archives remain untracked.
M0 technical acceptance follows the owner's stated final-check condition;
merge, production release and foundation implementation are not authorized.
The latest reviewed commit's CI is identified on the pull request.

# Implementation status

Classification: public. Updated 2026-12-18. Portfolio release: `1a56d0d`.

| Work                                      | Status                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| Phase 0                                   | Closed; owner review completed                                                             |
| Gate A: architecture and complete plan    | Conditionally accepted on 2026-12-06                                                       |
| M0 toolchain maintenance                  | PR #2 released and verified at `7a839a5`                                                   |
| M1 site maintenance                       | PR #4 released and verified at `b0ff14c`; retained on Vercel                               |
| 1A existing-site Cloudflare migration     | Complete; public production verified on 2026-12-18                                         |
| Gate B: technical foundation              | Open; the portfolio release does not accept webshop integrations                           |
| Gate C: complete-scope production release | Open; not approved                                                                         |
| Phase 1B webshop foundation               | Local identity/access and integration foundations implemented; hosted verification pending |
| Private documentation continuity          | Encrypted independent backup and all 38 documents restored/verified on 2026-12-18          |
| Services and subscriptions                | Previously approved Workers Paid; no new services activated                                |

On 2026-12-18 the owner approved PR #5 head `c325a6c` against base `b0ff14c`,
its merge commit, the reversible Vercel build pause, production publication and
only the www Custom Domain cutover. The merge produced `1a56d0d`, whose tree
matches the approved head. The [manual production run](https://github.com/ch-risto/christaeloranta.fi/actions/runs/50261316043)
passed formatting, lint, typecheck, build and regressions, visibly waited for
protected-environment owner approval, and then deployed that exact source.

The www portfolio now runs on Workers. The active version and approved runtime
settings were read back from the provider. Temporary production approval was
closed and confirmed by the owner; test approval remains closed. The separate
test retains Access, and production source/preview URLs remain disabled.

Public verification passed 633 assertions over 71 anonymous GETs: four pages,
29 assets including nine fonts and unchanged CV, CSP hashes and security headers,
canonical/JSON-LD/sitemaps/robots, redirects and private/unknown 404s. Fresh SSR
and unique 404 responses support Worker origin independently of old Vercel cache
hits. TLS trust and hostname verification passed. The owner confirmed appearance,
mobile navigation, accordion and empty-form validation without sending a message.
Owner-reported production metrics showed no runtime errors and sampled CPU
below the configured limit. Phase 1A is complete. See [verification](test-report.md).

Vercel automatic builds are paused. M1 and its domain attachments remain available
for recovery for at least the first week and thereafter until separately approved
for removal. The apex still uses its existing Vercel redirect, preserving path and
query. Other DNS records, subdomains and services remain unchanged. A future apex
redirect migration is a separate small task; Vercel must not be deleted meanwhile.

The production application preserves the current design, browser Web3Forms and native POST
fallback, build-time images, SEO and progressive enhancement. It adds no commerce,
identity, database, payment, email or background-job integration. Sessions and
remote bindings are disabled; only Static Assets are bound.

A short owner maintenance guide and account-specific evidence are maintained
privately. The owner also completed the real contact-message delivery test and
confirmed receipt. Future publication still requires exact source approval,
same-run CI and protected
environment approval; a routine merge does not publish to Workers.

Before any broader implementation, independently back up the private specification
and documents with encryption and prove recovery. Ignored files are not backups.
Private repository creation and new services require separate approval. Phase 1B
includes the separately scoped shared-email decision; browser Web3Forms stays
until that decision. Specification v1.3 was accepted on 2026-12-18. The same
instruction authorizes local phase 1B once the backup/recovery prerequisite
passes, without another general start approval. The owner selected the backup
destination and supplied the password locally. The independent encrypted copy,
separate restore, all 38 document hashes, manifest and archive were verified on
2026-12-18. The owner accepted the first database increment as the development basis
and authorized the remaining local 1B work without repeated increment approvals.
Hosted service activation, integration tests, merge and
deployment retain their separate approval boundaries. Gate B remains open.

The first local database increment provides checksum-checked transactional
migrations, an internal transaction boundary, a restricted runtime role and
RLS-protected membership/audit tables. Its 10 real PostgreSQL checks and the
28 existing local Worker regressions passed, alongside formatting, lint,
typecheck and build. The local binary is 17rc1; source `d148466` also passed
[Linux CI](https://github.com/ch-risto/christaeloranta.fi/actions/runs/50341753365)
including PostgreSQL 16.16, with deployment skipped. All hosted integration
gates remain unverified.

The next local increment adds the official managed Auth SDK, signed AAL2/TOTP
identity checks, live provider/application sessions, revocation and resource-scoped
access. It also adds a durable inbox/outbox, bounded background processing,
test-only Stripe/email adapters, private media authorization and image-processing
checks, aggregate health, and a fictional database/media recovery exercise.
The combined Astro Worker keeps these integrations disabled without explicit
protected-test configuration. No hosted binding or schedule has been added.
Local verification and its limits are recorded in [the test report](test-report.md).
Concrete external activation needs are grouped in the existing private deployment
document. Dependent functional stages wait for gate B; local results do not close it.

The bounded shared-email assessment is recorded privately. It recommends a
future common sender after the email/abuse/delivery gates; browser Web3Forms
remains active. The local foundation is reviewable in
[draft PR #9](https://github.com/ch-risto/christaeloranta.fi/pull/9).

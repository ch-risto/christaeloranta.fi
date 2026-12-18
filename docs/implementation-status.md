# Implementation status

Classification: public. Updated 2026-12-18. Portfolio release: `1a56d0d`.

| Work                                      | Status                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| Phase 0                                   | Closed; owner review completed                                              |
| Gate A: architecture and complete plan    | Conditionally accepted on 2026-12-06                                        |
| M0 toolchain maintenance                  | PR #2 released and verified at `7a839a5`                                    |
| M1 site maintenance                       | PR #4 released and verified at `b0ff14c`; retained on Vercel                |
| 1A existing-site Cloudflare migration     | Complete; public production verified on 2026-12-18                          |
| Gate B: technical foundation              | Open; the portfolio release does not accept webshop integrations            |
| Gate C: complete-scope production release | Open; not approved                                                          |
| Phase 1B webshop foundation               | Not started or authorized                                                   |
| Private documentation continuity          | Independent encrypted backup and recovery test required before broader work |
| Services and subscriptions                | Previously approved Workers Paid; no new services activated                 |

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

The application preserves the current design, browser Web3Forms and native POST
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
until that decision. The approved webshop specification is unchanged.

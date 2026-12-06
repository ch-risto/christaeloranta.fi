# Implementation status

Classification: public. Updated 2026-12-06. Migration base: `b0ff14c`.

| Work                                      | Status                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------- |
| Phase 0                                   | Closed; owner review completed                                            |
| Gate A: architecture and complete plan    | Conditionally accepted by owner on 2026-12-06                             |
| M0 toolchain maintenance                  | PR #2 approved, merged and Vercel production verified at `7a839a5`        |
| M1 site maintenance                       | PR #4 approved, merged and Vercel production verified at `b0ff14c`        |
| 1A existing-site Cloudflare migration     | Local implementation and regression checks; separate PR, no hosted deploy |
| Gate B: technical foundation              | Open; hosted runtime and integration verification required                |
| Gate C: complete-scope production release | Not approved                                                              |
| Private documentation repository          | Principle accepted; creation and access not authorized                    |
| Services and paid subscriptions           | Separate activation approval required                                     |

M1 preserves the existing design, removes analytics, improves browser-based
Web3Forms and its native POST fallback, adds security headers, native accordion
controls, a skip link and thank-you noindex. The owner reported no corrections
after visual, mobile/navigation, keyboard, form-error, message-delivery, brief
screen-reader and second-browser checks. These are owner-reported manual checks,
not an automated accessibility certification. Production pages, resources, SEO,
headers and sampled browser behavior were independently checked after release.

The owner authorized local phase 1A only after that release was verified. The
migration replaces the Vercel adapter with the maintained Cloudflare adapter,
keeps Node 24.23.0/npm 11.21.3 and the existing pages/components, and serves
prerendered assets plus the SSR thank-you page in local workerd. No webshop
integration or business logic is added. Sessions and remote bindings are disabled;
existing images are optimized at build time without an Images binding.

Nineteen regressions retain all thirteen M1 checks and add actual workerd asset,
header, error/redirect, test-host noindex and deployment-configuration coverage.
The new dependency audit and its private triage are independent of the former
Vercel exception. See [verification](test-report.md) for actual results and limits.

Current production remains the released Vercel M1 deployment. Migration branch
previews on Vercel intentionally fail before producing output for the wrong host;
the existing integrations and production deployment are unchanged. CI validates
the Cloudflare build without deployment credentials or a deploy step.

The next decision is a separately approved protected Cloudflare test deployment,
including its account permissions and access protection. Local checks do not
prove hosted TLS, Access, quotas or provider behavior. Do not merge this branch
or change production routing from this task. Gate A stays conditional; B/C stay open.

Phase 1B remains unstarted. It includes a bounded decision on sharing the webshop's
planned email integration with the contact form. Same-origin sending, server
validation, abuse limits, privacy and accessible error states must be resolved
before any sender replacement. No new service is activated by that planning item.

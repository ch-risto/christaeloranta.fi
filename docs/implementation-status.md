# Implementation status

Classification: public. Updated 2026-12-10. Migration base: `b0ff14c`.

| Work                                      | Status                                                              |
| ----------------------------------------- | ------------------------------------------------------------------- |
| Phase 0                                   | Closed; owner review completed                                      |
| Gate A: architecture and complete plan    | Conditionally accepted by owner on 2026-12-06                       |
| M0 toolchain maintenance                  | PR #2 approved, merged and Vercel production verified at `7a839a5`  |
| M1 site maintenance                       | PR #4 approved, merged and Vercel production verified at `b0ff14c`  |
| 1A existing-site Cloudflare migration     | Protected test accepted; Paid runtime verified; cutover preparation |
| Gate B: technical foundation              | Open; hosted runtime and integration verification required          |
| Gate C: complete-scope production release | Not approved                                                        |
| Private documentation repository          | Principle accepted; creation and access not authorized              |
| Services and paid subscriptions           | Workers Paid authorized; other services need separate approval      |

On 2026-12-10 the owner accepted the completed protected test and separately
authorized Workers Paid, bounded runtime checks and concrete production
preparation. Paid was activated by the owner and verified. Per-invocation SSR/404
checks passed without runtime errors; the earlier Free assessment remains
historical evidence. A shared production/test deployment job is prepared and
local checks pass. Production environment/resource readiness, routing and Vercel
configuration must be verified before requesting the separate cutover approval.
Phase 1A remains incomplete until the public rollout is verified.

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

Twenty-eight regressions retain all nineteen initial migration checks, including
the thirteen M1 checks and actual workerd asset/header/error/redirect/noindex
coverage. Five checks reject unsafe test-deployment manifests; four more cover
production isolation, runtime limits, unreviewed configuration and target selection.
The new dependency audit and its private triage are independent of the former
Vercel exception. See [verification](test-report.md) for actual results and limits.

Current production remains the released Vercel M1 deployment. Migration branch
previews on Vercel intentionally fail before producing output for the wrong host;
the existing integrations and production deployment are unchanged. CI validates
the Cloudflare build without deployment credentials. The migration workflow now
also defines a manual test-deploy job, guarded by exact source approval and a
protected environment. Push and PR runs cannot execute it; environment protection
and Access must be verified before enabling its approval marker.

On 2026-12-07 the owner approved the local implementation at `4665bf4` and the
separate protected Workers Free test. The owner reported bootstrap publication;
read-only hosted checks on 2026-12-09 confirmed anonymous Access redirects and
the intended Worker-specific policy, disabled previews and absence of custom
domains/routes. The owner signed in and the hosted bootstrap's denying response
and no-store/noindex headers were verified. The owner separately approved source
`0e9412c`. Its manual deployment passed same-run CI, visibly waited at the protected
environment and succeeded after owner approval. Hosted page/resource/header/SEO
checks and bounded browser regressions passed. Provider CPU and quota evidence
was collected; adequate Free CPU margin for production remains unproven. Version
rollback to the denying bootstrap and restoration of the same application version
passed, including authenticated page/SSR checks and anonymous Access protection.
The owner closed temporary deployment approval; the disabled marker was independently
verified. The protected test remains available without authorizing another release.
The private cutover sequence is prepared for separate review. Account/credential
steps remain owner-performed or individually approved. Do not merge this branch
or change production routing from this task. Gate A stays conditional; B/C stay open.

Phase 1B remains unstarted. It includes a bounded decision on sharing the webshop's
planned email integration with the contact form. Same-origin sending, server
validation, abuse limits, privacy and accessible error states must be resolved
before any sender replacement. No new service is activated by that planning item.

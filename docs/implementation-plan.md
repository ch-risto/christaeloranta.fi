# Implementation gates

Classification: public. Full plan conditionally accepted, 2026-12-06.

The complete implementation plan and requirements are private. This public
outline records the review process and does not replace the approved scope.

| Stage                     | Gate                                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 0 Research                | Closed after conditional owner acceptance of gate A on 2026-12-06                                                |
| 1 Foundation              | Approved architecture; verified runtime, managed identity, data access, environments and test infrastructure     |
| 2 Public content          | Preserve website identity, server rendering and accessible interfaces                                            |
| 3–8 Functional increments | Small reviewable changes, business-critical consistency/authorization tests and private traceability             |
| 9 Release readiness       | Complete agreed scope, integration/security/accessibility review, restore drill and explicit production approval |

Dependency order and detailed acceptance criteria are recorded in the internal
plan. A later stage's safety prerequisites must exist before dependent operations
are enabled. No real payment flow is published as a partial demo.

Every increment updates status, ADRs, traceability, actual test evidence and the
next concrete task. M0 and M1 were separately released; foundation acceptance and
the Cloudflare rollout remain separate approvals.

The final review distinguishes gate A (conditional architecture and plan), gate B
(verified technical foundation in an approved test environment) and gate C
(complete agreed scope and explicit production release). A separately reviewed
maintenance change precedes webshop foundation work. Local experiments and
provider fixtures do not satisfy hosted integration gates. Interface prototypes
are reviewed before their corresponding implementation increment; every interface
does not need final design approval before foundation work.

## Current maintenance sequence

On 2026-12-10 the owner accepted the completed protected 1A hosted test and
authorized Workers Paid, bounded runtime checks and concrete production
preparation. A shared pipeline and separate production target/environment are
prepared before the owner reviews the exact cutover package. Main merge, Vercel
autodeploy changes, production deployment and domain attachment require that
later explicit approval. Phase 1A closes only after the public rollout passes;
phase 1B remains unstarted. Earlier setup instructions below retain their dates.

M0 was owner-approved, merged and verified on the existing Vercel production
site. M1 PR #4 was separately approved and released at `b0ff14c` after owner
manual review and release checks. The owner accepted local phase 1A in PR #5 at
`4665bf4` on 2026-12-07 and authorized the separate protected Free test. Follow the
private guide: denying bootstrap, verified Worker-specific Access, owner-reviewed
deployment environment and exact source approval before application publication.
Verify hosted behavior, resource limits and a test-Worker rollback, then prepare a
reviewable production cutover plan and stop. Account and credential actions are
owner-performed or individually approved. Migration merge, other services and
production routing need separate approval.

Phase 1B webshop foundation remains unstarted. Its scope includes a bounded
decision on whether the contact form can share the planned Resend integration.
Retain browser Web3Forms during 1A. Any future replacement needs server validation,
request limits, abuse protection, privacy review and accessible failure handling;
this decision item does not authorize changing the sender. Then come gate B and
the agreed webshop increments.

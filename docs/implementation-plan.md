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
next concrete task. M0 implementation is authorized; foundation acceptance and production release remain separate.

The final review distinguishes gate A (conditional architecture and plan), gate B
(verified technical foundation in an approved test environment) and gate C
(complete agreed scope and explicit production release). A separately reviewed
maintenance change precedes webshop foundation work. Local experiments and
provider fixtures do not satisfy hosted integration gates. Interface prototypes
are reviewed before their corresponding implementation increment; every interface
does not need final design approval before foundation work.

## Current maintenance sequence

M0 was owner-approved, merged and verified on the existing Vercel production
site. M1 existing-site maintenance is authorized as a separate PR, followed by
owner review and an explicit release decision. Next come 1A existing-site
Cloudflare migration, 1B webshop foundation, gate B, then webshop increments.
M1 authorization does not start either foundation stage or approve its services.

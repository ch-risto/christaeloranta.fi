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
next concrete task. M0, M1 and the portfolio Cloudflare rollout were separately
approved and released; technical-foundation acceptance remains a distinct gate.

The final review distinguishes gate A (conditional architecture and plan), gate B
(verified technical foundation in an approved test environment) and gate C
(complete agreed scope and explicit production release). A separately reviewed
maintenance change precedes webshop foundation work. Local experiments and
provider fixtures do not satisfy hosted integration gates. Interface prototypes
are reviewed before their corresponding implementation increment; every interface
does not need final design approval before foundation work.

## Current maintenance sequence

M0 and M1 were separately released on Vercel. The protected 1A test, Access and
two-way version recovery were accepted before production, followed by separately
approved Workers Paid and bounded runtime verification.

On 2026-12-18 the owner approved PR #5 and the reviewed portfolio cutover.
Vercel builds were paused before merge; release `1a56d0d` passed same-run CI and
protected-environment owner approval before publishing. Only www was attached
to the production Worker. Public HTTP/TLS and owner browser checks passed;
provider runtime review passed. Phase 1A is complete.
Vercel M1 and its domain attachments remain the return path, and the apex retains
its Vercel redirect. A later apex migration is a separate small task.

Account and credential actions remain owner-performed or individually approved.
Independent encrypted private-document backup and a recovery test are required
before broader implementation. Private repository creation, new services and
future production changes need their own approval.

The owner authorized local phase 1B on 2026-12-18 after verified encrypted
private-document backup and recovery. Both passed on 2026-12-18; no
further general start approval is needed. Specification v1.3
is accepted; the approved architecture and stage order remain in effect.
Hosted tests, service activation and releases retain their separate approvals.
Local phase 1B has started with the database foundation. Its scope includes a bounded
decision on whether the contact form can share the planned Resend integration.
Retain browser Web3Forms during 1A. Any future replacement needs server validation,
request limits, abuse protection, privacy review and accessible failure handling;
this decision item does not authorize changing the sender. Then come gate B and
the agreed webshop increments.

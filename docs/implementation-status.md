# Implementation status

Classification: public. Updated 2026-12-06. M1 base: `7a839a5`.

| Work                                      | Status                                                                     |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| Phase 0                                   | Closed; owner review completed                                             |
| Gate A: architecture and complete plan    | Conditionally accepted by owner on 2026-12-06                              |
| M0 toolchain maintenance                  | Owner-approved PR #2 merged and Vercel production verified at `7a839a5`    |
| M1 site maintenance                       | Implemented on its own branch; review and release approval remain separate |
| Gate B: technical foundation              | Open; real target-runtime and hosted tests required                        |
| Gate C: complete-scope production release | Not approved                                                               |
| Private documentation repository          | Principle accepted; creation and access not authorized                     |
| Services and paid subscriptions           | Separate activation approval required                                      |

M0 preserves Vercel hosting and the existing website. It updates supported
dependencies, project Node/npm pins, formatter discovery, generated-output
exclusions and dependency/CI maintenance. It does not implement webshop features,
activate services or change DNS. Its separately approved production release is complete.

The authoritative specification remains unchanged. Full accepted scope,
conditions and evidence stay private. The historical compatibility experiment
uses fixtures and a local emulator; it does not prove hosted identity, payments,
private media or restoration. Current M0 verification results and remaining
checks are recorded in [the test report](test-report.md).

The normal fnm environment passed the final local checks with Node 24.23.0 and
npm 11.21.3; its default version stayed unchanged. The owner performed the visual
review. This is separate from automated browser or accessibility verification.
The complete main diff is reviewed; historical PoC source stays on its research
commit rather than in the release tree. Exact CI results are attached to the PR.

M1 existing-site maintenance is implemented on its own branch for PR review.
It covers analytics removal, contact-form improvements, headers, accessibility
and thank-you indexing. By the owner's explicit scope decision, Web3Forms stays
browser-based. Same-origin POST, application-side server validation and durable
abuse limits are deferred to a separate sender decision. Browser checks are
usability controls; they do not enforce server limits. No paid service or
replacement sender is activated. M1 stops at PR review.

After its separate release approval, the planned order is phase 1A existing-site
Cloudflare migration, phase 1B webshop foundation, gate B and functional increments.
Neither migration nor webshop implementation is authorized by this task. Every
later interface increment includes an owner prototype/design review.

# Implementation status

Classification: public. Updated 2026-12-06. M0 base: `43e9b8e`.

| Work                                      | Status                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Phase 0                                   | Closed; owner review completed                                                                         |
| Gate A: architecture and complete plan    | Conditionally accepted by owner on 2026-12-06                                                          |
| M0 toolchain maintenance                  | Technically accepted under the owner's final-check conditions; merge/release approval remains separate |
| Gate B: technical foundation              | Open; real target-runtime and hosted tests required                                                    |
| Gate C: complete-scope production release | Not approved                                                                                           |
| Private documentation repository          | Principle accepted; creation and access not authorized                                                 |
| Services and paid subscriptions           | Separate activation approval required                                                                  |

M0 preserves Vercel hosting and the existing website. It updates supported
dependencies, project Node/npm pins, formatter discovery, generated-output
exclusions and dependency/CI maintenance. It does not implement webshop features,
activate services, change DNS or deploy production.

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

The next existing-site privacy, contact-form and accessibility maintenance scope
is prepared privately, not implemented. Foundation implementation is not
authorized by this task. Every later interface
increment includes an owner prototype/design review. No merge into main or
production release follows automatically from architecture or M0 approval.

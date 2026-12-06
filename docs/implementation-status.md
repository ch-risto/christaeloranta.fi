# Implementation status

Classification: public. Updated 2026-12-06. M0 base: `43e9b8e`.

| Work                                      | Status                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| Phase 0                                   | Closed; owner review completed                                              |
| Gate A: architecture and complete plan    | Conditionally accepted by owner on 2026-12-06                               |
| M0 toolchain maintenance                  | Implemented; Windows and maintenance Linux checks passed; owner review open |
| Gate B: technical foundation              | Open; real target-runtime and hosted tests required                         |
| Gate C: complete-scope production release | Not approved                                                                |
| Private documentation repository          | Principle accepted; creation and access not authorized                      |
| Services and paid subscriptions           | Separate activation approval required                                       |

M0 preserves Vercel hosting and the existing website. It updates supported
dependencies, project Node/npm pins, formatter discovery, generated-output
exclusions and dependency/CI maintenance. It does not implement webshop features,
activate services, change DNS or deploy production.

The authoritative specification remains unchanged. Full accepted scope,
conditions and evidence stay private. The historical compatibility experiment
uses fixtures and a local emulator; it does not prove hosted identity, payments,
private media or restoration. Current M0 verification results and remaining
checks are recorded in [the test report](test-report.md).

M0 must be reviewed before foundation implementation. Every later interface
increment includes an owner prototype/design review. No merge into main or
production release follows automatically from architecture or M0 approval.

# Project documentation

Classification: public. Updated 2026-12-18.

Gate A was conditionally accepted by the owner on 2026-12-06, including the full
implementation plan. Phase 0 is closed. M0 was approved, merged and verified on
the existing Vercel production site. M1 was separately approved, released and
verified. The owner accepted local phase 1A in PR #5 at `4665bf4` and authorized
its separate protected Free test deployment on 2026-12-07. The exact updated
source was separately approved and deployed to the protected test on 2026-12-09.
The owner accepted the protected deployment, hosted regressions, Access and version
recovery on 2026-12-10, then authorized Workers Paid and concrete preparation.
On 2026-12-18 the owner separately approved PR #5's merge and the portfolio
production cutover. The www site now runs on Workers at release `1a56d0d`;
public HTTP/TLS, owner browser checks and provider runtime review passed.
Phase 1A is complete. Vercel M1 remains the return path and handles
the unchanged apex redirect. Local phase 1B was authorized on 2026-12-18,
conditional on verified encrypted private-document backup and recovery. Both
passed on 2026-12-18. The first local database increment was accepted as the
development basis; local identity, access and integration foundations are now
under verification in draft PR #9. Foundation
acceptance (gate B), other service activation, paid subscriptions and production
release (gate C) remain separate approvals. The earlier local
[compatibility experiment](https://github.com/ch-risto/christaeloranta.fi/blob/f2f9ced/research/cloudflare-poc/README.md)
is retained in its research commit, outside the M0 release tree. It is not a
deployed foundation.

| Document                                                    | Purpose                                          |
| ----------------------------------------------------------- | ------------------------------------------------ |
| [Implementation status](implementation-status.md)           | Current gate, verification and next action       |
| [Architecture](architecture.md)                             | Public technical overview                        |
| [Implementation plan](implementation-plan.md)               | Public stage gates                               |
| [Traceability](requirements-traceability.md)                | How requirements and tests are tracked privately |
| [Architecture decisions](adr/README.md)                     | Proposal and acceptance protocol                 |
| [Provider research](architecture/provider-comparison.md)    | Research scope and access boundary               |
| [References](references.md)                                 | Public reference-study method                    |
| [Test report](test-report.md)                               | Sanitized local verification                     |
| [Security principles](security-threat-model.md)             | Public trust boundaries                          |
| [Compliance](compliance-checklist.md)                       | Release review responsibilities                  |
| [Deployment](deployment.md)                                 | Approval gates and environment separation        |
| [Operations](operations-runbook.md)                         | Public operational principles                    |
| [Owner guide](owner-guide.md)                               | Review and continuation                          |
| [Information classification](information-classification.md) | Publication and private access rules             |
| [Existing AI accessibility notes](ai-accessibility.md)      | Previous website research                        |

The authoritative, owner-approved specification is currently the local ignored
`../atelier-spec.md`, version 1.3 approved on 2026-12-18. Its checksum and approval
evidence are maintained privately. The older local
`../ateljee-codex-toteutusmaarittely.md` is also private. Neither file belongs in
this public repository. Existing approved business requirements remain authoritative.

Full research, diagrams, decisions to review, evidence, traceability and internal
plans are local under `private/`, beginning with `private/README.md`. That path is
ignored, contains no application source, and is not included in website assets.
Cloud agents must obtain the specification and internal documents through an
owner-approved private channel; cloning this repository does not provide them.

The owner approves permanent private storage. These local documents remain
working copies; an independent encrypted snapshot and recovery were verified on
2026-12-18. Maintain that backup separately from the checkout. Do not move
them into `public/`, bundle them, or paste them into public issues or pull requests.
The maintainer updates both public status and the private evidence after each stage.

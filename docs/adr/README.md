# Architecture decision records

Classification: public. Updated 2026-12-18.

The owner conditionally accepted gate A on 2026-12-06: the architecture and full
implementation plan. The private ADRs record the exact accepted principles,
conditions and remaining implementation details. This is not acceptance of
hosted integrations, provider contracts, subscriptions or production release.
M0 and M1 maintenance were separately released. Local phase 1A at `4665bf4` was
accepted on 2026-12-07; a separate protected Free test, including Worker-specific
Access as a bounded exception, was authorized. The owner accepted the hosted test
and recovery results on 2026-12-10 and separately authorized Workers Paid and
concrete preparation. On 2026-12-18 the owner separately approved PR #5's merge
and the portfolio production cutover. Release `1a56d0d` now serves www on Workers;
public HTTP/TLS, owner browser checks and provider runtime review passed.
Phase 1A is complete. The private ADR records approval, evidence and recovery scope.
Specification v1.3 and local phase 1B were approved on 2026-12-18, conditional
on independent encrypted private-document backup and a successful recovery test.
That prerequisite passed on 2026-12-18. Local 1B is in progress; gates B/C remain open.
Hosted tests, service activation and releases need separate approvals.

Record the approval date, scope, conditions and supporting evidence. Mark only
decisions actually accepted by the owner as accepted; retain proposed status for
unapproved details. Record replacements and consequences without rewriting history.
Publish only reviewed technical decisions without private requirements,
commercial details or sensitive security findings.

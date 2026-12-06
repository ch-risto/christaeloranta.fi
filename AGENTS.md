# Project instructions

## Project context

This repository contains my personal website,
christaeloranta.fi, and its Atelier webshop.

## Source of truth

- atelier-spec.md: owner-approved private webshop requirements (local, ignored)
- docs/architecture.md: public architecture overview and approval status
- docs/implementation-status.md: implementation progress
- docs/adr/: architectural decision records

Read the relevant documentation before making changes.
Do not silently deviate from approved requirements.
If the private specification is unavailable, request secure access before webshop
implementation; do not reconstruct requirements from public summaries.
Read docs/README.md for the documentation map and classification.

## Current approval gate

On 2026-12-06 the owner conditionally accepted gate A: the architecture and full
implementation plan. Phase 0 is closed. M0 maintenance is explicitly authorized
as a separate reviewable change, preserving the current Vercel hosting.
M0 was technically accepted under the owner's final-check conditions on
2026-12-06. Merge and production release remain unapproved. Phase 1 must not
start from that acceptance alone; the current task stops at merge readiness.
Gate B requires actual foundation verification.
Gate C, service activation, every new paid service, production changes, DNS and
merging into main still require their respective explicit owner approval.

Separately authorized compatibility and dependency experiments may run only in
isolated research copies without production credentials. They do not change the
application's dependency manifest, lockfile, runtime or deployment configuration;
the separately approved M0 change may update the application's toolchain.
Keep three approvals distinct: A, conditional architecture and plan; B, verified
technical foundation in an approved test environment; C, complete-scope production
release. M0 technical acceptance is not merge or release approval.

## Public repository and private material

This repository is public. Keep full requirements, internal plans, cost models,
sensitive security findings and operational details out of public Git history,
PRs, issues, logs, artifacts and preview deployments. Local internal drafts live
under ignored docs/private/ until the owner approves permanent private storage.
Ignored files are not backups and are unavailable to cloud clones by default.
Never change repository visibility, move private material to an external service,
rewrite Git history, force-push or change licensing without explicit approval.
Before publishing, review the exact file list and diff for private content,
credentials, customer data and unsafe artifacts. Never use git add . blindly.

## Development principles

- Preserve the existing website and visual identity.
- Prefer simple, maintainable solutions.
- Reuse existing code and mature libraries.
- Minimize infrastructure and dependency complexity.
- Never implement custom password management.
- Prioritize security, accessibility and privacy.
- Consider SEO, GEO and progressive enhancement.
- Avoid unnecessary abstractions and overengineering.
- Do not introduce paid services without approval.
- Do not change global Node/npm/fnm, PATH or shell settings without approval.

## Workflow

- Work in small, reviewable increments.
- Use a separate development branch; never merge into main without approval.
- Follow the approved implementation plan.
- Add tests for business-critical functionality.
- Run lint, typecheck and build before completion.
- Run format:check and relevant existing tests; report actual results and limits.
- Run research checks in an isolated copy without .env or production credentials.
- Update relevant documentation after changes.
- Record unresolved issues and technical decisions.
- Never expose secrets or customer data.
- Never modify production without explicit approval.

## Guiding principle

Automate commerce, not creativity.

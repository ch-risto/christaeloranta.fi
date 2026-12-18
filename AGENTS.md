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

Gate A and the complete plan were conditionally accepted on 2026-12-06; phase 0
is closed. M0 PR #2 and M1 PR #4 were separately approved, released and verified
on Vercel, at `7a839a5` and `b0ff14c` respectively.

The owner separately approved local phase 1A, its protected Workers test, Access,
hosted regressions and two-way version recovery. Workers Paid and concrete
production preparation were separately approved on 2026-12-10.

On 2026-12-18 the owner approved PR #5 head `c325a6c` against base `b0ff14c`,
Vercel's reversible automatic-build pause, a merge commit, same-run CI and owner
production-environment approval, then only the www Worker Custom Domain cutover.
PR #5 was merged as `1a56d0d`, whose tree matches the approved head. The www site
now runs on Workers. Public HTTP/TLS, owner browser checks and provider runtime
review passed; phase 1A is complete. Temporary production approval is closed.
Source/preview URLs remain disabled, and the separate test
retains Worker-specific Access and its closed deployment approval.

Vercel M1 and its domain attachments remain the return path for at least one
week and afterwards until a separate removal decision. Vercel automatic builds
remain paused while main targets Workers. The apex retains its existing Vercel
redirect; moving it later is a separate small task. Preserve every other DNS
record, subdomain, integration and service. Follow the private release-specific
recovery procedure for essential regressions; a Worker version rollback alone
does not restore Vercel routing.

Gate B (verified technical foundation) and gate C (complete webshop release)
remain open. On 2026-12-18 the owner accepted specification v1.3 and authorized
local phase 1B after independent encrypted private-document backup and a
successful recovery test. Both were verified on 2026-12-18; local 1B is now
authorized and in progress, without further general start approval. Dependent functional webshop
increments wait for gate B acceptance; hosted tests and releases need their
separate approvals.
The owner accepted the first local 1B database increment as the development
basis and explicitly authorized continued local identity/MFA, resource access
and the remaining independent 1B foundations. Continue these without local
increment approval pauses; group external activation needs and costs for review.
Do not create a private repository, activate new services, remove Vercel projects,
change the approved webshop requirements or make further production/account changes
without the required separate approval. Account, contract, payment, MFA,
API-token and secret operations are owner-performed or individually approved.
Keep browser-based Web3Forms; assess a shared email sender in 1B before changing it.

Research uses isolated copies without production credentials. Keep architecture,
foundation acceptance and release approvals distinct. Preserve the existing
website and do not send real contact messages without explicit approval.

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

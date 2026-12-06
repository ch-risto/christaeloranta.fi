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

On 2026-12-06 the owner conditionally accepted gate A and the complete plan.
Phase 0 is closed. The owner separately approved M0 PR #2, its merge and the
existing Vercel production release. M0 was released and verified at `7a839a5`.
The owner separately approved M1 PR #4 and its Vercel release. M1 was released
and verified at `b0ff14c`; the owner reported no corrections in manual review.
The dependent phase 1A authorization is now active: implement and test the
existing portfolio locally on `migration/cloudflare-workers`, prepare its own
reviewable PR and protected hosted-test instructions, then stop.

Gate B (verified technical foundation) and gate C (complete webshop release)
remain open. Phase 1B webshop foundation and functional increments are not
authorized. Do not merge the migration branch, create a Worker/account, publish
to Cloudflare, connect Git integrations, set credentials, change DNS/custom
domains/routes or existing Vercel integrations, or activate services/subscriptions.
Private-document repository creation and repository settings remain outside scope.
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

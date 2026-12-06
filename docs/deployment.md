# Deployment approval

Classification: public. 2026-12-06.

No deployment, DNS, hosting migration or external service activation is authorized
by a research PR. Production requires explicit owner approval after the complete
agreed release gates pass.

Local/CI, preview/staging and production use separate credentials and data.
Untrusted pull requests must not access production secrets or customer data.
Preview deployments cannot accept live payments or publish private documents.
Migrations require reviewed recovery steps and verified backups before destructive
operations. Do not assume an application rollback safely rolls back new data.

Account-specific deployment procedures will be finalized privately after the
architecture is accepted; see [implementation status](implementation-status.md).

Conditional architecture approval, technical-foundation acceptance and production
release are separate gates. Existing DNS authority is preserved; a hosting
proposal does not imply a nameserver change. Review interface prototypes at the
corresponding stage while retaining the existing website and public URLs.

For M0, merging into the configured production branch can trigger the existing
Vercel Git integration automatically. Treat merge approval as a release decision;
this task grants neither. The current site has no commerce database migration.
Before an approved merge, identify the retained known-good production deployment
and the account's rollback option. Recovery restores that deployment, verifies the
public site and reconciles the Git change through a reviewed revert if needed.

M0 targets Vercel Node 24.x through the package engine range and generated function
configuration. Local/CI use the exact project pin; Vercel manages runtime patch
versions. Verify the approved production deployment separately from local/preview
builds. [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
and [rollback procedure](https://vercel.com/docs/instant-rollback).

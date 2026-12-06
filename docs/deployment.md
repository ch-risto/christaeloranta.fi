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

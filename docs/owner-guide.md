# Owner review and maintenance

Classification: public. Updated 2026-12-18.

The owner approved PR #5 and the portfolio production cutover on 2026-12-18.
The www site now runs on Workers from release `1a56d0d`. Public HTTP/TLS, owner
browser checks and provider runtime review passed. Phase 1A is complete.
Vercel M1 is retained for recovery and still handles the apex redirect. Its
builds are paused. Do not delete the project or domain attachments without a
separate decision, including after the first observation week.

For normal maintenance, use a separate branch and reviewed PR, pass the project
checks, then approve the merge and exact resulting main SHA for publication.
Manual publication requires same-run CI and protected-environment owner approval.
Close the temporary approval marker afterwards, read back the active version and
settings, and verify the public site and runtime metrics. A routine merge does
not publish to Workers. Account-specific steps and the short maintenance guide
remain private; see [deployment](deployment.md).

During the first week, monitor availability, SSR/errors, CPU, traffic and usage,
check the retained Vercel return path and review any cost notifications. Verify
which alerts are actually enabled. Renew the scoped deployment token before its
expiry and verify the replacement before retiring the old one. Use the private
release-specific recovery procedure during incidents. The owner performs one
real contact-form delivery test and records the result privately; automated
fixtures and empty-form validation do not prove external email receipt.

Browser Web3Forms remains by the owner's scope decision. Phase 1B includes the
separate decision about sharing the planned email integration; no sender or
webshop service is activated by this portfolio release. No webshop administration
interface exists yet. Gates B/C remain open. Local phase 1B was authorized on
2026-12-18 after verified encrypted private-document backup and recovery;
that prerequisite passed on 2026-12-18 and local phase 1B is in progress. No further general
start approval is needed. Service activation and releases
retain their separate approval boundaries.

Before broader work, create an owner-approved independent encrypted backup of
the private specification and documents and prove recovery. Ignored local files
are not backups. Permanent private storage and its access require separate
approval; a public clone does not contain these documents. See
[information classification](information-classification.md).

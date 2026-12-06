# Information classification

Classification: public. 2026-12-05.

| Class                     | Location and rule                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------------------- |
| Public                    | Reviewed source, migrations, tests, lockfiles, technical summaries and fictional fixtures in Git          |
| Private business          | Full specification, internal plans, commercial assumptions and cost models; currently ignored local files |
| Confidential operations   | Detailed threats, unresolved vulnerabilities and recovery/access details; restricted private storage      |
| Secrets and personal data | Dedicated secret stores and protected operational services; never Git, public logs or fixtures            |

Public source can serve as a professional portfolio. Security must hold with
public code, known endpoints and known architecture. Visibility does not replace
authentication, authorization, privacy controls or maintenance.

The owner accepted the long-term model in principle: public source plus a separate private
documentation repository and encrypted independent backup. It is not created or
connected yet. The owner must approve storage, access and agent provisioning.
Alternatives remain local private files with independent backup, an explicitly
approved public specification with private supplements, or a private application
repository with a separate public portfolio.

Private-repository access must be tested separately in every agent environment.
Use a pinned specification revision and restricted read access, inject private
materials outside public build inputs, and remove temporary copies when the
session ends. Never pass customer data or credentials as agent context.

Before a public commit or PR, inspect the exact diff, file list, generated reports,
screenshots and deployment artifacts. Ignore rules neither retract historical
disclosures nor implement access control. Report suspected secrets privately and
rotate them through the owner; do not print their values or rewrite history.

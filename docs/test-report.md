# Phase 0 verification

Classification: public. 2026-12-06. Baseline commit: `13a2d5d`.

Checks used an isolated Git export without `.env`, private documents or linked
hosting credentials. Node 22.23.2, npm 10.9.8, Windows. No production mutations,
form submissions, deployments or real payments occurred.

| Check                                          | Result                                                        |
| ---------------------------------------------- | ------------------------------------------------------------- |
| Locked install with lifecycle scripts disabled | Passed; 579 packages                                          |
| npm run format:check, lint, typecheck, build   | Attempted; npm Windows shell wrapper failed with a path error |
| Direct installed ESLint                        | Passed                                                        |
| Direct installed Astro check                   | Passed; 25 files, zero errors/warnings/hints                  |
| Direct installed Astro build                   | Passed; local Vercel output and sitemap generated             |
| Direct baseline Prettier check                 | Failed; 16 pre-existing formatting deviations                 |
| Existing business tests                        | None found; no test script                                    |
| Public HTTP samples                            | Successful responses; did not execute browser JavaScript      |
| Desktop/mobile/browser accessibility           | Not run; browser access host unavailable                      |

Direct commands used the installed tools and unchanged project configuration:
`node node_modules/eslint/bin/eslint.js .`,
`node node_modules/astro/bin/astro.mjs check`,
`node node_modules/astro/bin/astro.mjs build` and
`node node_modules/prettier/bin/prettier.cjs --check .`.
They are not represented as successful npm-script wrapper runs or a remote CI run.
Dependency/security evidence and specific findings are retained privately.

All 21 new public Markdown files passed the installed Prettier check. Local
Markdown links passed validation and `git diff --check` reported no whitespace
errors. That documentation-stage change set contains documentation and ignore rules only;
application code, configuration, dependencies and lockfile were not changed.
No remote CI result is claimed. Research does not certify the unreleased webshop
or WCAG compliance.

The separately authorized Cloudflare experiment is recorded in its
[README](../research/cloudflare-poc/README.md). Local workerd checks cover the
Astro build/SSR, nine existing routes and the bounded compatibility probes.
Provider HTTP fixtures are distinguished from real loopback PostgreSQL and
cryptographic checks. This is additional research evidence, not a hosted
integration, rollout or security certification. The earlier baseline report
above remains a record of the preceding documentation stage.

The final review also tested an updated toolchain in isolated copies and
investigated the Windows command-wrapper and formatter configuration behavior.
These are research candidates, not updates applied to the application. An
existing successful Linux CI run was inspected read-only; it does not certify
the new candidate. Current DNS was sampled read-only. Browser and production
HTTP limitations remain recorded privately. Hosted identity, payment, storage
and recovery checks remain explicit foundation/release gates.

The final unchanged-dependency export passed direct lint, typecheck and build.
Its full formatting check failed; the earlier baseline count above is historical.
The five public Markdown files changed in this final review passed a separate
formatting check. The updated isolated candidate passed normal locked install
and npm scripts after correcting its formatter setup and using a neutral path.

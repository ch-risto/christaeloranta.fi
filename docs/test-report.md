# Verification record

## Release and maintenance update, 2026-12-06

M0 PR #2 was merged at `7a839a5` with explicit owner release approval. Main's
[Linux CI](https://github.com/ch-risto/christaeloranta.fi/actions/runs/47660588448)
passed. The current Vercel production deployment was verified Ready with Node
24.x. Public pages, images/fonts, CV, canonical data and sitemap passed bounded
HTTP checks; the empty form was inspected without sending a message. The prior
working production deployment remained an eligible rollback target. The owner
performed the earlier M0 visual review; it is not an automated accessibility test.

M1 removes GA, adds a native POST fallback and accessible Finnish form states,
keeps the existing browser-side sender by explicit owner scope decision, adds
CSP/security headers, native accordion controls, a skip link and thank-you
noindex. Server-side form validation and abuse enforcement remain deferred.
No replacement service or production M1 release is included.

Local Node 24.23.0/npm 11.21.3 locked installation and normal lint, format,
typecheck/build checks are recorded for this change. Thirteen bounded regression
tests cover provider failures/timeouts/invalid responses, input bounds, built
HTML/SSR CSP hashes, resources, form markup, native accordion, SEO and CV.
Fixtures do not prove external message delivery or provider-side spam controls.

Native Chrome checks confirmed the skip link's next focus target, accordion
keyboard operation with and without JavaScript, and sampled reflow at 320 px.
The local browser fixture confirmed Finnish field errors, loading/disabled state,
retained values after provider errors/malformed responses/timeouts, and navigation
to thank-you only after explicit fixture success. The private fixture intercepts
browser fetch and native form action locally; that instrumentation is not shipped.
The native no-JS POST and local fixture redirect also passed; reloading the
thank-you page did not request resubmission. JavaScript was restored afterward.
No real message was sent. Screen-reader use, cross-browser behavior and real
provider delivery remain manual checks; they are not claimed as passed.

Authenticated preview inspection confirmed the static-page header policy and
the complete SSR CSP with hashes, frame protection and general security headers.
It also identified a missing home-page header from an optional route matcher;
an explicit root rule now covers it. Preview feedback injection is blocked by
the site's CSP; the application policy is not widened for that optional toolbar.
Normal HTTP probes were redirected to hosting authentication and are not
represented as application passes. Preview noindex and hosting-managed HSTS
are distinguished from the application's own indexing and header configuration.

The historical reports below retain their original scope and limitations.

## Phase 0 and M0 pre-release history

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
[archived README](https://github.com/ch-risto/christaeloranta.fi/blob/f2f9ced/research/cloudflare-poc/README.md). Local workerd checks cover the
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

## M0 maintenance verification

Gate A was conditionally accepted by the owner on 2026-12-06. M0 implementation
is authorized; its acceptance, foundation verification and production release
remain separate. Historical phase-0 results above are not M0 test results.

The current M0 source passed a normal locked install in the project working tree
and an isolated public-source export, using Node 24.23.0/npm 11.21.3. The export
passed npm lint, format:check, typecheck (30 files, zero diagnostics) and build.
The Vercel output targets nodejs24.x. Ten local routes, 21 asset requests and the
actual generated fetch handler for the SSR page passed. No form was submitted.

Three prerendered pages retained visible text, canonical/SEO/schema data,
images and form fields compared with the earlier build. Six static resources,
including CV and sitemap files, were byte-identical. Expected generator-version
and icon symbol/title markup changes are excluded from the visible-text
comparison; screen-reader behavior and visual appearance remain unverified.
The browser access host was unavailable. The local handler harness does not
certify hosted Vercel routing or external form delivery.

Dependency findings and residual-risk review remain private. Generated output
was checked for private paths and known private literals; this heuristic does
not replace review. Global manager and shell settings were not changed. The
Linux CI result must belong to this maintenance revision; an older main run or
research-copy test is not a substitute. Exact revision evidence stays private
and the repository's commit checks identify the remote run.

Maintenance source revision `b4b4ff1` passed the new
[Linux CI run](https://github.com/ch-risto/christaeloranta.fi/actions/runs/47652967439):
version verification, normal locked install, formatting, lint, typecheck and
build all succeeded. This is current M0 evidence, not the historical main run.
The following documentation-only result record does not change application inputs.

## Final owner review of M0

The owner reported completing the visual review and confirmed that project-local
fnm selection and npm dev work normally. The agent then verified Node 24.23.0 /
npm 11.21.3 from the normal login shell's fnm installation. The installed project
version was present and the default remained unchanged. No reinstall, portable Node, PATH
override or global configuration change was used for these final checks.
Normal npm ci, lint, format:check, typecheck and build all passed in the project.
The visual review is owner-performed evidence, not an automated browser or WCAG test.

The full comparison with main includes the earlier public governance and approval
documents. The optional local Cloudflare experiment is retained in research
history and excluded from the final release tree; application formatting remains
mechanical. Private requirements, evidence and local archives remain untracked.
M0 technical acceptance follows the owner's stated final-check condition;
merge, production release and foundation implementation are not authorized.
The latest reviewed commit's CI is identified on the pull request.

# Employee administration: reliability and daily work

## Scope and intent

Full review of `/admin/medarbejdere`, employee details and their existing
manager actions. The manager must find waiting work, review draft shifts,
correct records and reconcile a month without losing context. Preserve the
private panel's navy Jakarta identity, existing forms, gates and Danish copy.
Public pages, the staff phone's visual language and the earlier buyback draft
are outside this change. No live employee records or notifications are used
for testing.

Domain: clock events, shift drafts, absence requests, department leaders,
payroll month locks and employee conversations. Colour world: the existing
navy rail, blue-grey work surface, inset controls, blue forward actions,
amber exceptions and green present-state indicators. The signature is
actionable clock exceptions beside a reviewable draft plan, not extra metrics.

Reject generic metric-card expansion in favour of links on the existing
overview; avoid forms that fail only after submission by exposing locks;
replace implicit message-read side effects with an explicit read action.

## Interface decisions

Intent: a manager moving between staffing, requests and payroll on desktop
or phone. Hierarchy: the selected work queue, plan or timesheet leads; date
jumps and filters support it. Palette and surfaces reuse `admin-shell.module.css`
and `components/admin/tokens.ts`: canvas `#101827`, panel `#162132`, inset
`#0e1726`, elevated `#1c2a40`. Depth comes from these surface steps and existing
borders. Typography retains Jakarta, existing page/section scales, semibold
labels and tabular figures. Spacing stays on the 4px grid with 44px controls.
Use native forms, disclosures and links; introduce no animation or decorative
charts for work that the manager repeats frequently.

## Evidence and findings

| Category    | Evidence inspected                                              | Result                                                                              |
| ----------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Typography  | Directory/detail headings, tokens and form labels               | Preserve the existing scale; clarify action and global draft scope                  |
| Surfaces    | Admin shell, planner, detail cards and empty-state branches     | Existing surface system is sound; preserve open-shift controls in empty departments |
| Animations  | Existing planner/dialog and native navigation structure         | No added animation; verify focus and mobile navigation                              |
| Icons       | Existing shared panel and staff components                      | Reuse existing icon family; no decorative additions                                 |
| Performance | Directory parallel reads, detail reads and dependency inventory | Keep new independent reads parallel and use isolated synthetic fixtures             |

| Severity | Location                | Before                                                             | After                                                                 | Why                                                    |
| -------- | ----------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------ |
| HIGH     | Month export            | Strict month slice drops overnight closing events                  | Pair shifts using boundary context, then attribute by shift-start day | Preserve worked hours and month reconciliation         |
| HIGH     | Correction decisions    | Concurrent approvals can add duplicate events or contradict status | Claim a pending request and apply its outcome atomically              | One decision must produce one consistent result        |
| HIGH     | Plan publication        | Separate writes/deletes can publish partly or erase newer drafts   | Claim and publish the draft set atomically                            | Preserve concurrent edits and one consistent sent plan |
| HIGH     | Publication and locks   | A concurrent payroll lock can commit while plan publication runs   | Serialize publication and month lock/unlock before guarded writes     | Keep the sent plan stable once its month is approved   |
| HIGH     | Absence creation        | Separate overlap check and insert race                             | Serialize and recheck per employee                                    | Avoid duplicate overlapping records and balances       |
| MEDIUM   | Pending absence queue   | Old unanswered requests fall outside the overview window           | Retain pending requests regardless of age                             | Waiting work must remain answerable                    |
| MEDIUM   | Copy/repeat plan        | Destination days can exceed employment dates                       | Check each generated shift's day                                      | Match existing employment boundaries                   |
| MEDIUM   | Conversation read state | Opening a profile clears unseen messages                           | Read-only fetch plus explicit marking of displayed IDs                | Do not lose unread work                                |
| MEDIUM   | Return navigation       | Absence decision loses its tab; old correction loses its month     | Keep the relevant tab, fragment and month                             | Keep the manager at the record just handled            |
| MEDIUM   | PIN feedback            | A fresh PIN card hides subsequent validation errors                | Always show actionable errors                                         | Make failed profile changes understandable             |
| MEDIUM   | Planner empty state     | Empty departments hide existing open shifts                        | Keep the planner's open-shift row accessible                          | Empty staffing does not mean no work exists            |
| MEDIUM   | Payroll locks           | Older locks disappear and locked records offer failing controls    | Surface all relevant locks and the unlock path                        | Explain restrictions before submission                 |
| MEDIUM   | Manager navigation      | Repeated previous/next clicks and passive exception counts         | Date jumps and an attention filter                                    | Shorten common review paths                            |
| MEDIUM   | Global drafts           | Local week/filter presentation conceals global publish scope       | Show affected people/dates and say all drafts are sent/discarded      | Make the existing action reviewable                    |
| MEDIUM   | Cross-year dates        | Old requests and global drafts show dates without a year           | Show the year and machine-readable dates in these review rows         | Distinguish older requests from the coming year        |

## Dependency maintenance

The clean install reported seven advisories in development dependencies.
The lockfile updates `cross-spawn` to 7.1.2 and `minimatch` to 11.0.10,
within their existing allowed ranges; `npm audit` then reports zero.
Patched ranges are documented in the primary advisories for
[cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m),
[minimatch escaping](https://github.com/advisories/GHSA-c859-jr93-m5j4) and
[minimatch caching](https://github.com/advisories/GHSA-hqmv-qgp3-jx75).
No framework or authentication setting is changed for these updates.

## Verification boundary

Source review and isolated dependency installation completed. The live staff
route was inaccessible without an admin session; the actual login screen was
opened and control offered to the owner. Authenticated live inspection remains
pending their sign-in. No password is requested in chat.

Fixture tests use the in-memory Postgres adapter and fake mail endpoints,
with production credentials absent. The focused staff run passes, including
month-boundary exports, overlapping absence creation, concurrent correction
decisions, explicit message acknowledgement, employment boundaries and
locked-draft retention. The publication/month-lock transaction also passed
an isolated SQL smoke check and driver-batch ordering inspection. This does
not exercise independent production PostgreSQL connections under load.

Desktop and 390px fixture screenshots were inspected for the directory,
request queue, plan and locked employee profile. The inspection exposed the
missing years on cross-year records; the final date labels and regression
assertions address that ambiguity. Screenshots contain synthetic people only
and remain outside the repository.

The first full verification run passed staff workflows, admin workflows and
all 562 security checks but stopped at the unchanged public T14 model page's
30-second navigation deadline. A fresh local production server loaded that
page twice in under 800ms, with complete visible images. The first log is
retained; no public code, assertion or timeout was changed for the full retry.
The unchanged full retry of `npm run verify` passed with exit code 0 on
3 December 2026: production build, public checks, all 562 security checks,
synthetic admin workflows, staff rules and end-to-end staff workflows.
TypeScript, formatting and `git diff --check` also pass. The dependency audit
reports zero vulnerabilities. The release is limited to employee pages,
their data/API logic, regression tests, this review and the dependency lockfile.

Passing automated checks is not a claim of a perfect design or verified
payroll law. Authenticated inspection of the owner's live records remains
outside this synthetic verification.

# Platform Admin MVP - final eight-module scope

## Authorization, tenant isolation, tests and production builds - 5 December 2026

- [x] Verify authorization and tenant isolation: PostgreSQL/HTTP regression rejects nested school/role mutation, arbitrary identity/session fields and foreign-school reads/updates; valid profile edits remain available. Status changes increment session versions. School roles cannot use reserved platform codes or bypass platform boundaries; staff role changes require ROLE_PERMISSION_MANAGE and live grants.
- Fixed the reproduced user-update mass-assignment vulnerability with strict runtime field validation and a school-scoped update.
- Full backend suite: 443 passed, 44 skipped, zero failures (487 total). Full frontend suite: 261 passed, one skipped, zero failures (262 total).
- Opt-in platform PostgreSQL/HTTP integration: one passed; curriculum, catalogue, execution, Studio and AI queue database integrations: five passed, zero skips/failures.
- Root production build: backend and web both passed (two tasks). Root lint and explicit users/roles/staff lint passed. Next.js reports its ESLint plugin is absent; this did not fail the build.
- Evidence: outputs/platform-people/{authorization-isolation-after,backend-full-tests-final,frontend-full-tests-final,database-integrations-final,production-build-final,lint-final}.txt.
- MVP BLOCKED remains: skipped/live-provider checks, real external email, browser/mobile acceptance and previously documented content/provider acceptance are outstanding.


## Support and platform settings verification - 5 December 2026

Repeat verification on the current workspace: backend build PASS; five targeted backend checks pass (including the PostgreSQL/HTTP workflow, support/settings validation and AI configuration); 11 related frontend checks pass, with zero failures/skips in these runs. Evidence: outputs/platform-people/support-settings-recheck-build.txt, support-settings-recheck-backend.txt and support-settings-recheck-frontend.txt. No further application changes were needed; database fixtures rolled back. Browser/mobile and real external-email acceptance remain open.

- [x] Verify support and platform settings - database/HTTP, frontend regression and build checks pass.

Reproduced and fixed two validation defects: unsupported inherited/prototype settings keys could raise a TypeError instead of a 400 response, and support accepted a string internal-note flag/non-text replies. Settings schemas now use an own-key allowlist; support updates use strict typed validation for status, priority, text, privacy flag and resolution notes. School support creation/replies also require actual plain-text fields. The support priority selector now waits for a successful save, preserving the persisted value when saving fails.

Expanded PostgreSQL/NestJS HTTP verification checks support creation during expired access, administrator-only school support, queue search/status/priority/category filters, support-role management permissions, read-only mutation denial, public replies, private-note filtering from school responses, cross-school list/reply isolation, priority/status changes, closure/resolved timestamps and school replies reopening tickets with resolvedAt cleared. Invalid status/priority/privacy/text payloads are rejected. Creation, updates and school replies retain audit records; support access during school suspension is covered by the same fixture. No real external messages were sent.

Platform settings checks persist and read back General profile, subscription defaults and educational-program availability. Unknown/prototype keys, unsupported programs, invalid emails/ranges and extra secret-like value fields are rejected. A mixed valid/invalid batch leaves existing settings unchanged. The public settings list excludes a non-allowlisted sentinel secret record. School accounts cannot read platform settings; read-only platform users may read but cannot save; support roles cannot save settings. Audit records identify the settings actor. Saving defaults does not change existing school subscription rows; a new fixture school receives the updated 17-day trial and five-day grace defaults. A disabled educational program is rejected for new school creation. Backend/database health and safe health response fields pass; existing AI-provider validation/secret-exclusion and notification-configuration checks remain covered.

Results: backend production build PASS; full backend suite **440 pass, 44 skipped, 0 failures** (484 discovered); expanded real PostgreSQL/HTTP integration **1 pass**; frontend suite **261 pass, 1 skipped, 0 failures** (262 discovered); frontend TypeScript, Next.js production build and platform lint PASS. Evidence: outputs/platform-people/support-settings-before.txt (reproduced defects), support-settings-regressions.txt, support-settings-integration.txt, support-settings-build.txt, support-settings-backend-tests.txt, support-settings-web-tests.txt, support-settings-typecheck.txt, support-settings-web-build.txt and support-settings-lint.txt. Skips are not verification.

All fixture settings, support messages and the new default-validation school roll back. No real platform configuration or school support conversation was changed. Authenticated populated browser/mobile acceptance and real external notification delivery remain separate open gates. Overall MVP status remains BLOCKED and release freeze is withheld.


## Notification delivery and retry verification - 5 December 2026

**Partially verified: in-app delivery, durable retry/recovery and the controlled email adapter pass. Real external email delivery remains BLOCKED by missing provider configuration.**

- [x] Verify in-app processing, recipient visibility/read state and school/recipient isolation.
- [x] Verify automatic backoff, retry limit, manual retry authorization/audit and attempt history.
- [x] Verify controlled adapter failure -> retries -> provider acceptance, stable idempotency keys and persisted recovery.
- [ ] Verify actual email receipt, provider idempotency guarantees and recovery across a real operating-system/application restart.

Found and fixed a slow-batch lease defect: every claim previously reused the time at which the batch was scanned. A regression simulated a slow preceding notification and reproduced an already-stale lease on the next item. Claims now use their actual claim time. Claims also compare the snapshot attempt count so another worker's newer pending attempt cannot be claimed from a stale batch snapshot. Recovery now marks interrupted notifications FAILED when the configured automatic-attempt limit has been reached, rather than silently attempting delivery beyond that limit. Below-limit stale claims still recover to PENDING; explicit authorized manual retry remains available and retains lifetime attempt numbering.

Expanded real PostgreSQL/NestJS HTTP checks verify in-app messages become SENT and appear only for the appropriate school/recipient; authorized reads record readAt while foreign-school/recipient reads are rejected. Existing announcement/event deduplication and scoped queue behavior pass. A temporary loopback HTTP adapter returns controlled failures for three attempts, then acceptance after an authorized manual retry. Tests verify first/second backoff delays, not-due retries remaining idle, terminal failure at the configured limit, school/support-role retry denial, one audit record for authorized retry, stable per-message Idempotency-Key, attempt numbers 1-4, FAILED/FAILED/FAILED/SENT history, saved provider message ID and sentAt. deliveredAt stays unset: SENT means provider acceptance, not confirmed inbox receipt. SENT notifications cannot be manually retried.

Persisted stale PROCESSING records are tested using a new worker instance: interrupted attempt history becomes FAILED and the next permitted attempt completes. A stale final attempt is terminal without another provider call. A fresh processing lease is left alone. These are service-restart simulations using database state, not an actual process-kill/reboot test. Missing provider acknowledgement is also tested and cannot be recorded as SENT. Provider failures expose safe diagnostics rather than underlying secret-bearing errors.

Results: backend production build PASS; full backend suite **438 pass, 44 skipped, 0 failures** (482 discovered); **8 notification unit/regression tests pass**; expanded PostgreSQL/HTTP integration **1 pass**; **11 related frontend/navigation tests pass**; platform lint PASS. Evidence: outputs/platform-people/notification-build.txt, notification-lease-before.txt (reproduced defect), notification-unit-tests.txt, notification-delivery-retry.txt, notification-backend-tests.txt, notification-frontend.txt, notification-lint.txt and notification-provider-availability.json. Skips and controlled adapter responses are not evidence of real email delivery.

The local adapter listener is closed and environment values restored after testing; real adapter credentials are excluded from the fixture. Database fixture changes roll back, and test recovery queries are restricted to fixture schools. No real recipient was emailed and no real school's notification configuration was changed. NOTIFICATION_EMAIL_ENDPOINT remains unconfigured. Configure a reviewed real adapter and controlled recipient before validating receipt/retry/provider idempotency and restart recovery. Overall MVP status remains BLOCKED; release freeze is withheld.


## School curriculum adoption verification - 5 December 2026

- [x] Verify school curriculum adoption - database/HTTP and related frontend checks pass.

Expanded the real PostgreSQL/NestJS integration to exercise school adoption through HTTP: authenticated school administrators select a published master, create a school-owned DRAFT adoption snapshot, save a reviewed draft and approve the current revision. Approval before review and approval using a stale revision are rejected. Standard content cannot be altered in place; approved adoption content also cannot be edited. Master content remains unchanged. The adoption appears in the school's academic-year list and creation/approval audit records are verified.

Unauthorized/invalid requests are rejected: anonymous/teacher adoption creation, another school's academic year/mappings, unpublished master selection, injecting replacement content into standard adoption, missing subscription entitlement, foreign-school record access and a teacher not assigned to the mapped section. Published catalogue preview and existing school-owned source/private-resource protections are covered by the related suites.

Platform distribution additionally verifies the selected school/program/class relationship, active school/subscription, current curriculum entitlement, subscription suspension/expiry denial, unsupported source subjects, duplicate assignment rejection, audit/notification records, and subsequent program-access removal or assignment revocation. Distribution persists the published version snapshot and correct school/program provenance without creating duplicate school syllabus records.

Existing standard, hybrid and school-owned adoption paths pass. Upgrade checks preserve local topics/optional subjects, expose master/local conflicts, require reviewed conflict resolution, archive the prior approved parent only after successful approval and preserve existing teaching-program/observation history. Execution integration still verifies independent section teaching days, private resources and guardian access isolation.

Results: **3 PostgreSQL catalogue/adoption/execution integration suites pass**, **17 related backend tests pass**, **26 frontend tests pass**, all with zero failures/skips in these targeted runs. Evidence: outputs/platform-people/school-curriculum-adoption.txt, school-adoption-integrations.txt, school-adoption-backend-tests.txt and school-adoption-frontend.txt. No application-code change was needed. Database fixtures roll back and temporary uploaded syllabus files are cleaned up; no real school adopted or changed curriculum.

Verification covers APIs/database workflows, deterministic controlled-provider fixtures and frontend rendering tests. It does not claim a new real-provider book run or authenticated populated browser/mobile acceptance. Those and the other recorded release gates remain open; overall MVP readiness remains BLOCKED.


## PDF preview and curriculum publishing verification - 5 December 2026

- [x] Verify PDF preview and curriculum publishing - backend/HTTP, rendered PDF and related UI checks pass after fixing a publication race.

The regression test reproduced publication succeeding when a selected approved book became SUPERSEDED while its PDF was being rendered (201 instead of expected 409). Publication now locks selected book/resource rows in deterministic ID order and rechecks current book approval, revision/body and pinned resource approval/body/media fingerprints inside the commit transaction. A stale book or pinned resource is rejected, the version remains APPROVED and the newly rendered unpublished PDF is removed. The fix reuses existing Prisma/PostgreSQL transactions and adds no schema/migration or infrastructure.

Expanded PostgreSQL/NestJS HTTP verification checks:

- Actual draft PDF retrieval, MIME type, private/no-store and nosniff headers, sandbox policy and SHA-256 agreement with the persisted asset checksum.
- Page preview returns PNG bytes matching a rendering of the exact downloadable PDF. Page zero, negative/non-numeric/fractional values and out-of-range pages are rejected; non-PDF media cannot use the PDF page renderer.
- Anonymous and authenticated unprivileged callers cannot retrieve previews. Existing curriculum integration also verifies school callers cannot preview unpublished versions or access foreign private resources.
- Missing/unapproved resources, draft book selection, stale curriculum revision and an empty edition selection prevent publication. Qualified educator/source/index gates and complete manifests remain enforced.
- Simulated supersession during rendering rejects both a stale selected book and a stale pinned resource; failed-publication file cleanup is verified.
- Successful publication advances the curriculum, selected book and pinned educational resource together, creates a published PDF with a matching checksum and records one CURRICULUM_EDITION_PUBLISHED audit entry. Repeated/stale publication is rejected.
- Database constraints reject editing published resource bodies, deleting referenced resources and changing published media. Existing duplication/reuse and school adoption/execution integration still passes.

Rendered and visually inspected every page of the current 5-page draft and 6-page published fixture edition. No clipping or overlapping text observed; cover/footer publication state, contents and topic pages remain readable. Evidence PDFs/PNGs/contact sheets are under outputs/platform-people/pdf-publishing/. These are synthetic contract fixtures and their review attestations do not constitute real educator approval.

Results: backend production build PASS; full backend suite **436 pass, 44 skipped, 0 fail** (480 discovered); **3 PostgreSQL integration suites pass**, including the expanded publication regressions; **26 related frontend tests pass**; changed-service lint PASS. Evidence: outputs/platform-people/pdf-publishing-build.txt, pdf-publishing-race-before.txt (reproduced defect), pdf-publishing-integration.txt, pdf-publishing-integrations.txt, pdf-publishing-backend-tests.txt, pdf-preview-frontend.txt and pdf-publishing-lint.txt. The failure-injection regression runs before the transaction commits; this is not a high-volume concurrency/stress certification.

All database publication fixtures roll back. No real platform curriculum was published or altered. Authenticated interactive-browser/mobile acceptance and the complete real-image/educator-approved book release gates remain open. Overall status remains MVP BLOCKED and release freeze is withheld.


## AI syllabus processing and book generation verification - 5 December 2026

**Partially verified: the supported prepared-syllabus -> AI index -> text-only draft books workflow passes. Complete illustrated/media book acceptance remains BLOCKED.**

- [x] Upload a prepared syllabus and extract its index with real local AI.
- [x] Generate fresh topic book content with real local AI through the durable queue.
- [x] Assemble A4/A5 draft PDFs, persist/retrieve the generated assets and render every page.
- [x] Verify source/approval/publication gates with database-backed HTTP integration.
- [ ] Complete real image/narration generation and full representative subject-book/educator acceptance.

Current product behavior explicitly rejects DOMAIN/IMPORT creation of master syllabi from AI: a prepared syllabus must be uploaded. This verification preserves that scope. Updated the obsolete opt-in Ollama test to exercise the supported upload/index/book flow; added a deterministic rejection test so it cannot silently re-enable syllabus creation from scratch.

Fresh local-provider result: Ollama qwen3.5:4b extracted the uploaded one-topic prepared syllabus in **12,930 ms**, then generated new structured book content in **37,167 ms**. Both outputs were validated and used through the existing services and queue. The book-generation endpoint produced an **A4 5-page draft** and **A5 6-page draft**, with PDF assets persisted and retrieved from private storage. All 11 pages were rendered using the existing PDF renderer and visually inspected in contact sheets: no clipping or overlap observed; cover, contents, chapter, topic, references and draft-review labels were readable. These are one-subject, one-topic text-only verification samples, not complete published school books or educational-quality approval.

No real educational attestation or publication occurred. The live fixture used a clearly synthetic approved-state snapshot only inside its rollback transaction to test downstream generation; separate HTTP integration exercises actual source/index locking, qualified-review gates, joint publication and immutable resources/PDF/PNG access. The live test confirms generated resources and books remain DRAFT. Its database fixtures roll back and newly created private source/PDF files are removed; local verification PDFs/page images are retained under outputs/platform-people/ai-books/ as evidence.

Results: **59 syllabus/book tests pass**, **2 PostgreSQL/HTTP integration suites pass**, **1 real Ollama syllabus-index/book run passes**; final full backend suite **436 pass, 44 skipped, 0 failures** (480 discovered). Evidence: outputs/platform-people/ai-books-tests.txt, ai-books-integration.txt, ai-syllabus-book-live.txt, ai-books-backend-tests.txt and ai-books-provider-health.json. Skips are not verification. The first opt-in attempt used an obsolete syllabus-generation API and was rejected as designed. The first corrected live run completed both AI calls but its artifact export resolved from the wrong working directory and failed before PDF assembly; the test now resolves artifacts relative to its own file and the complete rerun passes. No application-code change or new infrastructure was needed.

Provider check: text available; ComfyUI image workflow not configured/image unavailable; narration unavailable; video renderer available. Mathematical native diagrams and controlled media adapters in automated tests are not evidence of real image-provider generation. A fresh complete multi-subject illustrated source-to-book run, real media persistence/retrieval, qualified educator review and populated browser/mobile acceptance remain release gates. The earlier all-topic isolated artifacts were not used as evidence of fresh generation in this run. Overall status remains **MVP BLOCKED**; release freeze remains withheld.


## Backend feature entitlement verification - 5 December 2026

- [x] Verify backend feature entitlements - guard, database/HTTP and queue checks pass after fixing two enforcement gaps.

Found and fixed: (1) direct academic-program analysis could run under the base academic route without checking ai_syllabus; WorkflowService.analyze now checks the required feature before loading a program or invoking generation; (2) queued work rechecked role permissions but did not reload school status, current subscription or enabled features. The worker now checks active school access, effective subscription validity and the job's required feature before invoking workflow/curriculum handlers. Generic curriculum enqueue also checks ai_syllabus. Workflow job history excludes outputs for disabled features, complementing existing per-job read/retry entitlement checks. Platform-owned jobs retain platform access behavior; school jobs receive current enabledModules. No schema or migration change was needed.

The new backend-entitlements suite checks 27 representative route families and aliases: students, teachers, staff, parents, admissions/imports/allocation, attendance/operations, timetable/coverage/period templates, academic/class workspaces, curriculum/syllabi, lesson generation, homework, assessments, communication and reports. Disabled features return 403 even for SCHOOL_ADMIN; changing the stored module list takes effect on the same session. Enabled features cannot bypass subscription expiry, school suspension, foreign-school identifiers or session revocation. Account-access endpoints remain available under the existing support policy. This is a representative route/feature matrix, not an assertion that every controller method received a separate HTTP test.

Real PostgreSQL/HTTP assertions verify entitlement removal/restoration, immediate permission refresh, direct analysis denial before processing, and pending jobs becoming FAILED without invoking a generation handler after feature revocation or expiry. Durable queue integration also verifies database-backed revocation, owner isolation and normal allowed processing with controlled workflow handlers. Additional deterministic worker tests check school suspension and curriculum-handler feature denial, and that disabled-feature output is omitted from history. Existing curriculum publication/adoption, Studio provenance/review and parent/execution workflows still pass.

Results: backend production build PASS; full backend suite **435 pass, 44 skipped, 0 failures** (479 discovered); four opt-in platform/curriculum/Studio/execution integrations pass; one durable AI queue integration passes; platform lint and explicit changed-service lint pass. Evidence: outputs/platform-people/entitlements-build.txt, entitlements-backend-tests.txt, entitlements-http.txt, entitlements-integration.txt, entitlements-ai-queue.txt, entitlements-platform-lint.txt and entitlements-lint.txt. Skips are not verification and separate integration totals must not be added as unique unit tests.

Updated the older queue fixture to supply valid subscription records and current sessionVersion tokens. Its first cleanup attempt encountered the subscription foreign-key restriction; the two precisely identified disposable fixture schools were removed after their fixture subscriptions, and cleanup now uses that dependency order. The corrected queue run passes. Transactional platform/curriculum fixtures roll back; queue fixtures are explicitly removed. No real school's entitlements were changed, no real provider generation was requested, and no new features were added. Checks apply before job execution; cancellation of a generation already running when a subscription changes is not claimed.

Backend entitlement verification is complete for this scope. Real-provider delivery, populated browser/mobile acceptance and the other documented release gates remain open; overall MVP readiness is still BLOCKED.


## Subscription modification and expiry verification - 5 December 2026

- [x] Verify subscription modification and expiry - database-backed HTTP workflow passes.

Expanded the PostgreSQL/NestJS HTTP fixture to verify authorized plan replacement, preserved superseded subscription history, entitlement removal/restoration with live permission refresh on the existing account session, extension persistence in endDate/currentPeriodEnd, subscription suspension/restoration, cancellation, rejection of changes to cancelled subscriptions and reassignment restoring access. Future renewals do not displace current access, and cancelling a future renewal leaves current access intact. School administrators and platform support roles cannot modify subscriptions. Unsupported actions/modules, missing administrative reasons, invalid dates and non-increasing extensions are rejected.

Expiry is evaluated from current database records without waiting for a scheduler. A real database subscription ending yesterday permits access during its configured grace period, then blocks operational access when grace is removed; account-status and support remain available. Renewal immediately restores access. Subscription changes retain the school record and do not create invoices. Entitlement audit evidence includes the actor, previous/next module lists and reason; suspension/restoration actions are also recorded.

Deterministic tests verify validity through 23:59:59.999 UTC on the expiry date, grace starting at the following UTC midnight, expiry exactly at the grace-end midnight, zero grace, scheduled starts, suspended/cancelled precedence and fallback currentPeriodEnd. Monthly, quarterly, half-yearly, yearly/leap-year, trial and custom date calculations are covered, along with supported-module deduplication, duplicate-assignment locking and repeat-run reminder deduplication. UTC is the existing subscription boundary convention; these tests do not change it.

Results: backend build PASS; opt-in database/HTTP integration 1 pass, 0 fail/skip; subscription/boundary/notification tests 12 pass; related frontend tests 7 pass. Evidence: outputs/platform-people/subscription-build.txt, subscription-modification-expiry.txt, subscription-boundaries-reminders.txt and subscription-frontend.txt. All fixture changes roll back; no real school's subscription, price or access was changed. No application-code defect was found or application behavior changed during this verification.

These checks verify API/database behavior, deterministic time boundaries, controlled notification adapters and frontend rendering tests. Real expiry-email delivery and populated browser/mobile acceptance remain separate open gates. The overall MVP BLOCKED assessment is unchanged.


## School activation and suspension verification - 5 December 2026

- [x] Verify school activation and suspension - database-backed HTTP workflow passes.

Expanded the real PostgreSQL/NestJS HTTP fixture to verify ACTIVE -> SUSPENDED -> ACTIVE persistence and audit records containing actor, previous/next state and administrative reason. Anonymous callers, school administrators and platform roles without school-management permission cannot change status. Invalid statuses and blank reasons are rejected. Each valid transition increments every affected school account's sessionVersion; pre-suspension sessions and sessions issued during suspension are rejected after the relevant transition. Suspended school administrators may sign in for account-status/support access, while school operational endpoints reject them explicitly for suspension. Suspended administrators cannot reactivate their own school.

A guardian spanning both fixture schools is denied operational access to the suspended school's enrollment while retaining access to the other school's enrollment. The other school's status and account session versions are unchanged. Reactivation permits school operations after a fresh login. Enrollment counts, educational-program entitlements and complete subscription rows are preserved across both transitions. Existing subscription entitlement enforcement remains in the integration workflow.

Results: backend build PASS; opt-in database/HTTP integration 1 pass, 0 fail/skip; backend readiness tests 5 pass; related frontend tests 7 pass. Evidence: outputs/platform-people/school-status-build.txt, school-activation-suspension.txt, school-status-readiness.txt and school-status-frontend.txt. All fixture schools/accounts roll back; no real school was suspended or reactivated. No application-code defect was found or application behavior changed in this verification.

This verifies API/database behavior and related frontend tests, not populated browser/mobile interaction acceptance. The overall MVP BLOCKED assessment and previously recorded release gates remain unchanged.


## School creation and administrator login verification - 5 December 2026

- [x] Verify school creation and administrator login - database-backed HTTP workflow passes.

Rebuilt the backend and reran the real PostgreSQL/NestJS HTTP integration fixture with additional explicit assertions. Verified school/admin persistence, school-scoped SCHOOL_ADMIN assignment, bcrypt storage of the temporary password, generated school login URL, subscription/onboarding/welcome records, duplicate/invalid creation rejection and atomic rollback after an injected creation failure. Temporary-password login requires a password change and cannot access school operational endpoints beforehand. Password change activates access; a subsequent login with the new password works, while the former password and original session are rejected. Wrong password, wrong-school login and school-administrator login through the platform entry are rejected. School administrators cannot access platform endpoints or another school. Existing suspension, restoration, administrator replacement and reset/session-revocation assertions also pass.

Results: backend build PASS; opt-in database/HTTP integration 1 pass, 0 fail/skip; related frontend routing/readiness/platform tests 13 pass, 0 fail/skip. Evidence: outputs/platform-people/school-login-build.txt, school-creation-admin-login.txt and school-login-frontend.txt. The fixture verifies no temporary schools/accounts remain after rollback. No permanent test school or administrator was created, and no real email was sent.

This checks the API/database workflow and related frontend tests; it does not close the separate populated browser/mobile acceptance gate. Overall MVP readiness remains BLOCKED by the previously recorded release gates.


## Final navigation verification - 5 December 2026

The eight primary modules and nested navigation were finalized without adding modules. People directories, Settings, Notifications, Curriculum Studio and school-detail sections now have bookmarkable query URLs and clear active links. Reload/back/forward follow the selected URL; invalid tab values fall back to the default section. Curriculum links retain the selected school. Support/subscription searches resynchronize when their incoming search changes. Settings notification configuration opens the Notifications Configuration section, announcement history retains its event search, and People administrator management opens school Access. Legacy school-management/administrator hash links select Access before rendering the target section.

Added /davi -> Dashboard and pre-stream 307 redirects for legacy Reports, Users, Usage and deferred financial URLs. The initial production smoke exposed redirects and unknown modules being streamed with status 200 by the authenticated layout. Route-level redirect configuration and middleware rejection now produce actual 307 redirects and an actual 404 for unknown platform modules. School routing and existing authentication/backend authorization remain in place.

Verification: **45/45 production HTTP route checks pass**, including redirect-follow destination/query checks; **261 frontend tests pass, 1 skipped, 0 failures** (262 discovered), including the expanded primary active-state and nested-navigation regression tests. ESLint, frontend TypeScript and Next.js production build pass. Evidence: outputs/platform-people/navigation-http.json, navigation-web-tests.txt, navigation-lint.txt, navigation-typecheck.txt and navigation-build.txt. These are routing/static-render checks; authenticated visual/mobile interaction acceptance is not claimed. The temporary verification server was stopped after checking.

Navigation is finalized within the eight-module boundary. The overall **MVP BLOCKED** assessment and the existing provider/security/visual acceptance gates remain unchanged.


Current assessment: **MVP BLOCKED**, 5 December 2026 (Asia/Calcutta). Release freeze is withheld until the mandatory release gates in the final report pass. Feature scope is locked to the eight modules below; future feature requests belong in the post-MVP backlog. This section supersedes earlier seven-module implementation notes preserved below.

1. Dashboard - platform operations, launch readiness and operational reports.
2. Schools - existing school lifecycle, onboarding and administrator management.
3. People - Overview, Students, Parents, Teachers, Staff and School Administrators.
4. Subscriptions - validity, lifecycle and entitlement enforcement.
5. Curriculum Studio - curriculum, printable books, distribution and AI usage.
6. Notifications - essential operational communication, templates, queue and retry.
7. Support - existing support tickets, conversations and resolution.
8. Settings - platform users, predefined RBAC, configuration, audit and system health.

Financial functionality remains preserved and hidden from MVP navigation. No school analytical dashboards, behavioural tracking, promotional campaigns, exports or custom role builder were added.

People reuses User, Student, StudentEnrollment, Parent, ParentSchoolMembership, StudentParent, Teacher, Staff and UserRole. Unique people are deduplicated by existing User ID, and registered accounts include all User IDs. Role populations overlap; never sum them as unique population. Parent membership counts and student enrollment counts are separate from identities. Accounts with ACTIVE status and no password-change requirement are classified as activated; ACTIVE accounts still requiring a password change are pending; other statuses are inactive. This is an existing account-state proxy, not evidence of email verification. Creation-date registration growth and cumulative registered accounts are database-backed; historical active-population or activity snapshots are not invented. Program distribution uses distinct students per active enrollment academicGroup, with Unspecified for absent values and possible overlap across programs.

Directory APIs use validated filters, deterministic sorting, fixed 25-account pages and explicit safe selections. Contact values are masked by the backend by default; individual adult contact access requires a separate permission and an audit insert in the same transaction. Student contacts, birth dates, medical/identity/address/academic records, credentials and tokens are excluded. Missing promotional consent defaults to not granted. No promotional audience or campaign is available.

Predefined SUPER_ADMIN, PLATFORM_ADMIN, CURRICULUM_ADMIN, SUPPORT_ADMIN and READ_ONLY_ADMIN reuse Role, Permission, RolePermission and UserRole. People permissions separately cover statistics and each directory, plus contacts. Other platform groups have view/manage grants. Owner account mutations remain SUPER_ADMIN-only. Role changes are audited and increment sessionVersion; authorization reads live role assignments. Platform roles are excluded from school authentication scope. Serializably checked owner mutations preserve the final active owner, and self-demotion/suspension is rejected. No custom role editor is provided.

Migration 202612050001_platform_people_permissions adds permission/role seed records, predefined grants and two User indexes. It was tested against an isolated local schema copy and applied to the local database. No user master tables, resets, data deletion, branch changes or merges were performed. Continue on feature/platform-admin-mvp.

See [the current final report](platform-admin-mvp-final-report.md) for exact executed checks, limitations and release gates.

---

# Platform Admin MVP implementation checklist

Current closure assessment (5 December 2026): see [the final stabilization report](platform-admin-mvp-final-report.md). Status: **MVP BLOCKED** pending the explicitly documented provider and acceptance gates. The checklist below preserves the earlier implementation history; it is not the current release verdict.

Target: 4 December 2026. Branch: `feature/platform-admin-mvp`.

## Audit and baseline — 3 December 2026

The existing modular monolith uses Next.js 14.2, React 18, NestJS 10,
Prisma 5 and PostgreSQL. The working tree was clean before this work.
Existing financial tables and applied migrations must be preserved.

| Module | Initial classification | Required work |
| --- | --- | --- |
| Dashboard | Partial | Operational aggregation, remove receivables, attention and activity |
| Schools | Partial / defective | Transaction includes subscription and welcome; lifecycle; safe updates; paging |
| Subscriptions | Defective | Remove automatic billing dependency; validity, lifecycle, entitlements and history |
| Curriculum Studio | Partial | Existing library, jobs, review, books and assignment require full verification |
| Notifications | Partial | Consolidate existing notification records; persistent delivery, templates, retries |
| Support | Partial | Existing queue/replies; filtering, school notifications and audit |
| Settings | Partial | Consolidate accounts, defaults, programs, provider health and audit |
| Financial functionality | Excluded | Preserve code/data; hide from MVP navigation; retain authorization |

## Release blockers found during initial inspection

- Public registration accepts privileged roles: remove unauthenticated provisioning.
- Shared authentication does not check school status or subscription/module access.
- JWTs survive password changes and password resets.
- School list/detail returns complete user records, including password hashes.
- Subscription creation issues invoices and rolls month-end dates incorrectly.
- Ten primary navigation entries, no Notifications module.
- School creation does not include a subscription or committed welcome record.
- School update forwards unvalidated request data and deletion removes academic data.

## Baseline evidence

- Backend build: `npm.cmd --workspace apps/backend run build`, exit 0.
- Backend tests: `node --test test/*.test.js` from apps/backend, exit 0;
  detailed evidence in outputs/platform-baseline-backend.txt (skips are not verification).
- Frontend tests: 243 tests, 241 passed, 1 failed, 1 skipped, exit 1.
  Existing school-command-center test harness does not mock useRouter.
- PowerShell blocks npm.ps1; use npm.cmd without changing execution policy.

## Execution checklist

- [x] Verify branch and working tree; inspect existing core implementations.
- [x] Establish build and automated-test baseline.
- [ ] Shared UI: seven modules, grouped navigation, consistent platform layout.
- [ ] Schools: validated transactional creation, lifecycle, programs, safe administrator recovery.
- [ ] Subscriptions: independent access validity, renewal, grace, module enforcement, audit.
- [ ] Curriculum: full syllabus → generation → approval → publish → assignment verification.
- [ ] Notifications: templates, outbox, real delivery, retry, announcement dispatch.
- [ ] Support and settings: complete forms, audits, health and configuration.
- [ ] Dashboard: real operational metrics, recent activity and attention.
- [ ] Security: privileged provisioning, session revocation, tenant isolation, access guards.
- [ ] Final checks: backend/frontend tests, typecheck, lint, Prisma, builds, browser regression.
- [ ] Final report: verified results and explicit remaining release gates.

## Operational constraints

No database resets, destructive migrations, financial redesign, new infrastructure,
branch switches, automatic merges or provider-success claims based on mocks.
External-provider tests must remain distinct from controlled integration tests.

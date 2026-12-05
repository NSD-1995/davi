# Platform Admin MVP - final People and RBAC verification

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


**Final readiness status: MVP BLOCKED** - 5 December 2026 (Asia/Calcutta).

The final eight-module navigation, centralized People Directory, platform-wide account/population statistics and predefined platform RBAC are implemented on feature/platform-admin-mvp. Existing uncommitted developer changes were preserved. This assessment supersedes the historical seven-module report below. No branch was created, switched or merged.

## Implementation and integration

- Next.js / NestJS / PostgreSQL / Prisma modular monolith retained. People is a dedicated route/component with guarded backend controller/service registered in PlatformModule.
- Exactly eight primary modules: Dashboard, Schools, People, Subscriptions, Curriculum Studio, Notifications, Support, Settings. Existing financial code stays hidden. Reports remain under Dashboard; books, distribution and AI usage under Curriculum Studio; users/RBAC/audit/health under Settings.
- People has Overview and five directories. Search by name/account ID or relevant student/teacher/staff/parent identifier; school, role, account status and inclusive registration-date filters; allowed sorting; fixed server pagination; read-only details; loading/empty/error/retry states. Tables use the existing navy/teal shell, compact layouts and responsive styles. School-administrator details link to existing school management.
- Counts use unique User identities per category, a separately deduplicated total people count, all unique registered accounts, activation-state partitions, membership counts, monthly creation-date registrations and cumulative accounts. Parents with several children/schools are counted once. Role counts overlap. Non-teaching staff includes the existing NON_TEACHING and ADMIN classifications.
- Program distribution counts distinct students per active enrollment academicGroup. No school analytics, academic metrics, behavioural profiling, activity estimates or promotional campaigns were implemented. Historical active population cannot be reconstructed reliably from current entities; only actual account-creation history is shown and labelled accordingly.
- Student data is restricted to identifiers, names, school/class/section/program and enrollment/account/registration state. Adult lists mask email/phone server-side. Detail includes existing relationship, category, assignment, subject and last-login values where present. No reliable canonical department or communication-consent field was identified, so unavailable values are not inferred. Promotional consent defaults to false.
- Individual adult contacts require both the category permission and platform.people.contacts. Audit insert failure fails the reveal transaction. No export endpoint exists; unknown/bulk parameters are rejected. People responses use Cache-Control: no-store and frontend requests disable caching.
- Existing Role/Permission/RolePermission/UserRole architecture extended; no parallel RBAC tables. Five predefined roles, granular People grants and platform view/manage groups seeded. Existing role guard consults live grants for platform endpoints; school roles remain separate. Owner-account and financial compatibility APIs remain SUPER_ADMIN-only. Existing CurriculumService authorizes curriculum management grants for CURRICULUM_ADMIN/PLATFORM_ADMIN while retaining review/publication gates. Some legacy read-only curriculum/service entry points remain more restrictive than the general read-only grant; no owner privilege is inferred from a read-only role.
- Settings account table exposes predefined role assignment. Changes are audited, invalidate sessionVersion and reject self-demotion. Owner mutations use Serializable transactions and preserve the last active owner. Suspensions revoke sessions; permission revocation is effective on the next guarded request.

## Database and security verification

Additive migration 202612050001_platform_people_permissions seeds predefined roles/permissions and adds User(createdAt,id) and User(status,createdAt) indexes. It replayed successfully on a disposable schema copy, then applied locally. Prisma validates and all 84 migrations are applied. No schema reset or live user deletion occurred. Integration fixture data rolls back.

Real PostgreSQL/HTTP assertions verify account totals against database counts, registration sums, multi-school parent deduplication, school-filtered student enrollments, absence of student contact/birth-date fields, all five directory endpoints, masked adult listings, authorized contact retrieval and audit, bulk-parameter rejection, school-user denial, read-only contact/settings denial, unauthorized role escalation denial, self-demotion denial, role-change audit/session revocation and immediate contact-permission revocation. Owner concurrency behavior is implemented using serializable transactions but was not load/stress-tested.

Existing integration tests were re-executed for school creation/admin authentication and replacement, password/session revocation, subscriptions and entitlement denial, cross-school isolation, scoped guardian access, support public/internal visibility, notification queue/deduplication/retry controls, settings/system health, curriculum publication/adoption, source provenance, educator review and immutable book publication. These are controlled integration checks, not proof of external-provider delivery or visual educational acceptance.

Consolidated review covered new People responses/queries, contact access/audit/cache behavior, role migration and grant checks, authentication scope, owner mutation/session handling, navigation and UI integration. Fixed an owner-count condition that incorrectly blocked suspension of non-owners, included Admin/accounts staff, updated obsolete seven-module and SUPER_ADMIN-only assertions, and supplied correctly scoped role fixtures. No new critical/high code defect was left identified in this review; this is not a penetration-test or performance certification.

## Executed results

Evidence: outputs/platform-people/.

| Check | Result | Evidence |
| --- | --- | --- |
| Backend production build | PASS | backend-build.txt |
| Backend test suite | 428 pass, 44 skip, 0 fail; 472 discovered | backend-tests.txt |
| Frontend suite | 253 pass, 1 skip, 0 fail; 254 discovered | web-tests.txt |
| PostgreSQL/HTTP platform + curriculum + Studio | 3 pass, 0 skip/fail; rolled back | integration-tests.txt |
| Targeted backend/web ESLint | PASS | lint.txt |
| Frontend TypeScript | PASS | web-typecheck.txt |
| Next.js production build | PASS, existing Next lint/edge-runtime warnings | web-build.txt |
| Prisma validation | PASS | prisma-validate.txt |
| Isolated migration replay | PASS, 1 new migration replayed | migration-isolation.txt |
| Local additive migration deployment | PASS | migration-deploy.txt |
| Migration status | All 84 applied | migration-status.txt |
| Email deployment flag | Endpoint not configured | provider-availability.json |

Early attempts and corrections: npm.ps1 was blocked by execution policy, so npm.cmd was used without changing policy. The initial backend suite was accidentally launched from repository root; two PDF tests attempted an out-of-workspace output path and failed without writing it. The corrected backend-workspace run passes. A new TSX file initially had Windows text encoding; it was converted to UTF-8 and the subsequent production build passes. Final logs replace failed intermediate runs. Skips are not counted as verification, and separate integration totals must not be summed as unique unit tests.

## Remaining defects, limitations and release gates

1. Real email delivery is blocked by absent NOTIFICATION_EMAIL_ENDPOINT. No external email was sent. Configure the deployment adapter and controlled recipient, then verify delivery/retry/restart recovery.
2. Existing real-image generation and complete source-to-subject-books acceptance remain unverified. Complete the configured image workflow, durable image retrieval, qualified educator review and A4/A5 visual book checks with real providers.
3. Populated desktop/mobile acceptance remains open. Browser extension host was unavailable; native inspection encountered user activity and no People screen was visually verified. Static rendering tests cover tabs, identity/account terminology, pagination/empty/error states; they do not prove browser responsiveness or populated interaction acceptance.
4. Historical active-population growth is unavailable in reliable records. Account creation growth is deliberately shown instead. Department/communication preferences are unavailable where no canonical records exist. No invented history/consent is supplied.
5. Representative-volume query benchmarks, multi-replica deployment/rate limiting and simultaneous owner-mutation stress acceptance were not run. Existing legacy unbounded compatibility endpoints are outside the new paginated People API. Remaining restrictive non-owner legacy service entry points must be included in role-specific acceptance before a broad non-owner rollout.
6. Prior final report records unresolved whole-monorepo/mobile critical/high dependency findings and moderate platform advisories. This pass did not alter dependencies or certify those findings resolved. Whole-product release requires their disposition and target-environment operational acceptance.

No new feature expansion is authorized by this report. The eight-module feature boundary is locked; **release scope freeze is withheld** because mandatory release gates have not passed. Future features belong in the post-MVP backlog. No automatic merge or deployment was performed.

---

## Preserved earlier verification history

# Platform Admin MVP final stabilization report

## Product experience follow-up — 5 December 2026

Added an evidence-based eight-step school launch checklist, directory readiness filtering, recent-school dashboard next actions and a visual creation wizard. School details now group Overview, Access, Curriculum, Support and Activity; support summaries exclude message bodies. Links preselect school distribution or school-name searches for subscription/support review. Curriculum Studio shows the next required action and can refresh saved progress after errors. Readiness is read-only and does not change access enforcement or impersonate school administrators.

The demo school was checked against PostgreSQL: 3/8 complete, next step administrator activation. Dashboard rendering of that result was observed in authenticated Chrome. Readiness tests reject temporary-password activation, expired/suspended access, foreign administrator roles, historical/revoked curriculum and conflicting current years. Current verification: 424 backend tests pass (44 skipped); 250 frontend tests pass (1 skipped); opt-in PostgreSQL HTTP test passes; targeted lint, TypeScript and backend/web builds pass. Evidence: `outputs/platform-final/readiness-*`. No database migration was needed. Provider release blockers documented below remain unchanged.

**Status: MVP BLOCKED — 5 December 2026 (Asia/Calcutta).**

The seven-module consolidation and the defects listed below are implemented. Automated checks, database-backed HTTP workflows and a real local text-generation check pass. Release freeze is withheld because real email delivery and image generation cannot be verified with the available deployment configuration. Full real-provider book production and mobile browser acceptance also remain open. Passing fixtures are not evidence of provider delivery or educational approval.

## Scope and preservation

- Continued on `feature/platform-admin-mvp`; no branch creation, switch, merge or deployment.
- Preserved the substantial developer changes already present at the start. This report describes the resulting workspace; it does not attribute all existing implementation to this stabilization pass.
- No live database reset, syllabus purge or destructive migration. Integration fixtures roll back their transactions. The migration verifier creates and drops only its randomly named disposable local database.
- Financial code, tables and protected backend endpoints remain preserved. Financial navigation and legacy financial pages are hidden from the MVP; subscriptions operate without creating invoices.
- Primary modules: Dashboard, Schools, Subscriptions, Curriculum Studio, Notifications, Support, Settings.

## Changes completed in this pass

| Finding | Resolution | Verification |
| --- | --- | --- |
| Reports, users and usage retained separate legacy entry points | Redirect reports into Dashboard, users into Settings and usage into Curriculum Studio | New route regression test; reports and usage observed in browser |
| Legacy billing/payment/invoice/pricing pages remained reachable | Redirect those pages to Dashboard; preserve financial implementation | Route regression tests |
| Reports included a receivables panel without matching operational data | Replace with access, school, curriculum and notification metrics | Frontend tests, browser reports inspection |
| AI settings existed as health text despite working configuration APIs | Wire provider/model/approved endpoint/timeout save and saved-provider test controls | Typecheck/build, provider API integration, browser test reports Available |
| AI metering could include null school IDs and unfinished/unmetered generations | Aggregate only completed, school-scoped records with provider token counts; select effective current plan | Real PostgreSQL HTTP regression includes null-school, pending and completed records |
| Expiry reminders could notify superseded subscription periods | Resolve current subscription per school before queuing reminders | New stale-period and repeated-run regression tests |
| Email HTTP success without acknowledgement was recorded as sent | Require a nonempty provider message ID; persist safe failure/retry otherwise | New missing-acknowledgement regression test |
| Distribution subject labels used the wrong content field | Use curriculum subject `label`; clear dependent selections and stale school data | Typecheck/build; guarded assignment integration |
| Distribution initially showed an empty state before data loaded | Add loading/error states and retry | Typecheck/build |
| Support status could show an optimistic value after failed save | Keep persisted status until the API returns successfully | Frontend checks; support API lifecycle integration |
| Several status summaries showed literal question-mark separators | Correct operational and health labels | Browser recheck |
| Existing execution integration fixture predated access hardening | Supply session version, valid subscription and verified guardian membership in rollback fixture | Both academic/execution integration tests pass |
| Shared compact platform layout needed consistency | Extend existing navy/teal styling, tab links, forms, tables and modal responsiveness | Desktop visual inspection; mobile acceptance remains open |

## Requirement and module assessment

“Verified” below identifies the stated test boundary, not exhaustive production acceptance. Backend and web build results apply to every module. No new database model was needed for the fixes in this pass.

### Dashboard

- **Classification:** implemented and verified for operational aggregation, zero-data states and nested reports.
- **Frontend:** seven-entry navigation, overview/report links, operational cards, attention links, activity and accurate empty states observed in authenticated Chrome. Navy sidebar and teal accents inspected visually.
- **Backend/database:** existing overview uses persisted School, subscription, curriculum, job, notification and audit records. HTTP fixture confirms receivables are absent.
- **Integration/evidence:** `platform-mvp.test.js`, `platform-mvp.integration.test.js`, browser checks. Replaced defective financial report panel and legacy report routing.
- **Risks/blockers:** populated browser dashboards and narrow/mobile layouts have not received end-to-end acceptance. No module-specific provider blocker.

### Schools

- **Classification:** implemented and verified through transactional HTTP integration; populated UI acceptance remains incomplete.
- **Frontend:** school directory filters and empty state load; creation/detail/admin actions and adoption history remain under Schools. Existing tests cover safe school detail links and contracts.
- **Backend:** creation atomically provisions school, admin, entitlements, onboarding, subscription, audit and welcome outbox. Injected outbox failure rolls back school and user. Duplicate slug and malformed email fail. Tests exercise update, suspension/reactivation, administrator replacement and reset, forced password change and old-session rejection.
- **Database:** School, User, scoped roles, program entitlements, onboarding, subscriptions and adoption records preserved. Slug uniqueness and transactional rollback verified against PostgreSQL.
- **Integration/evidence:** platform HTTP fixture, school/file-isolation and authorization tests. Password hashes are excluded from school response projections. Onboarding lifecycle includes existing service/tests; no claim that every wizard screen was clicked.
- **Risks/blockers:** real administrator welcome email is blocked by missing email provider. No persistent sample schools were added solely for browser testing.

### Subscriptions

- **Classification:** implemented and verified at rules/API/database boundaries.
- **Frontend:** access-oriented module loads and shows correct empty state; tests cover effective status, grace and entitlement presentation without invoice language.
- **Backend:** trial, monthly, quarterly, half-yearly, yearly and custom rules; renewal/replacement, scheduled validity, extension, suspend/restore/cancel, modules and history. Date-bound access is enforced on the backend without waiting for a scheduler. Plan prices are not read during access assignment.
- **Database:** per-school row locking prevents competing assignments; audit/outbox written transactionally. HTTP fixture verifies renewals and future cancellations preserve appropriate access, expired access is denied, and no invoices are created.
- **Integration/evidence:** `platform-subscriptions.test.js`, platform HTTP fixture and reminder tests. Fixed reminders targeting superseded periods.
- **Risks/blockers:** subscription filtering/effective-state calculation still loads candidate records in application memory; benchmark before large deployments. Real email reminders remain blocked by provider configuration.

### Curriculum Studio

- **Classification:** implemented and verified with deterministic integration and one real text-generation smoke; complete real-provider book acceptance is incomplete.
- **Frontend:** library/syllabus/books, school distribution and AI usage are nested here. Authenticated browser shows upload-first library and accurate empty states; nested usage loads. Distribution now uses correct subject labels and resets dependent selections.
- **Backend:** existing source/provenance checks, extraction/index editing and locking, jobs, draft resources, educator review, publication, book manifests, immutable versions and scoped adoption remain in use. Integration exercises provenance, review gates, joint publication, hybrid/owned adoption, upgrades and private resource access. Individual topic jobs, regeneration and deduplication have automated coverage; no synthetic success substituted for an unavailable provider.
- **Database:** curriculum/template/version/resource/adoption/mapping and AI job records remain relational and revision checked. Distribution validates active school, published version, program, subscription and school mappings; duplicate assignments are rejected. School detail preserves adoption records.
- **PDFs:** automated tests render/parse real A4/A5 PDFs and verify book navigation and PNG page rendering. This verifies renderer behavior, not visual approval of a complete newly generated school book.
- **Real AI:** local Ollama `qwen3.5:4b` generated structured content in 34,431 ms; output/provenance persistence verified in a rollback transaction. Nothing was published or educator-approved by that test.
- **Integration/evidence:** curriculum, studio workflow, execution and academic lifecycle integration logs; book publishing/PDF tests in backend suite; `ai-live.txt`.
- **Risks/blockers:** no ComfyUI workflow configured, image health false. Actual generated image persistence cannot be accepted. A full uploaded source → all subject books → educator approval → A4/A5 visual review → school preview/adoption journey with real providers remains an acceptance gate. The optional long-running book-live suite was not enabled; skipped tests do not satisfy this gate.

### Notifications

- **Classification:** implemented and verified for queue/in-app and controlled adapter behavior; real email delivery blocked.
- **Frontend:** Overview, Templates, Announcements, Delivery Logs and Configuration load; browser accurately says email is not configured.
- **Backend:** plain-text templates, preview/dispatch, duplicate request keys, in-app records, durable database queue, claims, attempt history, stable provider idempotency keys, bounded HTTP timeout, exponential retry and stale-lock recovery. Fixed missing acknowledgement and stale subscription-period reminders.
- **Database:** Notification, templates and delivery attempts persist work across process lifetimes. Claim/retry/recovery code and tests cover durability mechanisms; an actual operating-system restart during a live email request was not tested.
- **Integration/evidence:** notification unit tests and transactional platform HTTP fixture cover scoped dispatch, deduplication, in-app processing, safe failures and retries. Email adapter tests use a controlled response, not a real provider.
- **Risks/blockers:** `NOTIFICATION_EMAIL_ENDPOINT` is absent. No real email was sent. SENT means provider acceptance; no delivery-receipt callback integration is claimed. Configure the adapter and verify delivery to a controlled recipient, retries and restart recovery before release.

### Support

- **Classification:** implemented and verified for queue and scoped HTTP lifecycle.
- **Frontend:** search/status/priority controls and empty state observed; existing thread/reply/internal-note UI reused. Fixed status display after failed saves.
- **Backend/database:** support tickets/messages preserve priority, status, resolution and audit. School account-access endpoints remain available during subscription restriction. HTTP tests verify public replies, internal-note exclusion and school isolation.
- **Integration/evidence:** platform HTTP integration and web rendering suite.
- **Risks/blockers:** no populated browser thread walkthrough; external email notification depends on the missing provider. No separate code blocker found in reviewed flow.

### Settings

- **Classification:** implemented and verified at API/build boundaries and selected authenticated browser tabs.
- **Frontend:** General, Account and Security, Educational Programs, Subscription Defaults, AI Configuration, Notification Configuration, Audit Logs and System Health are nested under Settings. Provider fields and test button now work; browser reported Ollama Available. Health reports backend/database available and email not configured.
- **Backend/database:** validated allowlisted public settings, platform users/recovery, audit pagination and provider configuration. Secrets stay in backend deployment configuration; configuration APIs expose descriptors, not API keys. Unapproved provider URLs are rejected. Existing session/reset handling is exercised by HTTP security fixtures.
- **Integration/evidence:** platform AI-configuration and HTTP tests, targeted lint/typecheck/build, native browser provider/health checks.
- **Risks/blockers:** configuration propagation between multiple backend replicas is not verified; coordinate refresh/restart operationally. Process-local authentication rate limiting needs shared ingress enforcement for multi-instance deployment. No production secret rotation was performed.

### Deferred financial functionality

Billing, payments, invoices and pricing are deferred. Existing code and data were preserved; primary navigation and legacy financial pages do not expose them. Backend authorization remains in place. No new financial feature or automatic billing dependency was introduced.

## Security, data and consolidated review

Reviewed associated platform controllers/services/DTO boundaries, access guards, school/admin actions, notification worker, curriculum assignment/publication boundaries, Prisma schema and seven existing additive platform migrations, web routes/forms and regression tests. Authorization tests exercise super-admin restrictions, tenant IDs, scoped roles, revoked sessions, school status, expiry/modules, guardian ownership and verified school membership. Private resource and media tests exercise foreign-school denial and safe response headers. Upload/source validation remains in existing guarded infrastructure; this is not a penetration-test certification.

Schema validation succeeds; all 83 migrations are already applied. The isolated migration script loaded the current schema and checked required columns/tables; **zero migrations were pending**, so this run does not prove replay of those seven migrations against a pre-platform database. No migration was applied to the live database in this pass. Existing constraints include subscription date/grace checks, notification-attempt uniqueness and indexed queue scheduling.

No unresolved critical/high application-code defect was identified in this review. Targeted backend/web production dependency audit reports **0 critical, 0 high, 7 moderate** advisories. Remaining moderate packages include NestJS, file-type, qs and ExcelJS/uuid; resolution needs compatibility assessment, not an untested framework-major upgrade. Root-workspace audit additionally reports **1 critical and 10 high**, primarily in mobile/Expo tooling; this blocks any claim that the entire monorepo is security-clean. Mobile dependencies were not changed as part of Platform Admin stabilization.

Maintainability: reused existing components and provider adapters; no framework replacement. Performance limitations include in-memory effective-subscription filtering, unbounded compatibility list endpoints and cumulative rather than per-period token display. Run representative-volume and multi-replica tests before scaling. Broad existing developer changes remain uncommitted and require normal review before freeze.

## Executed evidence

All paths are relative to repository root under `outputs/platform-final/` unless stated otherwise.

| Check | Result | Artifact |
| --- | --- | --- |
| Baseline backend | 417 pass, 44 skip, 0 fail (461 discovered) | baseline-backend.txt |
| Baseline web | 246 pass, 1 skip, 0 fail (247 discovered) | baseline-web.txt |
| Baseline targeted lint | 2 workspace tasks pass | baseline-lint.txt |
| Final backend tests/build | 419 pass, 44 skip, 0 fail (463 discovered); TypeScript build succeeds | backend-tests.txt |
| Final web tests | 247 pass, 1 skip, 0 fail (248 discovered) | web-tests.txt |
| PostgreSQL/HTTP platform, curriculum and Studio | 3 pass, 0 skip/fail; transactions rolled back | integration-tests.txt |
| Additional academic/execution integration | 2 pass, 0 skip/fail after fixture correction | academic-integration-tests.txt |
| Real Ollama structured generation/persistence | 1 pass, 0 skip/fail | ai-live.txt |
| Targeted ESLint | backend/web tasks pass; scripts intentionally cover platform/auth/school/notification scope, not every repository file | lint.txt |
| Web TypeScript | `tsc --noEmit --project apps/web/tsconfig.json` succeeds | web-typecheck.txt (empty on success) |
| Web production build | Next.js production compilation/type validation/static generation succeeds | web-build.txt |
| Prisma | valid schema; 83 migrations, up to date | prisma-validate.txt, migration-status.txt |
| Isolated migration/schema copy | pass; 0 pending migrations | migration-isolation.txt |
| Scoped production dependency audit | 7 moderate, no high/critical | platform-production-audit.json |
| Root production dependency audit | 32 total: 1 critical, 10 high, 14 moderate, 7 low | production-audit-retry.json |
| Authenticated desktop browser | seven workspaces, reports, AI usage, provider test and health observed via native Chrome fallback | browser-verification.md |

The browser extension host was unavailable; the bundled computer-use skill's native Windows fallback succeeded using the existing authenticated session. Browser checks were read-only except the saved-provider health-test action. They are desktop smoke checks, not a complete automated browser regression suite. Empty live catalogue/school data limits populated browser coverage. Unit-suite skips remain skips even where separate opt-in suites were subsequently executed; results above must not be summed as unique tests.

Production web build exits successfully with warnings that the Next.js ESLint plugin is not configured and an edge-runtime page cannot be statically generated. Dedicated ESLint and TypeScript commands pass; Next-specific lint rule coverage is not claimed. PowerShell records native stderr warnings with a `NativeCommandError` wrapper in the captured build log even though the build exit code is zero.

## Release gates still open

1. **Email:** configure protected email adapter credentials/endpoint and a controlled test recipient; verify actual delivery, failed/retried attempts and recovery across application restart.
2. **Images and complete books:** install/configure reviewed ComfyUI workflow/model; verify real image generation and durable resource retrieval. Complete a real uploaded-source subject-book run and visually inspect exported A4/A5 pages with educator review before publishing.
3. **Browser acceptance:** exercise populated school/admin, subscription, support, distribution and school preview/adoption screens, including narrow/mobile viewports and validation failures. No browser success is claimed for flows verified only by HTTP tests.
4. **Deployment/security acceptance:** review moderate backend/web advisories and deployment topology/rate limiting; remediate the root mobile dependency critical/high advisories before a whole-monorepo release. Validate backups/recovery and operational provider configuration in the target environment.

The software fixes are reviewable and local tests are passing. The Platform Admin MVP must not be labelled READY or frozen for release until these gates are satisfied. No production delivery, generated-image success or educational approval has been fabricated.

# Curriculum Studio implementation

## Book-first publishing implementation - 30 November 2026

This section supersedes the seven-tab interface described below. Scope remains DAVI Super Admin and the reusable publishing pipeline; no school onboarding, adoption, planning, execution, parent, notification, billing or dashboard workflows were added.

### Audit and architecture reused

The existing route, DAVI shell, canonical class/methodology metadata, upload/extraction/OCR, source evidence, educator transitions, resources, media adapters, shared PostgreSQL worker, private storage and PDFKit engine were inspected and reused. PostgreSQL is the actual durable queue in this repository; Redis and another generation engine were not introduced. Existing models and the three previously deployed immutability/manifest migrations remain authoritative. This increment adds **no database model or migration**, and preserves existing publications and adoption references.

### Frontend

- Four primary steps: Upload Syllabus, Syllabus Preview, AI Book Studio, Review & Publish. Completion and restrictions use persisted source, version, resource and book states.
- Book-oriented catalogue: class/method filters, title search, age/language/version/subject/book counts, published access and secondary history/delete actions. Delete retains the existing audited archive behavior.
- Minimal upload with drag-and-drop/file selection, filename/size, optional age/duration/description, preserved originals and automatic queued index preparation. Original source replacement remains draft-only and is accessed through the source step/drawer.
- PDF-style syllabus and educational-book readers use the actual downloadable PDFs, not separately authored mock pages. Controls include cover/contents/chapter/topic navigation, current-page highlighting, fit page/width, zoom, fullscreen, download/print, keyboard arrows and desktop two-panel spread. Mobile collapses the spread to one panel. The main reader displays authenticated PNG pages rasterized from the exact PDF, with a bounded in-memory page cache. Single-page and two-page layouts therefore show individual pages without depending on a native PDF plugin. Expandable outline navigation uses actual rendered subject/unit/topic destinations. Interactive browser verification and page thumbnails remain outstanding.
- Three prominent book choices (Student Learning, Activity Workbook, Teacher Handbook); assessment and curriculum index are secondary. Generation uses curriculum/class/subject/chapter scope, an optional topic within the selected chapter, language and illustration/activity/audio/video options. There is no default list of technical resource types.
- Collapsible progress groups actual latest attempts for text, illustration, activities, audio, video and rendering; old failed attempts remain in advanced history. Failed stages can be retried without destroying successful content.
- Contextual page-resource drawer maps rendered outline destinations to source topics. Existing text editing/revisions, semantic page headings/text/steps, individual regeneration, media preview, rejection and educator approval are reused. PNG replacement creates an audited new illustration draft, preserving the previous resource. Draft text corrections now also record an audit event. A fresh preview is required after corrections; a published file is never edited in place.
- Existing index editor, provenance decisions, educator review, detailed resources/jobs and history are secondary drawers. Dialogs restore focus, trap keyboard focus, support Escape and prevent background scrolling. Approval explains qualifications/notes/attestation and moves to Book Studio after the actual educator transition.

### Backend and semantic rendering

- New authenticated POST /curriculum/studio/versions/:id/generate-book expands a book request into existing independent topic/resource/media jobs, then queues CURRICULUM_BOOK assembly with explicit dependencies. It does not generate a whole annual book in one LLM request.
- New protected page endpoints GET /curriculum/versions/:id/book-pages/:page and GET /curriculum/media/:id/pages/:page rasterize the same PDF after the existing access check. POST /curriculum/media/resources/:id/illustration accepts a validated replacement PNG into a new draft.
- New GET /curriculum/versions/:id/book-navigation reads destinations/page counts from the same renderer used for syllabus PDFs. Existing book assembly now supports validated topic scopes, languages and draft previews; subject books and combined books share one rendering pipeline.
- Optional bookPlan extends the existing validated educational package. It stores stable semantic block IDs, supported templates, vocabulary/dialogue/steps/activities and structured illustration purpose/scene/objects/action/accessibility/constraints. No executable HTML/CSS/JavaScript is accepted as page layout. Book-plan prompt v2 enforces unique block identifiers and native Tamil script for regional Tamil vocabulary/dialogue items, with source-scope-constrained examples from the supplied requirements; educator review also rejects Tamil plans containing only transliterations.
- Compact page-plan requests use the existing local facade. The server derives compatible educational-package fields from validated semantic blocks, avoiding a second large teacher/student package in every request. AI_BOOK_REQUEST_TIMEOUT_MS defaults to 300000 for slow local hardware. Teacher/activity/assessment resources remain independent existing types.
- Subject styles use stable subject/domain metadata with legacy label matching, plus explicit per-edition administrator overrides and a custom fallback. Nine registry styles cover language, mathematics, practical life, sensorial, discovery, regional language, creativity, social-emotional and custom areas. Manifests pin style/template versions. Shared typography, palette, illustration direction, age guidance and placement metadata accompany style-specific layouts: vocabulary tiles, dialogue bubbles, ordered step panels, comparison cards, discovery pages and creative workspaces.
- Exact mathematics uses deterministic drawing. Counting 1-5 renders each numeral with precisely that many programmatically drawn apples; source-named geometric shapes remain exact. General illustrations use semantic scenes through the existing ComfyUI adapter, without embedded text or unrelated stock substitutions.
- Draft assembly can include unapproved resources and records missing approvals/optional omissions. Resources are never auto-approved. Publication still checks complete approved topic coverage, approved book manifests, educator review, immutable resource/media references and database joins. Combined or multiple subject editions must cover all curriculum topics. PDFs record SHA-256 checksums; no invalid localhost QR links are emitted. Edition title, A4/A5 size and academic edition can be customized. Selected illustration/activity/audio/video inclusions are pinned; obsolete drafts and unselected optional resources do not incorrectly block approval.
- Audio remains actual local TTS. Video composition only runs with existing approved image/narration assets; otherwise the request records an awaiting-review explanation. Re-run after asset approval to compose video. A script is never reported as a video.

### Files changed in this increment

Frontend: route page.tsx, book-studio.tsx, advanced.tsx and studio.css under apps/web/app/(admin)/davi/curriculum-studio; components publishing-reader.tsx, publishing-dialog.tsx, studio-upload.tsx and studio-workflow.tsx; curriculum-studio.test.js.

Backend: curriculum/studio-workflow.controller.ts, studio-workflow.service.ts, studio.schemas.ts, curriculum.controller.ts, curriculum-jobs.service.ts, curriculum-media.service.ts, local-media.providers.ts, syllabus-book.ts, accurate-illustration.ts; new subject-book-styles.ts and book-page-layout.ts; book-navigation.ts and curriculum-media.controller.ts, plus curriculum-resources.service.ts. Tests: book-publishing.test.js, book-publishing.live.test.js and studio-workflow.integration.test.js. Configuration: .env.example and config/comfyui-image-workflow.example.json. This report is the documentation update. Unrelated pre-existing working-tree edits were preserved.

### Provider setup and current limits

Ollama /api/tags confirms qwen3.5:4b. NVIDIA reports RTX 3050 Laptop, 4096 MiB total VRAM and about 1408 MiB free while the text model is loaded. ComfyUI localhost:8188 is unreachable; no local image checkpoint/workflow is configured. The example workflow uses an administrator-selected installed MODEL placeholder; no unreviewed model was downloaded or enabled. Configure COMFYUI_IMAGE_WORKFLOW, IMAGE_MODEL and the service URL, restart the backend and verify a real PNG before demonstrations requiring general illustrations. Exact mathematical images remain available. Existing Windows English narration and FFmpeg adapters remain enabled; Tamil narration is not configured.

This is **not a claim that all visual acceptance criteria are complete**. General illustrated language/practical-life/nature pages depend on the missing image provider. Reader interaction, mobile browser behavior and professional demonstration screenshots still need an available browser host. Real educator review remains a human responsibility.

### Verification

- Backend build and web strict type checking passed during implementation; production Next build passed all 55 routes.
- Backend regression suite: 409 passed, 42 skipped, zero failures (451 total). Curriculum frontend: 26 passed. Full frontend: 241 passed, one skipped, one known unrelated dashboard router-mock failure. Root lint ran but executes zero configured tasks, so no lint coverage is claimed.
- Serial database integration: all three existing lifecycle/tenant/HTTP suites passed. Extended HTTP coverage verifies the simple book action, independent jobs, draft assembly with missing approvals, style manifests and actual rendered navigation. Existing immutable publication and adoption regression checks remain intact.
- Initial actual-provider page-planning requests timed out at the generic 120-second limit. The request was reduced to compact semantic output and an explicit book timeout added. Only isolated verification jobs were cancelled/restarted; no live catalogue jobs or records were changed.
- Actual-provider verification passed: nine representative topics across all seven learning areas, followed by a fresh native-script validation run that reused completed resources and regenerated only the regional-language topic. The first representative run took about 21 minutes; the focused native-script run took about 153 seconds. Current-renderer visual QA inspected all nine topic pages, cover/contents, practical-life sequences, Tamil glyph shaping, creative workspace and references. The combined representative A4 draft is 19 pages; the A5 mathematics subject draft is eight pages. A complete 56-page annual draft also assembles all 36 original topics using existing saved resources, without generating the other annual topics again. The opt-in test uses the existing isolated studio_verify_* schema and the actual uploaded Playgroup PDF; it targets nine representative existing topics across seven learning areas, not the entire annual curriculum. Outputs remain private under .tmp/studio-verification/artifacts; automated fixture reviews are not real educator approval.

### Acceptance status

Implemented and covered by automated checks: upload/source preservation, extraction/index review, locked approval gate, four-step workflow, simple topic-based book generation, semantic/style validation, scoped annual/subject assembly, deterministic mathematics, draft preview, resource editing/regeneration/retry, educator gates, immutable publication and compatibility.

Verified with actual files: representative semantic page output, seven rendered subject styles, exact mathematics, combined/subject PDFs, page destinations and native Tamil glyph shaping. Blocked by local setup: actual general AI illustrations and Tamil narration. Requires browser walkthrough: reader spread/page interaction, responsive visual QA and page-context selection. Audio/video use previously verified adapters; the new book option correctly exposes asset-review prerequisites rather than claiming an unrendered video.



### Final evidence and acceptance matrix

- Actual preview files: [19-page representative draft](../output/pdf/davi-book-first-representative-draft.pdf), [eight-page mathematics subject draft](../output/pdf/davi-mathematics-subject-draft.pdf), [56-page annual draft with all 36 source topics](../output/pdf/davi-annual-learning-draft.pdf), [rendered page contact sheet](../output/pdf/davi-book-first-contact.png).
- Draft examples include actual local AI output with explicit administrator corrections to inaccurate wording, supervision, handwashing steps and emotion guidance. These corrections were made only in the isolated fixture through the audited editing service. No real educator sign-off is implied, and no fixture was published to the live catalogue.
- Backend build, Next production build, strict type checking and git diff whitespace checks passed. Prisma validation passed; all 76 existing migrations are applied. There are no new migrations for this increment.
- The final three database suites pass. Fixtures now use separate advisory locks and restrict queue claims/interruption checks to their fixture users, so an active local application's jobs are not processed by rollback tests.
- Reports: output/book-first-backend-full.txt, book-first-integration-tests.txt, book-first-web-tests.txt, book-first-web-full.txt, book-first-web-build.txt, book-first-live-tests.txt, book-first-live-native-tests.txt, book-first-pdf-qa.txt and book-first-annual-qa.txt. Root lint runs zero tasks; full frontend retains one unrelated dashboard useRouter mock failure.
- The dedicated Chrome localhost walkthrough was attempted again; the browser access host is unavailable. No interactive browser validation or UI screenshot is claimed. An earlier unrelated Chrome capture was rejected by automatic approval review for private-content exposure and was not retried.

| Acceptance criteria | Status and evidence |
| --- | --- |
| 1-6 Upload, extraction, preview, class/subject access, corrections and index lock | Implemented; HTTP lifecycle, existing actual PDF source and locked-index gates verified. |
| 7-9 Simple book action, structured content and distinct styles | Implemented; actual nine-topic/seven-area generation and 19-page rendering verified. |
| 10 Actual general AI illustrations | Blocked: no reachable/configured local ComfyUI service/checkpoint. Text-only drafts remain explicitly marked. |
| 11 Mathematical accuracy | Exact programmatic 1-5 apple quantities and named geometry inspected. |
| 12-13 Illustrated practical-life and language pages | Semantic sequences/dialogue/vocabulary layouts verified; general topic illustrations remain blocked. |
| 14 Tamil rendering | Native script is enforced for new regional plans and review; actual PDF glyph shaping visually verified. Language accuracy still requires the designated educator. |
| 15 Age appropriateness | Age-aware prompts, supervision and educator gates implemented; examples received explicit draft corrections, not an automatic quality certification. |
| 16 Audio/video previews | Existing actual English WAV/H.264-AAC MP4 verification retained; book options respect provider availability and reviewed asset prerequisites. Tamil audio unavailable. |
| 17-19 Assembly and page/chapter access | Actual combined/subject PDFs and protected individual PNG pages verified; interactive browser controls remain unverified. |
| 20-22 Editing, regeneration and independent retry | Existing services extended, audited and integration-tested; semantic page title/text editing and new image draft replacement supported. |
| 23-26 Annual/subject books, export and pagination | Current 56-page/36-topic annual, 19-page representative and eight-page subject drafts rendered; contents/destinations reflect actual PDF pages. |
| 27-30 Educator approval, immutable editions and compatibility | HTTP/DB immutability, publication coverage, source/history/adoption and existing school regression suites pass. |

Overall: the book-first workflow is implemented and tested within the available local capabilities. General illustrated-book visual acceptance and interactive browser QA remain incomplete; the implementation is not declared fully demo-ready.

## Final index-to-publishing workflow — 30 November 2026

This section supersedes the upload-only catalogue scope below. The latest requirements authorize educational content and media generation in Super Admin after educator approval locks the academic index. School onboarding, adoption, planning, classroom execution, parent workflows and notifications were not expanded.

### Audit and reuse

The implementation reuses `CurriculumTemplate`, `CurriculumVersion`, `CurriculumReview`, `CurriculumResource`, `CurriculumMedia`, `AiGeneration`, the existing local AI facade, PostgreSQL durable queue, private storage, JWT guards, role/tenant checks and audit service. The approved version state is the index lock; it is not conflated with resource approval. Existing global versions, school adoptions and legacy resource formats remain supported. No second text/image/audio/video engine was introduced.

There is no separate global methodology/class master table in this repository. `GET /curriculum/studio/configuration` reuses saved canonical curriculum metadata and stable identifiers, with the existing class/method defaults. Additional configured classes and explicit multi-class source headings are supported. A book edition is an existing versioned `CurriculumResource` of type `BOOK_*`; its structured immutable manifest is protected by the new `CurriculumBookResource` join and restrictive foreign keys, rather than a competing book/resource database.

### Implemented workflow

- Catalogue: class navigation, methodology/search/status filters, source title, age, languages, subject/unit/topic counts, required-content approval progress, book availability, update date, preview, editing, generation, review, history and archival. Archived/deleted versions are available through the Archived status filter; Delete remains an audited soft archive.
- Upload: PDF, DOCX and UTF-8 TXT, with the existing 5 MB limit, PDF page and expanded DOCX limits. Original bytes, filename, SHA-256 checksum, source pages, OCR flags and extracted text remain private. Source replacement is draft-only. Legacy structured JSON import remains available through its existing API, outside the main upload flow.
- Document processing: native PDF/DOCX/TXT extraction; local Tesseract OCR for scanned pages, using installed traineddata only, confidence checking and page/time limits. Scanned Tamil requires a local Tamil model and an explicit OCR language configuration. No OCR model is downloaded automatically.
- AI index: queued local-model classification into class, subject, unit, topic and subtopic. Source paragraph wrapping and semicolon-separated items are normalized without authoring syllabus topics. Every source item must have a schema-required assignment; classes/subjects/units are constrained by known identifiers and explicit source organization. Excluded headings/metadata, ambiguity, duplicate topics, new class age ranges and long source detail are reviewable warnings. Topic wording, ordering, evidence and page references are retained. Index extraction does not generate activities, teaching instructions or media.
- Index reader: class/subject sidebar, source comparison, evidence, hierarchical numbering, search, expand/collapse, warning review and printable index. Draft tools support adding/removing/editing/reordering subjects, units and topics, and moving topics between units. Administrator additions have a separate origin/reason; reprocessing preserves them and explicitly warns that source-derived corrections will be rebuilt.
- Index locking: designated qualified educator review and attestation remain mandatory. A completed extraction record must match the version and current source. Warning review must be saved before approval. Locked content is immutable. New drafts copy source and validated index provenance, so administrators can revise a reviewed hierarchy without losing it or unnecessarily regenerating it.
- Generation: topic, selected topics, unit, subject, class and whole-curriculum selections decompose into independent existing durable jobs. The selected resource type gets a validated structured package with only applicable components; absent components are represented as empty values. Requests include the locked scope, age, methodology, language, source evidence, duration and reviewer feedback. No syllabus hierarchy is mutated by content generation.
- Library: text/student content/objectives/instructions/lesson plans/activities/stories/rhymes/pronunciation/assessment/checklists/home/parent/book blocks and teacher guides; ComfyUI illustration adapter; deterministic exact mathematical PNG illustrations, printable worksheets and number flashcards; local narration; storyboard and FFmpeg composition. Appropriate resources can be recommended in structured outputs. Approved compatible resources can be reused across versions only when topic content, objectives, age, methodology and language match, with source-resource links and an audit event. School-private resources are excluded.
- Review: resource views include learning content, illustrations, videos, activities, worksheets, teacher guides, audio, assessments, parent guidance and book previews. Actual protected files are fetched for playback/preview. Text packages can be corrected; media is regenerated into a new draft to avoid mismatched files/specifications. Educators can approve or reject, record feedback and compare linked resource versions. Regeneration accepts feedback and affects only the selected resource.
- Publishing: deterministic Curriculum Index, Student Learning, Student Activity, Teacher Handbook and Assessment/Observation books; A4/A5, Unicode typography, child/teacher layouts, approved PNGs, actual rendered page numbers, outlines and chapter navigation. Books retain all academic topics; missing/unapproved applicable content is identified in drafts. Cover, contents, chapter selection, page controls, zoom, fullscreen, download and print are available in the reader. Private/local media has no externally valid access URL, so no localhost/broken QR codes are emitted.
- Final publication: the backend requires educator-approved book editions, complete required topic resources and compatible immutable resource/media manifests. Version and resource publication is transactional and audited. The old resource-publish endpoint cannot bypass book checks. Existing source documents, old versions, old resource bodies and school adoption references remain intact.

The main detail navigation is **Source Syllabus → Curriculum Index → Content Generation → Generated Resources → Book Preview → Review and Publish → Version History**, with a current-stage summary. The existing queue's `PENDING` state represents queued work; Processing, Completed, Failed, Cancelled and Skipped are durable or explicitly recorded. Interrupted processing is made visible as Failed and can be retried. Generation remains serialized by the existing advisory-lock worker and shared provider semaphore, appropriate to the local hardware; concurrency settings continue to bound provider work.

### Migrations and endpoint changes

Non-destructive migrations:

1. `202611300001_studio_resource_immutability`: protects approved/published resource bodies and scope.
2. `202611300002_studio_media_immutability`: prevents mutation/deletion of approved media references.
3. `202611300003_studio_book_manifest`: adds the restrictive book-resource join, protects approved manifests, and backfills valid existing book references where present.

Prisma schema changes add only `CurriculumBookResource` and its two relations on `CurriculumResource`. Existing curriculum snapshots gain optional validated Studio metadata and source provenance fields. No existing database records are destructively deleted.

New authenticated platform endpoints:

- `GET /curriculum/studio/configuration`
- `GET /curriculum/studio/versions/:id`
- `POST /curriculum/studio/versions/:id/index`
- `POST /curriculum/studio/versions/:id/generate`
- `POST /curriculum/studio/versions/:id/books`
- `POST /curriculum/studio/versions/:id/publish`
- `POST /curriculum/studio/jobs/:id/retry` and `/cancel`
- `POST /curriculum/studio/resources/:id/reject`

Existing source import/download, version editing/transitions/copying, resource review/versioning and media download endpoints are reused. Media requests now accept a global `versionId` as an alternative to the existing school `adoptionId`; global requests require an approved or published master version. Legacy master DOMAIN/IMPORT authoring remains disabled; the new index handler performs source-only classification.

### Local setup and verified provider configuration

Run `prisma generate`, `prisma migrate deploy` and the backend/web build scripts before starting the updated application. `.env.example` documents configuration; backend environment changes require restart.

- Text: `AI_PROVIDER=ollama`, `AI_BASE_URL`, `AI_MODEL`, `AI_REQUEST_TIMEOUT_MS`, `AI_MAX_RETRIES`, `AI_MAX_CONCURRENT_REQUESTS`, `GPU_MAX_CONCURRENT_JOBS`. The inspected local installation has `qwen3.5:4b`; the host reports 24 GB RAM and 20 logical CPUs, and Ollama reports a 4,096-token context with roughly 2 GB of the loaded model in VRAM. Full hardware inventory queries were denied. The selected eight-item index batches and concise per-resource output bounds reflect observed local limits. Health now checks that the configured model is actually installed.
- Queue: `AI_STUDIO_DAILY_LIMIT` defaults to 1,000 for platform requests; existing school quotas are unchanged. `CURRICULUM_INDEX_BATCH_SIZE` defaults to eight.
- Images: `IMAGE_PROVIDER=comfyui`, `COMFYUI_BASE_URL`, `COMFYUI_IMAGE_WORKFLOW`, `IMAGE_MODEL`. This host has no reachable/configured ComfyUI workflow/checkpoint. General model illustrations are therefore unavailable; exact source-based shape/counting PNGs work without it.
- Audio: existing Piper settings remain supported. An explicit `AUDIO_PROVIDER=windows-sapi` alternative uses installed Windows voices through the same audio interface. This host has verified `Microsoft David Desktop` English narration, configured with `SAPI_VOICE_NAME` and `SAPI_LANGUAGE=en-US`. The adapter checks voice availability/culture and uses structured stdin, without shell interpolation. No Tamil voice is installed/configured.
- Video: `VIDEO_PROVIDER=ffmpeg`, `FFMPEG_BIN`, `VIDEO_WIDTH`, `VIDEO_HEIGHT`, `MEDIA_REQUEST_TIMEOUT_MS`. A portable [FFmpeg Windows build](https://www.gyan.dev/ffmpeg/builds/) linked from the [FFmpeg download page](https://ffmpeg.org/download.html) was installed under ignored `.tools/ffmpeg/`, version 9.1, archive SHA-256 `b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd`. The native pipeline generated an actual PNG, WAV and 30-second H.264/AAC MP4 at 640×360. FFprobe confirmed both streams and 30.000000-second duration.
- OCR: `CURRICULUM_OCR_MODEL_DIR` and `CURRICULUM_OCR_LANGUAGE`; local English traineddata exists. Tamil scanned sources need `tam.traineddata` and `eng+tam`.
- Storage/fonts: existing `MEDIA_STORAGE_DIR`, storage abstraction, `SYLLABUS_PDF_FONT` and optional family. Nirmala UI is detected on this Windows host for English/Tamil glyphs. No paid-provider fallback was added.

### Verification and outstanding checks

The new HTTP integration suite exercises authentication, source upload, extraction provenance, warning resolution, educator locking, pre-lock generation rejection, resource review, incomplete-publication rejection, book assembly, joint publication, private PDF download and database immutability. Existing curriculum/adoption integration tests remain regression coverage. Queue-backed database suites must run serially because they share the advisory worker lock.

`test/studio-workflow.live.test.js` is explicitly opt-in (`DAVI_STUDIO_LIVE_TEST=1`). It reads the actual uploaded Playgroup PDF, creates a separate `studio_verify_*` schema, and stores files/checkpoints only under `.tmp/studio-verification/`. It uses actual local AI and media providers, validates all seven learning areas and 36 source topics, and retains committed checkpoints for resuming slow local verification. It does not publish into the live catalogue. Automated fixture review validates permissions/state transitions; it is not real educator quality approval.

The full actual-provider end-to-end test passed in 2,016 seconds: the uploaded Playgroup PDF was indexed into seven learning areas and 36 topics; all 36 Educational Text resources were generated and reviewed; Shapes illustration, English narration, worksheet, teacher guide, classroom activity and a real 30-second video were produced; Student Learning and Curriculum Index editions were assembled and published in the isolated verification schema. No test publication was made to the live catalogue. FFprobe verified H.264 640x360 video and AAC audio. Artifacts and resumable state are retained under `.tmp/studio-verification/`. Current-renderer PDF visual QA inspected covers, contents, chapter text, the Shapes illustration and references for the 45-page A4 student book and 14-page A5 index; sampled pages showed readable text and no clipping or overlap.

Validation: backend build and web type checking passed; Next production build generated all 55 pages. Backend suite: 401 passed, 41 skipped, zero failures (442 total). Curriculum frontend checks: 23 passed. Serial database integration suites: three passed. Full frontend suite: 238 passed, one skipped and one unrelated dashboard test failed because its router mock lacks `useRouter`. Prisma validation and all three new migrations passed/applied locally. Root lint ran but has no configured tasks, so it is not evidence of lint coverage. General ComfyUI illustration and Tamil narration remain unavailable on this host; exact source-based mathematical illustrations and English audio/video were verified.

Authenticated browser walkthrough remains unavailable: automatic review rejected capturing an unrelated Chrome window, and the safer dedicated-tab browser host was unavailable. No unrelated browser content was inspected. Existing frontend unit/rendering checks and production compilation are available; the broader frontend suite has a separate dashboard mock issue involving `useRouter`. Root `npm run lint` currently executes zero configured lint tasks.

### Files changed for this final scope

- Frontend: `apps/web/app/(admin)/davi/curriculum-studio/page.tsx`, `studio.css`; components `studio-upload.tsx`, `studio-source.tsx`, `studio-workflow.tsx`, `studio-hierarchy-tools.tsx`.
- Backend workflow: `studio-workflow.service.ts`, `studio-workflow.controller.ts`, `studio.schemas.ts`, `studio-document.ts`, `accurate-illustration.ts`, `book-navigation.ts` under `apps/backend/src/curriculum/`.
- Reused backend modules extended: `curriculum.module.ts`, `curriculum.controller.ts`, `curriculum.service.ts`, `curriculum.dto.ts`, `curriculum-import.controller.ts`, `curriculum-jobs.service.ts`, `curriculum-resources.service.ts`, `curriculum-media.service.ts`, `local-media.providers.ts`, `printable-resources.ts`, `syllabus-book.ts`; shared `academic-workflow/workflow-jobs.service.ts`, `ai/ai-provider.service.ts`, `ai/providers/provider.ts`, `ai/providers/ollama.provider.ts`.
- Persistence/configuration: `apps/backend/prisma/schema.prisma`, the three migrations above, `.env.example`, local ignored `.env`, `.gitignore` and provider registry notes.
- Tests: `apps/backend/test/studio-workflow.test.js`, `studio-workflow.integration.test.js`, `studio-workflow.live.test.js`, `curriculum-catalogue.test.js`, existing curriculum integration/import tests and `ai-provider.test.js`; `apps/web/test/curriculum-studio.test.js`.
- Documentation: this file. Existing unrelated working-tree changes were preserved.

## Catalogue redesign — 30 November 2026

Delete is now available on catalogue cards and in Version History, with confirmation. `POST /curriculum/versions/:id/delete` requires platform authorization and the current revision. It uses the existing ARCHIVED lifecycle state to remove the version from the active catalogue, respecting database immutability triggers. The version, original documents, educator reviews and school adoption references remain intact. A `CURRICULUM_VERSION_DELETED` audit event records the previous status and soft-delete semantics. Archived versions remain in the template's history and cannot be deleted twice. No migration is needed. The existing Archive action also removes the version from the active catalogue.

This section supersedes the historical generation workflows below. `/davi/curriculum-studio` now maintains prepared DAVI-owned templates. The catalogue offers Play School, Pre-KG, LKG and UKG, retaining mixed-age legacy access, with methodology filters, title, age range, languages, status, version and update date. Detail navigation has exactly Syllabus, Original Document, Review & Publish and Version History. AI generation, teaching resource management, methodology/category masters and raw JSON editing have been removed from this screen. Existing school workflows were not extended.

Upload accepts PDF, DOCX, UTF-8 TXT and existing structured DAVI curriculum JSON, up to 5 MB. The frontend reuses template creation and version editing, then calls `POST /curriculum/versions/:id/import` with multipart `structure=true` and the current `revision`. Failed uploads retain a recoverable draft. PDF/DOCX extraction reuses `documentText`; scanned PDFs need text recognition before import. Explicit `Subject:`, `Learning area:`, Markdown headings and `Unit 1:` headings classify the source. Otherwise verbatim lines are grouped as source content. Missing competencies, activities and teaching guidance remain empty; zero timing means unspecified and is hidden in reading/print views. Educators can correct headings, text and existing source guidance, reclassify topics between units and remove incorrect topics/empty units. JSON preserves its supplied hierarchy and metadata; it is validated against the existing schema, not generated.

Original file bytes, extracted text, filename and SHA-256 remain in private storage and the existing `CURRICULUM_SOURCE` records. `GET /curriculum/versions/:id/source/document` authorizes platform access and returns original bytes with private/no-store and nosniff headers. PDF originals have an embedded preview; other formats offer preserved text and original download. Draft copies preserve source records and storage references. No source records, adopted versions or existing school references are deleted. Uploads update only an unchanged DRAFT and atomically persist source/audit records. New and previously queued master DOMAIN/IMPORT AI generation requests are rejected; historical records and unrelated school APIs remain intact.

Desktop preview uses a subject sidebar and reading panel; mobile uses responsive subject navigation. Search covers the saved hierarchy and content. Existing A4/A5 syllabus PDF export is reused. The existing designated educator qualification, attestation, review and publication transitions remain authoritative. Published content is immutable, and new drafts do not update school adoptions.

No new Prisma models or migrations are required for this redesign. Deployments still need the repository's existing Curriculum Studio migrations. The schema validation now permits absent source guidance/competencies and unspecified timing, allowing transcription without invented content while retaining legacy snapshots. Previously populated snapshots remain valid.

Files changed for this redesign:

- Frontend route: `apps/web/app/(admin)/davi/curriculum-studio/page.tsx`, `studio.css`.
- Frontend components: `curriculum-studio-library.tsx`, `studio-upload.tsx`, `studio-source.tsx`, `subject-syllabus.tsx`, `syllabus-book.tsx`.
- Backend: `curriculum-import.controller.ts`, `source-structure.ts`, `curriculum.dto.ts`, `curriculum.service.ts`, `curriculum-jobs.service.ts`, `syllabus-book.ts` under `apps/backend/src/curriculum/`.
- Tests: `apps/backend/test/curriculum-catalogue.test.js`, `curriculum-catalogue.integration.test.js`, `curriculum-import.test.js`; `apps/web/test/curriculum-studio.test.js`.
- Documentation: this file. Existing unrelated working-tree changes were preserved.

Verification: backend compilation, web TypeScript checking and Next.js production build passed. Targeted extraction, private source access, revision races, JSON validation, real PDF/DOCX extraction, source-copy, publication, tenant isolation and adoption regression tests passed, including both rollback-only database lifecycle suites. The complete backend test run passed. The broader frontend run has one unrelated dashboard test failure (`school-command-center.test.js`: its mock lacks `useRouter`); Curriculum Studio tests pass. `npm run lint` ran but Turbo reports zero configured lint tasks, so there is no effective repository lint check. An authenticated browser walkthrough has not been performed. Extraction is deliberately conservative; educator review must correct document-specific wrapping or ambiguous headings.

## Fresh start and printable book editions

At the user's explicit request, the five previous master templates and six draft/in-review versions were removed from the local live catalogue, together with their two generation-history records. None had school adoptions, resources or active jobs. A complete pre-deletion backup is stored under `output/curriculum-backups/`. The catalogue was checked afterward: zero templates, zero versions and zero school adoptions. No user upload should be replaced by sample seeding.

The upload-first workspace and school preview now include a **Syllabus book · Print edition** panel. It produces A4 or A5 PDFs from the entire persisted syllabus snapshot, with cover, actual-page contents, subject chapters, units/topics, objectives, competencies, materials, activities, assessment, safety, source evidence, references and numbered draft/published footers. Export does not call an LLM or invent material to increase page count. Use Download PDF or Open for printing; booklet imposition is a printer setting, not native PDF imposition.

`GET /curriculum/versions/:id/book?size=A4|A5` reuses version authorization: platform users can export drafts, while schools can export only published versions. Invalid sizes are rejected. Configure `SYLLABUS_PDF_FONT` and optionally `SYLLABUS_PDF_FONT_FAMILY` on production hosts. Locally, the installed Nirmala UI collection supplies Unicode glyphs. Existing PDFKit was used because Python/ReportLab was unavailable; no dependency was added. PDF.js and the existing native canvas package rendered the resulting PDFs for visual QA. A4/A5 cover, contents, subject content and final reference pages were inspected, and pagination/content tests passed. Layout-test PDFs and PNGs under `output/pdf/` are synthetic test artifacts, not replacement live syllabuses.

## Current workflow: upload before generation

This supersedes the earlier direct-generation UI below. The DAVI Super Admin selects a class, uploads a PDF/DOCX/TXT syllabus, previews its extracted text, then explicitly selects **Generate from uploaded syllabus**. Uploading does not start AI. The original file and extracted text are stored privately; `CURRICULUM_SOURCE` records reuse the existing durable generation/history infrastructure. No migration is required.

`POST /curriculum/versions/:id/import` now saves the source and returns its preview. `GET /curriculum/versions/:id/source` restores it after navigation. A generation request uses action IMPORT with a sourceId belonging to that version; the server retrieves trusted saved source text instead of accepting replacement client text. Master DOMAIN requests without uploaded source are rejected. Generated content remains a draft for review/publication.

Schools have a **Preview DAVI syllabuses** entry even when a school curriculum already exists. The catalogue displays only published versions, opens a complete subject-wise preview and passes the selected version into the adoption wizard. Neither source uploads nor unpublished AI drafts are exposed to schools. No existing curriculum was automatically approved or published.

Upload-first verification: five deterministic source/upload tests and eighteen curriculum UI rendering tests passed; the Next.js production build and TypeScript checks passed. The live Ollama test rejected an underspecified two-sentence source as insufficient. A fuller original LKG syllabus upload then generated a valid draft in 70,496 ms; its real draft teaching resource generated in 63,467 ms. The complete rollback fixture passed in 134,311 ms. Synthetic test fixtures were not published. Database queue suites must run after the live test, because its advisory worker lock intentionally serializes generation; concurrent queue fixtures can otherwise remain pending.

## Simplified class-based studio — 29 November 2026

The platform landing page now groups syllabuses by teaching approach, starting with Montessori and four class cards: Play School, Pre-KG, LKG and UKG. Mixed-age Montessori remains available in an expandable section. Each class offers Add manually, Import and Generate with AI. Saved category/methodology metadata drives grouping; existing templates and versions remain accessible.

Opening a class keeps Syllabus, Review & publish, Teaching resources and AI progress together. Template identifiers are generated automatically. Existing published versions are preserved; editing starts or reuses a draft. Version/copy management is under an advanced disclosure.

Import accepts DAVI curriculum JSON directly after validation, or PDF/DOCX/TXT through `POST /curriculum/versions/:id/import`. The latter reuses private document text extraction and the durable Ollama queue, requires platform administrator access, validates file signatures/size, limits expanded DOCX data and requires verbatim source evidence for extracted topics. Import one learning area at a time; review suggestions and source evidence before publication. No curriculum is automatically approved or published.

The local browser access host was unavailable during verification. React rendering tests, backend import tests, TypeScript and production builds provide verification; an authenticated visual walkthrough remains outstanding.

## Audit and plan

The current repository already has private syllabus upload/extraction and review; a provider-independent Ollama facade; PostgreSQL-backed generation jobs; deterministic annual/monthly/weekly scheduling; lesson/activity/homework/assessment generation; JWT/RBAC and academic assignment checks. These remain the academic execution layer.

Missing pieces are global master templates/versions/reviews, school adoption without a syllabus, hybrid overrides and upgrades, a topic-linked resource library, and continuous child competency observations independent of an exam. Existing AssessmentObservation requires an exam and an exam-specific rating snapshot, so continuous curriculum observations need a separate linked history; no new Student or Enrollment model is introduced. Latest progression is derived from history rather than duplicated in a mutable progress table.

Implementation plan:

1. Add versioned, runtime-validated curriculum snapshots and relational ownership/mapping/review/resource records with additive migrations and immutable approved snapshots.
2. Deliver a complete original LKG draft seed spanning nine domains, then representative draft seeds for the other four categories. Store framework references and require designated educator review before publication.
3. Implement global lifecycle and school SCHOOL_OWNED/DAVI_STANDARD/HYBRID adoption, mapping, approval, proposal and three-way upgrade flows. Published master content remains immutable.
4. Reuse the existing generation queue/facade for domain curriculum drafts, grounded source analysis and original text resources; reuse existing AcademicProgram and planner/lesson routes through an adoption adapter.
5. Add the platform studio and school/teacher curriculum workspace, resource printing, coverage and individual observation history using the existing design/navigation.
6. Execute schema, lifecycle, upgrade, tenant/RBAC, database and real Ollama tests. Record actual results and limitations below.

Framework context: [NCERT NCF-FS 2022](https://ncf.ncert.gov.in/ncf-fs-2022) and [AMI Montessori Environments](https://montessori-ami.org/node/2169). Seeds are original illustrative drafts, not copied textbooks and not accredited curricula. Configurable age ranges and child-led progression are retained; a calendar plan is a teaching opportunity rather than a compulsory per-child pace.

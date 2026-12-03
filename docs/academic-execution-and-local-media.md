# Academic execution and local media — 29 November 2026

## Result and scope

The three supplied specifications were reviewed in order. The existing uncommitted academic AI engine and Curriculum Studio were preserved and extended. This is a local implementation report, not a claim that every item in the three specifications is complete.

The core addition connects approved curriculum snapshots to explicit locks, topic resource readiness, reviewed instructional sequences, independent section progression, teaching history and a parent learning journey. Optional local image/audio/video adapters are implemented but cannot be verified against absent dependencies.

## Audit and reuse

The repository already contained Next.js, NestJS, PostgreSQL/Prisma, Zod, JWT/RBAC, private syllabus extraction, the Ollama provider abstraction, durable PostgreSQL generation jobs, annual/calendar planning, lesson/activity/homework/assessment generation and publication. Curriculum Studio already provided source selection, customization, master publication, school adoption, mappings, revisions, global resources and individual observations.

These implementations were reused. No framework, paid API, heavyweight model or npm dependency was added. Existing school branding storage was extended to validated generated-media extensions and reused through a provider adapter. No database reset was performed.

See `academic-implementation-checklist.md`, `academic-ai-engine.md` and `curriculum-studio.md` for the original engine/studio context. Earlier reports describe earlier test runs; the results below describe this session.

## Implemented

- Explicit idempotent locks, SHA-256 content fingerprints, actor/time metadata and database guards for locked content and mappings. Existing `APPROVED` status remains compatible; `CurriculumLock` distinguishes a locked snapshot. Editing requires the existing customization/revision flow.
- Rejection of overlapping active locked class/section/subject curricula.
- Topic package readiness derived from persisted resources/jobs. Missing lesson, activity, worksheet and assessment resources enqueue independently through the existing durable worker. Partial queue failures return explicit errors. Approved/published resources from compatible unchanged ancestors are reused; changed private topics cannot accidentally use global resources from an incompatible master topic.
- Same-context draft/approved/published cache reuse prevents duplicate generation. Regeneration remains explicit and creates drafts.
- Immutable approved text resources can be revised into a separate draft with `sourceResourceId` provenance. Media regeneration creates a new draft with fresh immutable files and a link to the previous resource.
- Configurable terms, instructional/reserve days, periods, period duration and server-side subject daily limits. Deterministic allocation respects prerequisite order, repeats topics across presentations and fails explicitly on insufficient capacity.
- Review of proposed days before approval; independently initialized Section A/B progress; start/complete/partial/postponed/revision task states; actual dates and notes; pause/resume; carry-forward; explicit day closure. Revision compare-and-set prevents duplicate advancement. An unfinished final day cannot be closed.
- Starting/completing teaching requires publication of mandatory topic resources. Classroom coverage counts presentations separately per section and never updates child competency observations.
- Parent-child authorization on learning journeys; only closed-day coverage and published parent resources are returned. Competency progression is separate; private teacher comments/support notes are excluded.
- Teacher assignment checks now include section scope. Plan lists, daily tasks and history are filtered to the caller's mapped subjects/sections.
- Text, image, audio, renderer and storage provider boundaries with configuration-based dependency injection. Existing Ollama remains the text provider.
- ComfyUI API workflow submission, typed placeholder substitution, persisted prompt polling, bounded download, timeout/queue removal and PNG decode/dimension validation.
- Piper CLI narration using argument arrays without a shell. Voice/language/license review is required before enabling a voice.
- FFmpeg composition with pan/zoom, fades, narration, captions/overlays from a reviewed storyboard, H.264/AAC MP4 and 30–60 second limits. This is composed video, not native generative video.
- Structured Ollama worksheet specifications and storyboards; A4 HTML/SVG rendering, exact number quantities, tracing and teacher answer guides; deterministic 1–10 flashcards with 55 circles in total.
- Secure media preview/download through authorized resource ownership; no public storage directory; CSP sandbox, `nosniff` and private/no-store responses.
- Durable media jobs, visible errors, retry, queued cancellation, deduplication, explicit regeneration and persisted provenance. The existing global database worker serializes durable jobs; the shared in-process AI semaphore also covers heavyweight image/audio/video work. `GPU_MAX_CONCURRENT_JOBS` defaults to one.

## Frontend

`/academics/curriculum` now has Teaching Packages, Daily Teaching and Local Media tabs. They provide lock/readiness controls, per-topic missing generation, term configuration, proposed-day review, section selection, task checklists, actual dates, history, dependency availability, media jobs, retry/cancel, number ranges, image seeds, storyboard selection, preview/download and regeneration. Teaching Resources retains draft editing/review/publication and adds draft revisions. Coverage includes instructional presentations per section.

`/parent/learning` now displays a Learning Journey with classroom coverage, individual progression and published parent guidance.

Existing page structure/design classes were reused. No interactive authenticated browser walkthrough was performed; rendering tests, type checks and production builds were executed.

## New API routes

All routes use `/api/v1`. Curriculum routes require JWT plus existing school/assignment permissions checked by their services.

| Method | Route | Purpose |
|---|---|---|
| POST | `/curriculum/adoptions/:id/lock` | Lock an approved school syllabus |
| GET / POST | `/curriculum/adoptions/:id/packages` | Read readiness / queue missing resources |
| GET / POST | `/curriculum/adoptions/:id/instructional-plans` | Read / propose instructional sequences |
| GET | `/curriculum/adoptions/:id/instructional-coverage` | Section/topic teaching coverage |
| POST | `/curriculum/instructional-plans/:id/approve` | Approve proposed days |
| GET / POST | `/curriculum/instructional-plans/:id/sections/:sectionId` | Workspace / task and progression actions |
| POST | `/curriculum/resources/:id/revise` | Create a new text-resource draft |
| GET | `/curriculum/media/health` | Actual local provider availability |
| POST | `/curriculum/media/jobs` | Queue media/print/storyboard generation |
| GET | `/curriculum/media/jobs/adoptions/:id` | Caller-owned generation history |
| POST | `/curriculum/media/jobs/:id/retry` | Retry a failed request |
| POST | `/curriculum/media/jobs/:id/cancel` | Cancel before processing |
| GET | `/curriculum/media/resources/:id` | Authorized asset metadata |
| GET | `/curriculum/media/:id/content` | Authorized preview/download |
| GET | `/parent/enrollments/:id/learning-journey` | Parent-authorized classroom and child progression |

## Database migrations

Applied locally with `prisma migrate deploy`, without resets:

1. `202611290001_instructional_execution`: CurriculumLock, CurriculumInstructionalPlan, CurriculumSectionProgress, CurriculumMedia, indexes/FKs and locked content/mapping update guards.
2. `202611290002_instructional_guards`: locked mapping insert protection, approved instructional plan immutability and lifecycle/positive-progress constraints.
3. `202611290003_resource_revisions`: optional resource source-version relation.

Prisma Client was regenerated. The local database now reports 73 migrations. Existing rows remain intact.

## Detected local environment

Read-only audit artifact: `output/local-ai-audit-2026-11-29.json`. Re-run from repository root:

```powershell
node apps/backend/scripts/audit-local-ai.js output/local-ai-audit-2026-11-29.json
```

- RAM: 23.71 GiB; approximately 4.24 GiB free at the recorded audit.
- GPU: NVIDIA GeForce RTX 3050 Laptop GPU, 4096 MiB VRAM.
- Disk: approximately 110.14 GiB free on the workspace volume.
- Ollama: available; `qwen3.5:4b`, Q4_K_M, 4.2B parameters, approximately 3.32 GB of model files. Exact digest is recorded in the audit.
- ComfyUI: not reachable at localhost:8188.
- Python, Piper and FFmpeg: not executable through the current PATH. An installation outside PATH may still exist; configure absolute executable paths if so.
- No image or voice checkpoint was downloaded or selected automatically. No generative-video compatibility claim is made for this 4 GB GPU.

## Configuration and dependency setup

Backend `.env.example` documents image/audio/video/storage settings. Configure `IMAGE_PROVIDER=comfyui`, `COMFYUI_BASE_URL`, `COMFYUI_IMAGE_WORKFLOW`, `IMAGE_MODEL`, `AUDIO_PROVIDER=piper`, `PIPER_BIN`, `PIPER_MODEL`, `PIPER_LANGUAGE`, `PIPER_VOICE_LICENSE_REVIEWED`, `VIDEO_PROVIDER=ffmpeg`, `FFMPEG_BIN`, `VIDEO_WIDTH`, `VIDEO_HEIGHT`, `MEDIA_REQUEST_TIMEOUT_MS` and `GPU_MAX_CONCURRENT_JOBS`. Existing server-only AI settings and `MEDIA_STORAGE_DIR` remain authoritative. Restart the backend after environment changes.

Dependency setup commands below are documentation only; they were not executed:

```powershell
# After selecting and extracting a reviewed NVIDIA portable package:
.\ComfyUI_windows_portable\run_nvidia_gpu.bat

# After installing a compatible Python interpreter:
py -3 -m venv .venv-media
.\.venv-media\Scripts\python.exe -m pip install piper-tts
.\.venv-media\Scripts\piper.exe --help

# After selecting and extracting a reviewed Windows FFmpeg build:
& 'C:\tools\ffmpeg\bin\ffmpeg.exe' -version
```

[ComfyUI's Windows portable documentation](https://docs.comfy.org/installation/comfyui_portable_windows) describes its embedded Python package and NVIDIA launcher. Export an API-format workflow and use exact JSON string placeholders `{{PROMPT}}`, `{{NEGATIVE_PROMPT}}`, `{{WIDTH}}`, `{{HEIGHT}}`, `{{SEED}}`, `{{MODEL}}`; substitution preserves numeric types. Select and license-review a small checkpoint separately before enabling it.

[Piper's official repository](https://github.com/OHF-Voice/piper1-gpl) documents `pip install piper-tts` and identifies its GPL-3.0 engine license. Select a voice and inspect its separate model card, language support and license before setting the voice review flag. Tamil remains unverified and disabled.

[FFmpeg's official download page](https://ffmpeg.org/download.html) links Windows builds. Configure the selected executable path. Its [license documentation](https://ffmpeg.org/legal.html) explains that the enabled components affect the applicable license; the chosen build still needs review.

The registry at `apps/backend/config/local-model-registry.json` records capabilities, versions, sources, license/review status and hardware notes. Unselected checkpoints/voices are explicitly unverified.

## Executed verification

- Initial existing backend suite: 367 passed, zero failed, 37 skipped.
- Expanded backend suite: 378 passed, zero failed, 38 opt-in integration tests skipped, 416 discovered. Includes deterministic sequence, exact SVG quantities, HTML escaping/CSP, ComfyUI protocol fixture, bounded downloads, process timeout/failure, voice review gating and PNG validation tests.
- Explicit PostgreSQL suites: four passed, zero failed: existing jobs, academic lifecycle, Curriculum Studio and the new locked-syllabus/section/parent/media workflow.
- The new rollback fixture covers locking/idempotency, database mutation rejection, duplicate jobs, draft-to-reviewed publication, mandatory-resource teaching gates, independent Section A/B progression, stale advancement, carry-forward, pause/resume, observations independent of coverage, secure media download, unrelated parent rejection, HTTP/JWT checks, ancestor resource reuse and revision history preservation. Fixtures are synthetic test data, not production educator approvals.
- Curriculum frontend rendering suite: nine passed, zero failed. New cases cover planning controls by role, local service checking states and no fabricated topic readiness.
- Backend build, Next.js production build and TypeScript checks passed. Nest application dependency injection initialized successfully without starting workers.
- Real Ollama curriculum domain generation: passed, 78,170 ms; real teaching-resource generation: passed, 53,040 ms. Overall real test: 131,658 ms. Both retained draft status and rolled back fixture records.
- Real Ollama worksheet specification/rendering: passed, 27,399 ms; real storyboard generation: passed, 29,180 ms. The complete rollback execution test containing these requests took 57,801 ms.
- Real image generation: not executed; ComfyUI/model absent. The ComfyUI HTTP protocol test uses a deterministic local test server and is not evidence of model quality.
- Real WAV narration and MP4 rendering: not executed; Piper/voice/FFmpeg absent. Process adapter tests do not establish successful audio/video generation.

Logs for final regression checks are under `output/academic-execution/`. The original 32-case evaluation dataset remains in `output/academic-ai/`; it was not rerun in full in this session. Schema validity does not prove educational quality or safety.

## Partially complete and pending

- The mandatory multimodal Numbers 1–10 demonstration is not complete: three locally generated illustrations, a real narrated WAV and the real 30-second MP4 require the missing services/models. Exact ten-card rendering and real worksheet/storyboard generation were verified separately.
- Package readiness currently requires one lesson, one activity resource, one worksheet resource and one assessment resource per topic. It does not yet enforce a three-activity/two-worksheet demonstration manifest or create a persisted aggregate curriculum parent job. Resource jobs are independent and dashboard aggregate state is derived.
- Legacy text resources retain the existing title/type/body schema. Worksheets and storyboards have typed payloads, but all text resource types have not been migrated to independent rich structured schemas.
- Syllabus approval and locking are explicit separate actions. Locking does not silently queue an entire annual library; use Generate Missing Resources after reviewing the locked scope.
- Existing annual/monthly/weekly calendar planning remains available separately. New instructional sequences do not yet reconcile subject frequency against the live timetable, support future-task drag/reassignment, or merge old unfinished tasks into a newly revised plan.
- School administrators approve locks/plans/resources; broader principal/coordinator approval policy still needs a dedicated scoped approval workflow. Assigned teachers can prepare resources and execute their authorized sections.
- Approved media files are immutable; visual/media corrections require regeneration. Editing printable specification text does not re-render an existing media file. Exact worksheet letter fonts, child-friendly print layout and model-generated quantities still need educator/visual QA.
- Composed-video adapters require verification with real FFmpeg, including libass subtitle support, voice timing and narration duration. Optional background music, precise audio alignment and separate subtitle downloads are not implemented.
- Experimental native generative video remains unavailable even when its flag is true; health reports this accurately. No Wan/LTX workflow is claimed as implemented.
- Global/private text resource reuse is supported; media composition currently selects same-adoption published source assets. Cross-version media composition and S3 storage remain extensions.
- Durable work uses the existing serialized queue rather than new separate infrastructure. Interrupted jobs fail visibly and can be retried. Running job cancellation, distributed GPU scheduling for synchronous calls across multiple backend processes, load testing and full production operational readiness remain pending.
- Educator review, production model/voice/build license review, full security assessment and an authenticated browser walkthrough remain necessary before production release.

## Files added or extended in this session

Added: `curriculum-execution.service.ts`, `instructional-sequence.ts`, `curriculum-media.service.ts`, `curriculum-media.controller.ts`, `local-media.providers.ts`, `printable-resources.ts` under backend curriculum; three migrations above; `config/local-model-registry.json`; `scripts/audit-local-ai.js`; `test/instructional-sequence.test.js`, `test/local-media-providers.test.js`, `test/curriculum-execution.integration.test.js`; web `components/curriculum-execution.tsx`, `components/parent-learning-journey.tsx`; this report and the checklist.

Extended: backend Prisma schema, `.env.example`, curriculum module/controller/resources/jobs/DTO, shared AI provider semaphore, academic section-scope check, existing private storage, parent service/controller and Curriculum Studio integration fixture. Web curriculum page/shared resource card, parent learning page and curriculum rendering tests were extended. Prior uncommitted engine/studio files remain in place; no commit or deployment was made.

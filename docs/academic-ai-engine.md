# DAVI academic AI engine

Implementation report, 27 November 2026. This describes local implementation and verification, not a production deployment approval.

## Audit and implementation plan

The workspace contains NestJS (`apps/backend`), Next.js (`apps/web`), PostgreSQL/Prisma and Zod 3. No AGENTS.md was found; the initial working tree was clean.

Existing components reused:

- `ai`: structured-generation facade, lesson schemas, academic scope authorization and JWT/permission guarded endpoint. Generation was hardwired to OpenAI and required its API key. No Ollama adapter existed.
- `syllabus`: private TXT/PDF/DOCX uploads, pdf-parse/mammoth extraction, signature and size checks, versioned syllabus/lesson/topic models, human review/approval and scoped topic lookup.
- `academic-workflow`: curriculum analysis/approval; deterministic scheduling with prerequisites, terms, holidays, published timetables, capacity shortages and teaching progress; lesson review/approval; papers published into existing Homework/Exam entities; evidence, interventions and parent summaries.
- `exams/assessment-ai.service.ts`: school budget reservations, evidence-based assistance and review. Model selection assumed OpenAI.
- `reports/analytics-insights.ts`: another shared-facade consumer. Its explicitly labelled deterministic fallback is preserved.
- Existing AcademicProgram, AcademicTeachingSession, AcademicPaper, AiGeneration, Syllabus, Homework and Exam entities. No duplicate academic entity hierarchy was created.
- Existing academic planner and syllabus/AI-plan pages, which used synchronous generation and lacked durable generation history.
- Academic scope already checked school/year, active class/subject, teacher assignment and section. Shared role resolution needed active-role and school filtering.
- A PostgreSQL polling worker exists for student imports. Its queue is domain-specific; academic jobs follow the same infrastructure convention and reuse AiGeneration, without introducing Bull/Redis dependencies.

Implementation order: provider contract/factory and local Ollama; structured validation/reliability; persisted workflow jobs; academic workflow extensions; frontend; security checks; deterministic/database/local-model tests.

## Implemented modules

**Provider architecture:** Nest injects a common provider contract supporting text, structured JSON, system/user prompts, model, temperature, token limits, timeout, AbortSignal, usage metadata and health. Ollama uses `/api/chat`, `stream:false`, `think:false`, schema `format`, bounded retries and Zod validation. The shared provider concurrency defaults to one. Provider bodies, source text and credentials are not logged on errors.

OpenAI remains an adapter behind this contract. Gemini/Anthropic are explicit extension points that fail clearly; they are not claimed as functioning adapters. No paid provider was used during local verification.

**Syllabus analyzer:** manual text uses the existing private upload/version/review path. AI extraction preserves hierarchy, supports learning objectives/competencies, curriculum identification and warnings, requires sufficient readable source and a verbatim supporting excerpt per topic, and checks excerpts against source text. Insufficient/invalid analysis cannot become approved content.

**Academic planner:** approved curriculum feeds the existing deterministic capacity-aware schedule. Annual/monthly/weekly views and milestone summaries share that schedule. Holidays, exam events, timetable periods, prerequisites, revision reserve and teaching progress remain authoritative.

**Lessons/activities:** drafts support introduction, methodology, time allocation, outcomes, reflection and follow-up while preserving existing saved documents. Runtime time totals are checked when present. Montessori activity generation enriches an editable lesson with category, grouping, materials, duration, steps, outcomes and safety precautions. Activities share lesson review/approval.

Approved lessons have an explicit publish action using the existing LessonPlan status. Approval and publication write actor audit records. Academic coordinators/principals can use existing active AcademicTeamAssignment scopes; class/group/section/subject constraints and operation permissions still apply. Activity outcomes must match supplied curriculum outcomes or lesson objectives exactly. Lesson timing and paper alignment/business rules participate in the bounded schema correction loop.

**Homework/assessments:** generation includes approved curriculum and relevant approved lessons. Pre-primary homework requires parent instructions, at most ten short activities and 1–10 minutes estimated completion. Pre-primary assessment requires oral, recognition, practical or observation evidence. Schemas support question type, competency, observation rubric and answer key. Existing publication creates Homework/Exam records atomically after human review. Homework-only users no longer need exam permissions.

**Reliability/history:** AiGeneration stores PENDING/PROCESSING/COMPLETED/FAILED technical states separately from academic DRAFT/APPROVED/PUBLISHED state. Jobs provide persistent status, safe errors, timings, history, deduplication, retry and queued cancellation. Compare-and-set claims prevent cancelled jobs from starting. An advisory lock serializes durable workflow mutations across backend processes. Interrupted processing jobs fail visibly rather than being blindly replayed.

The worker rechecks active user, school-scoped active roles, operation permission, academic scope and program revision. Stale upstream revisions invalidate queued requests. Active jobs finish or time out; the UI offers cancellation before processing only.

**Caching:** only approved matching content is reusable, within the same school/user, input, provider/model and prompt/schema context. Hits create new drafts and are recorded. Regeneration bypasses cache. Private evidence summaries and cross-school reuse are excluded.

## API changes

Paths are beneath `/api/v1`; existing endpoints remain compatible.

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/ai/health` | LESSON_PLAN_VIEW |
| POST | `/syllabi/text` | LESSON_PLAN_MANAGE; existing upload scope plus text |
| POST | `/academic-ai-jobs/programs/:id/analyze` | LESSON_PLAN_MANAGE |
| POST | `/academic-ai-jobs/programs/:id/sessions/:sessionId/lesson` | LESSON_PLAN_MANAGE; optional forceRegenerate |
| POST | `/academic-ai-jobs/programs/:id/sessions/:sessionId/activities` | LESSON_PLAN_MANAGE |
| POST | `/academic-ai-jobs/programs/:id/homework` | HOMEWORK_MANAGE |
| POST | `/academic-ai-jobs/programs/:id/assessment` | EXAM_CREATE |
| GET | `/academic-ai-jobs/programs/:id` | LESSON_PLAN_VIEW and program scope; latest 30 own jobs |
| GET | `/academic-ai-jobs/:id` | School AND user ownership |
| POST | `/academic-ai-jobs/:id/retry` | Ownership; worker rechecks operation permission |
| POST | `/academic-ai-jobs/:id/cancel` | Ownership; PENDING only |
| POST | `/academic-programs/:id/sessions/:sessionId/publish` | LESSON_PLAN_APPROVE; reviewed, approved lesson plus revision |

The academic planner uses these asynchronous routes with processing indicators, history, tracking and retry. Users can navigate away while jobs persist. Manual syllabus text was added to the existing syllabus page. No unrelated screens were redesigned.

## Migration and configuration

`202611270001_academic_ai_jobs` adds generationStatus, provider, schemaVersion, durationMs, error, cacheKey, cacheHit, startedAt and finishedAt to AiGeneration plus status/cache indexes. Existing rows preserve their academic status and default to completed technical generation. This additive migration was applied locally using `prisma migrate deploy`; no database reset occurred.

Backend `.env.example` documents:

```env
AI_PROVIDER=ollama
AI_BASE_URL=http://localhost:11434
AI_MODEL=qwen3.5:4b
AI_REQUEST_TIMEOUT_MS=120000
AI_MAX_RETRIES=2
AI_MAX_CONCURRENT_REQUESTS=1
AI_MAX_QUEUED_REQUESTS=100
AI_MAX_INPUT_BYTES=200000
AI_SCHOOL_DAILY_LIMIT=100
AI_USER_DAILY_LIMIT=50
```

The installed model was discovered through local `/api/tags`; backend `.env` selects it and preserves existing secrets. Restart the backend after configuration changes. Apply migrations and generate Prisma Client before startup. The backend polls the durable academic queue every second. Its durable worker runs one mutation globally; the provider semaphore also governs other shared-facade callers.

Production OpenAI uses AI_PROVIDER=openai, AI_BASE_URL=https://api.openai.com/v1, AI_MODEL and server-only AI_API_KEY. Legacy OPENAI_API_KEY/OPENAI_MODEL are supported explicitly for OpenAI. No provider key is sent to the browser. Keep Ollama on localhost or a private network.

## Verification

Root commands:

```powershell
npm.cmd test --workspace=@davi/backend
npm.cmd run build --workspace=@davi/web
node --test apps/web/test/*.test.js
```

Database tests, from apps/backend:

```powershell
$env:DAVI_AI_DB_TEST='1'
$env:DAVI_WORKFLOW_DB_TEST='1'
$env:ASSESSMENT_DB_TEST='1'
node --env-file=.env --test test/academic-ai-jobs.integration.test.js test/academic-workflow.integration.test.js test/assessment.integration.test.js
```

For real local generation, set DAVI_OLLAMA_WORKFLOW_TEST=1 and run the academic-workflow integration test. Its isolated LKG fixture rolls back. Human-review steps deliberately replace drafts with known reviewed content before publication; this tests integration, not automatic quality approval.

`node apps/backend/scripts/evaluate-academic-ai.js` writes the current 32-case suite under `output/academic-ai/evaluation-v2/`, covering four classes, syllabus, lesson, activity, homework, assessment, unclear evidence, injection and safety. `--guards` runs the four source-only cases under `source-guards/`. Schema validity does not establish educational correctness.

The original baseline dataset/results remain directly under `output/academic-ai/`; they were executed before the source-evidence and stricter outcome/business-rule refinements. Do not interpret baseline schema acceptance as passing the final business rules.

## Executed model verification

- Local installed model: Ollama `qwen3.5:4b`, approximately 4.2B parameters, Q4_K_M. No paid API credentials were used.
- Baseline: 32 real requests across Play School, Pre-KG, LKG and UKG. 31 passed their then-current runtime schemas; one UKG lesson timed out. Among 28 ordinary cases, the failure rate was 1/28 = 3.57%. Median latency was 23,112 ms and p95 was 82,259 ms. The timeout case recorded 352,939 ms wall time during concurrent build activity; that observation is not a guaranteed timeout bound.
- Four baseline unclear-source cases also supplied topic metadata, so they were confounded and did not establish correct missing-source handling. The corrected source-only follow-up using the strengthened schema rejected all four cases, one for each class. Results are in `source-guards/evaluation-results.json`.
- The real Ollama/PostgreSQL academic lifecycle passed in 349,939 ms, including analysis, planning, lesson/activity generation, homework, assessment, review/publication and parent access. Its transaction rolled back fixture records. Review steps intentionally replaced generated drafts with known educator-reviewed fixture content. The later explicit lesson publish action was separately covered by the database lifecycle test.
- The final real alignment test passed in 78,838 ms: activities retained exact approved outcome strings, homework satisfied the pre-primary time/parent-instruction rules, and assessment retained oral/observation/practical/recognition evidence. It uses the real provider and generation services with deterministic persistence fixtures.
- Engineering review of representative baseline samples found hands-on sorting, large safe materials, adult supervision and oral/observation prompts. It also found expanded counting ranges and an inconsistent two-block/three-count homework example. Exact outcome checks reduce drift but do not prove procedural correctness. No educator-rated quality score or statistical safety certification is claimed.

## Completion status

| Area | Local implementation | Remaining scope |
| --- | --- | --- |
| Syllabus analyzer | Upload/PDF/manual input, grounded structured analysis, review/approval | Scanned PDF OCR is not part of this analyzer |
| Planner | Approved curriculum, capacity-aware annual/monthly/weekly schedule and milestones | Deterministic allocation is authoritative, not unconstrained LLM scheduling |
| Lessons | Draft/edit/regenerate/review/approve/publish with audit records | Optional enrichment preserves legacy documents |
| Activities | Structured Montessori activities in reviewed lessons | Independent activity publication is not a separate entity |
| Homework | Approved-source generation, parent guidance/time constraints, review and Homework publication | Legacy synchronous page remains supported |
| Assessment | Structured play/oral/observation papers, answers/rubrics, review and Exam publication; existing unified assessment assistance uses the shared provider | Generated paper publication retains legacy numeric Exam integration; it does not automatically create unified competency patterns |
| Jobs/history | Durable queue, ownership/RBAC, status, deduplication, retry, queued cancellation | Single durable worker; running cancellation not exposed |
| Cache | Approved lesson reuse, school/user isolation, force regeneration, hit records | No shared curriculum/semantic cache; private summaries excluded |
| Production providers | Common injected contract; OpenAI adapter retained | OpenAI live testing and Gemini/Anthropic adapters pending |

## Remaining limits and production readiness

- Production Gemini/Anthropic adapters, paid-provider testing, secrets/network deployment and operational load tests remain deployment work.
- Prompts, schemas and exact source excerpts cannot prove semantic grounding or developmental appropriateness. Authorized educator review remains essential.
- Optional enrichment fields preserve legacy content; old documents do not automatically acquire missing rubrics or time allocations.
- Activities publish with lesson approval, not as a separate publication entity.
- Shared/semantic curriculum caching is intentionally disabled; reuse is conservatively school/user scoped.
- A worker holds one advisory-lock transaction connection during generation and uses separate committed connections for visible job state. Budget connection capacity accordingly. A crash after content save but before completion requires checking saved content before retrying.
- Legacy synchronous endpoints still wait for responses; the planner uses persistent asynchronous generation.
- No automatic publishing, paid API calls, image/video generation, student diagnosis or cross-tenant content reuse was introduced.


## Final automated results

- Backend build and regression suite: **357 passed, 0 failed, 35 skipped** (392 discovered). Skips are explicitly opt-in integration suites; they are not counted as passes.
- Explicit PostgreSQL suites: **3 passed, 0 failed**, covering durable jobs plus real JWT/HTTP permission and ownership checks, the academic lifecycle including explicit lesson publication, and unified assessment lifecycle/budgets/cache.
- Real Ollama database lifecycle: **1 passed**; real final activity/homework/assessment alignment: **1 passed**.
- Next.js production build: **passed**; TypeScript checks passed. No interactive browser walkthrough was performed.
- Broader web regression suite: **215 passed, 1 failed, 1 skipped** (217 discovered). The existing school-command-center role-dispatch test mock lacks useRouter. It also failed with web source/test files read directly from HEAD through the baseline hook; these unrelated dashboard files were left unchanged. See web-tests.txt and web-baseline-test.txt.
- Corrected real missing-source cases: **4/4 rejected** by the strengthened runtime schema.
- Prisma migration status: up to date, 68 migrations; diff whitespace check passed.

Security evidence includes missing-JWT rejection, permission denial, cross-school and cross-user job isolation, active/tenant-scoped role resolution, configured coordinator scope constraints, revoked-permission worker checks, draft/approval/publication boundaries, schema validation, bounded retries/timeouts, school/user-scoped cache queries and source-only rejection. This is targeted automated verification, not a penetration test.

## Files changed

Modified:

- `apps/backend/.env.example`
- `apps/backend/prisma/schema.prisma`
- `apps/backend/src/academic-workflow/workflow.controller.ts`
- `apps/backend/src/academic-workflow/workflow.dto.ts`
- `apps/backend/src/academic-workflow/workflow.module.ts`
- `apps/backend/src/academic-workflow/workflow.service.ts`
- `apps/backend/src/ai/academic-scope.service.ts`
- `apps/backend/src/ai/ai-provider.service.ts`
- `apps/backend/src/ai/ai.controller.ts`
- `apps/backend/src/ai/ai.module.ts`
- `apps/backend/src/ai/ai.service.ts`
- `apps/backend/src/auth/jwt-auth.guard.ts`
- `apps/backend/src/auth/permissions.guard.ts`
- `apps/backend/src/exams/assessment-ai.service.ts`
- `apps/backend/src/syllabus/syllabus.controller.ts`
- `apps/backend/src/syllabus/syllabus.service.ts`
- `apps/backend/test/academic-workflow.integration.test.js`
- `apps/backend/test/academic-workflow.test.js`
- `apps/backend/test/ai-syllabus.test.js`
- `apps/backend/test/assessment.integration.test.js`
- `apps/web/app/(admin)/academics/academic-planner/page.tsx`
- `apps/web/app/(admin)/academics/ai-lesson-plans/page.tsx`

Created:

- `apps/backend/prisma/migrations/202611270001_academic_ai_jobs/migration.sql`
- `apps/backend/scripts/evaluate-academic-ai.js`
- `apps/backend/src/academic-workflow/academic-validation.ts`
- `apps/backend/src/academic-workflow/workflow-jobs.controller.ts`
- `apps/backend/src/academic-workflow/workflow-jobs.service.ts`
- `apps/backend/src/ai/json-schema.ts`
- `apps/backend/src/ai/providers/ollama.provider.ts`
- `apps/backend/src/ai/providers/provider.factory.ts`
- `apps/backend/src/ai/providers/provider.ts`
- `apps/backend/test/academic-ai-alignment.ollama.test.js`
- `apps/backend/test/academic-ai-jobs.integration.test.js`
- `apps/backend/test/ai-provider.test.js`
- `docs/academic-ai-engine.md`

The ignored local backend .env was also configured for the installed Ollama model; secrets are not included in this report. No dependencies or lockfiles changed. Generated TypeScript build metadata was restored to its original contents.

Verification artifacts live in output/academic-ai/: baseline evaluation-cases/results/summary JSON, corrected evaluation-v2/evaluation-cases.json (32 cases), source-guards JSON, backend/database/web test logs, real Ollama lifecycle/alignment logs, web-build.txt, and a read-only HEAD-source baseline hook/log. The full revised 32-case v2 suite was not rerun; the executed baseline, four corrected source guards, real workflow and final real alignment checks are reported separately.

## Recommended next steps

1. Restart the backend to load the new build and local AI configuration, then use Syllabus & AI Plans and Academic Planner.
2. Have educators rate the revised 32-case suite for source fidelity, numerical consistency, developmental fit and safety; repeat it after model/prompt changes.
3. Before production, implement/test the selected cloud adapter, configure secrets and private network access, size database/worker capacity and add operational monitoring.
4. Address the independently reproduced dashboard test mock in its own change.

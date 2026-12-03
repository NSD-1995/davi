# Academic implementation checklist — 29 November 2026

Preserve the existing uncommitted academic engine and Curriculum Studio work.

1. Verify existing provider, syllabus, planner, resource and tenant tests; reuse these modules.
2. Add explicit immutable syllabus locking and fingerprints; retain APPROVED status for compatibility with existing consumers.
3. Add missing-resource package orchestration using the existing durable queue.
4. Add deterministic term/day sequences, reviewed plans, independent section progression, completion history and carry-forward.
5. Extend the curriculum workspace with locking, package readiness and daily teaching controls.
6. Add configurable local image/audio/video adapters, secure media storage, deterministic printable resources and actual dependency health reporting.
7. Execute automated checks and available real local integrations; distinguish unavailable dependencies from passing integrations.

Initial audit: existing engine implements local Ollama, runtime schemas, upload extraction, scoped jobs, planning, lesson/activity/homework/assessment review. Studio implements curriculum sources, customization/revision, mappings, global review, topic resources and individual observations. Missing explicit locks, instructional sequence execution, package batches and local multimodal adapters. No AGENTS.md found. No resets, model downloads or paid APIs authorized or needed.

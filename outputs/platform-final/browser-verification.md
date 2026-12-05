# Authenticated desktop smoke — 5 December 2026

Browser extension discovery returned “The browser access host is unavailable”. Native Windows computer-use fallback selected the existing Chrome window and used the current authenticated Super Admin session at localhost:3000.

Observed:
- Seven sidebar modules; navy sidebar, teal accents, compact rectangular metric cards.
- Dashboard persisted zero-data state and activity; nested Reports loads operational metrics.
- Schools directory search/filters and empty state.
- Subscriptions access-oriented directory; assignment correctly disabled without schools.
- Curriculum Studio upload-first library, class filters, nested School distribution and AI usage tabs; AI usage loads empty metered state.
- Notifications tabs and queue counts; email truthfully shown as not configured.
- Support queue filters and empty state.
- Settings tabs, provider fields and saved-provider test: Ollama / qwen3.5:4b Available. System Health: backend/database available, email not configured.

No sample schools, users or publications were created through the UI. Desktop screenshots were inspected in the tool; no screenshot files were exported. Populated workflows, mobile viewport acceptance and full real-provider book generation were not verified by this smoke check. Backend watch reload briefly caused a transient fetch failure during source edits; subsequent loaded screens were checked again.

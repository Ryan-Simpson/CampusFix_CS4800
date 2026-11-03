---
geometry: margin=1in
---

# Phased Implementation Plan & Build Prompts — CampusFix
### Campus Facilities Triage System — Option 03, Track A
**CS 4800.02 · Software Engineering · Fall 2026**

Source documents: `01_Business_Plan.md` (Technology Stack, Product Overview), `02_Task_List_Sprint_Plan.md` (Backlog, Sprint Assignment, Scope Management), `03_Requirements.md` (Functional & Non-Functional Requirements), `04_UML_Diagrams.md` (Use Cases, Activity Diagrams), `05_Architecture_Specification.md` (Component View, Deployment View), `06_Presentation_Layer_UI_Specification.md` and `submission/index.html` (reference Presentation Layer prototype). This document decomposes the existing three-sprint backlog into **14 implementation phases**, each scoped to one buildable, testable increment, and gives each phase a **self-contained prompt** that can be handed to an AI coding assistant (or a developer) and executed in sequence. No code is generated here — this is the build plan and the prompt text only.

---

## 1. Why 14 Phases Instead of 3 Sprints

`02_Task_List_Sprint_Plan.md` already organizes the backlog into three four-week sprints. That grain is right for *planning and demoing* but too coarse for *executing* — a single prompt covering all of Sprint 2 (57 points, both sub-teams, five components) would hand an implementer too much undifferentiated scope at once. Each phase below is sized to roughly one cohesive component or integration milestone (typically 1–3 backlog IDs), so that:

- Every phase has a single, checkable "done" condition before the next one starts.
- Every phase's prompt names exactly which files/components it may touch, so later phases don't get re-implemented early or left stranded.
- The three existing **Sprint Demo Criteria** (`02_Task_List_Sprint_Plan.md` §2) remain the three checkpoints: Phase 5 ends Sprint 1, Phase 10 ends Sprint 2, Phase 14 ends Sprint 3.

## 2. Phase-to-Backlog Traceability

| Phase | Title | Backlog IDs | Sprint |
|---|---|---|---|
| 1 | Monorepo & Environment Scaffolding | PM-1, PM-2 (infra portion), NFR-12 groundwork | 1 |
| 2 | Data Model & Database Layer | BA-2, B-1 | 1 |
| 3 | Work-Order Platform Service — Core | B-2, B-3, B-4 | 1 |
| 4 | Intelligence Service — Stub | A-1, A-2, A-3 | 1 |
| 5 | Walking Skeleton Integration (**Sprint 1 Demo**) | B-5, QA-1, QA-2 | 1 |
| 6 | Real Classification + Confidence/Override | A-4, A-5, A-7 | 2 |
| 7 | Real Duplicate Detection | A-6 | 2 |
| 8 | Auto-Routing Engine & Technician Queue | B-6, B-7 | 2 |
| 9 | SLA Clock, Scheduler & Escalation | B-8, B-10 | 2 |
| 10 | CI/CD & Cross-Team Integration Tests (**Sprint 2 Demo**) | B-9, QA-3, QA-4 | 2 |
| 11 | Duplicate-Merge Tooling & Evaluation Harness | A-8, A-9, A-10, B-12 | 3 |
| 12 | Facilities Dashboard & Reporter Status Polish | B-11, B-13 | 3 |
| 13 | Accessibility & Performance Hardening | B-14, B-15, A-11, QA-5 | 3 |
| 14 | Final Integration, Deployment Guide & Demo Rehearsal (**Sprint 3 Final Demo**) | NFR-12 verification, QA-6, PM-5 | 3 |

Every phase prompt below also names the specific FR/NFR IDs it must satisfy, so an implementer (human or AI) can check its own output against `03_Requirements.md` directly.

## 3. How to Use These Prompts

Run the phases **in order** — each prompt assumes every prior phase's deliverables already exist in the repository. For each phase:

1. Paste the phase's prompt, as written, to your coding assistant.
2. Let it implement only what that phase lists — the prompt's "Out of scope" line exists specifically to stop scope bleeding into later phases.
3. Verify the phase's "Definition of Done" before moving to the next prompt. Phases 5, 10, and 14 gate a sprint demo and should not be skipped even under time pressure.
4. If a phase must be cut for time, consult `02_Task_List_Sprint_Plan.md` §3 (Scope Management) first — it already specifies a safe cut order (B-10 → A-11/B-15 → A-7 → B-12 → B-14) that several of these phases (6, 9, 11, 13) are built around, so a cut phase degrades gracefully rather than breaking a later one.

---

## Phase 1 — Monorepo & Environment Scaffolding

**Maps to:** PM-1/PM-2 (infra), NFR-12. **Sprint:** 1.

Establishes the repository layout and local-dev environment the other 13 phases build inside. No application logic yet.

> **Prompt — Phase 1:**
> Using `01_Business_Plan.md` §2.2 (Technology Stack) and `05_Architecture_Specification.md` §3 and §7 (Architectural Style, Deployment View) as the authority, scaffold a monorepo for the CampusFix project with this top-level layout: `services/workorder-platform/` (Node.js/Express or Python/FastAPI — pick one and justify it in a short README note, matching the Business Plan's stated language-choice-by-team-skill rationale), `services/intelligence/` (same language or a different one — the Architecture Spec requires these be independently deployable, not that they share a language), `web/` (a single React SPA that will later host all three client applications), `infra/` (a `docker-compose.yml` wiring `campusfix-web`, `campusfix-workorder`, `campusfix-intelligence`, `postgres`, and a local object-storage emulator, per §7's four-container deployment view), and `.github/workflows/` (an empty CI workflow placeholder, to be filled in Phase 10). Each service directory gets a minimal health-check endpoint (`GET /health`) only — no business logic. Write a top-level `README.md` explaining the layout and how to run `docker-compose up` to bring up all five containers. Do not implement authentication, the data model, or any business endpoint yet — those are later phases. **Definition of Done:** `docker-compose up` brings up all five containers and each service's `/health` endpoint returns 200.

---

## Phase 2 — Data Model & Database Layer

**Maps to:** BA-2, B-1. **Sprint:** 1. **Traces to:** FR-16, NFR-10.

> **Prompt — Phase 2:**
> Inside `services/workorder-platform/`, implement the PostgreSQL data model described in `05_Architecture_Specification.md` §5.5 (Data Layer) and implied by the backlog's BA-2 ("Data model / ERD: report, work order, user, classification, SLA"). Create migrations (using whatever migration tool matches the language chosen in Phase 1 — e.g., Prisma/Knex for Node, Alembic for Python) for at minimum: `users` (id, role — reporter/technician/dispatcher/facilities_manager, per FR-17), `reports` (id, reporter_id, photo_url, text_description, submitted_at), `work_orders` (id, report_id, category, severity, status — implementing the state machine open → assigned → in-progress → resolved → closed from `04_UML_Diagrams.md` §2, assigned_team, sla_target_ack, sla_target_resolve, created_at, closed_at), `audit_log` (id, work_order_id, actor_id, action, timestamp — satisfying FR-16's "complete audit history"), and a `duplicate_links` table (original_work_order_id, merged_report_id) to support FR-14 later. Do not write any API endpoints yet (Phase 3) and do not implement the Object Storage integration beyond a `photo_url` column — actual file upload is Phase 3. Include a seed script with a handful of sample users and one open work order, since NFR-12's deployment verification later depends on a seeded database. **Definition of Done:** migrations run cleanly against a fresh Postgres container from Phase 1's `docker-compose`, and the seed script populates it without error.

---

## Phase 3 — Work-Order Platform Service: Core (Intake, Auth Stub, Manual Triage, Lifecycle)

**Maps to:** B-2, B-3, B-4. **Sprint:** 1. **Traces to:** FR-1, FR-2, FR-6, FR-8, FR-9, FR-10, FR-16, FR-17.

> **Prompt — Phase 3:**
> Building on the Phase 2 schema, implement the Work-Order Platform Service's core per `05_Architecture_Specification.md` §5.2: (1) an **Auth & Session Middleware** that stubs campus SSO (per §4.2's note that a mock identity provider is acceptable for the Sprint 1 walking skeleton) — accept a bearer token containing a user id and role, reject requests to role-restricted routes with 401/403 per FR-17/NFR-7, but do not integrate real OAuth/SAML yet; (2) an **Intake & Validation Service** exposing `POST /reports` that accepts a photo (store it in local/object storage from Phase 1's emulator) and a text description, validates both are present (FR-1), and creates a `report` + an initial `work_order` row in `open` status; (3) a manual triage path — `PATCH /work-orders/:id/triage` restricted to the `dispatcher` role — letting a dispatcher set category/severity/team by hand (FR-6, FR-8), since the real classifier doesn't exist yet; (4) the **Work-Order Lifecycle Service**'s state transitions (`open → assigned → in-progress → resolved → closed`) as a small state machine module with every transition writing an `audit_log` row (FR-16); (5) `GET /work-orders/:id` for status lookup (FR-13, used by Phase 5's reporter status screen) and `GET /work-orders?assigned_team=` for a technician queue (FR-9), sorted by severity then age. Do not call the Intelligence Service yet (Phase 4/5) and do not implement SLA timers, routing rules, or notifications — those are Phases 8–9. **Definition of Done:** a report can be submitted via `POST /reports`, manually triaged and assigned via `PATCH .../triage`, and its status read back via `GET /work-orders/:id`, with every step producing an audit row.

---

## Phase 4 — Intelligence Service: Stub Classifier & Severity Scorer

**Maps to:** A-1, A-2, A-3. **Sprint:** 1. **Traces to:** FR-3, FR-4, NFR-11.

> **Prompt — Phase 4:**
> Inside `services/intelligence/`, implement the versioned REST contract from `05_Architecture_Specification.md` §5.3 and §6: `POST /classify` (accepts the intake payload shape defined by A-1 — report id, photo URL, text description — and returns a category from the seven values in `03_Requirements.md` FR-3, plus a severity tier from FR-4) and `POST /duplicate-check` (accept the payload but for this phase just return `{ "isDuplicate": false }` — real duplicate logic is Phase 7). Implement the classifier and severity scorer as **rule-based stubs** per backlog tasks A-2/A-3 — e.g., simple keyword matching on the text description (the words "leak"/"pipe" → plumbing; "spark"/"outlet" → electrical; "fire"/"gas smell" → emergency severity, etc.) — explicitly not a trained model; that is Phase 6. Version the contract explicitly (e.g., a `/v1/classify` path or a response `contractVersion` field) so NFR-11's "no contract-breaking change without a version bump" is checkable from day one. The Intelligence Service must remain stateless — it must not connect to the Postgres database from Phase 2 (per the Key Design Decision in `05_Architecture_Specification.md` §5.4). **Out of scope:** real ML/NLP models, human-override hooks (Phase 6), duplicate matching logic (Phase 7). **Definition of Done:** `POST /classify` returns a plausible category/severity for at least five varied sample payloads, and the service has no database connection of any kind.

---

## Phase 5 — Walking Skeleton Integration (Sprint 1 Demo Gate)

**Maps to:** B-5, QA-1, QA-2. **Sprint:** 1. **Traces to:** full report-lifecycle path per `04_UML_Diagrams.md` §2.

> **Prompt — Phase 5:**
> Adapt the existing clickable prototype at `submission/index.html` (and its spec, `06_Presentation_Layer_UI_Specification.md`) into the `web/` React SPA from Phase 1, wired to **real** API calls instead of in-memory mock state — but only for the Reporter Portal and Technician App components, and only the screens needed for the walking skeleton: Sign in (stub login against Phase 3's auth middleware), Home, the three-step Report flow (location → photo & details → review), Confirmation, Status tracker, and the Technician queue. Preserve the prototype's existing layout, component classes, and accessibility behavior described in `06_Presentation_Layer_UI_Specification.md` §4–7 exactly — this phase is a data-wiring exercise, not a redesign. Reuse `submission/SOURCE_MAP.md` to see which parts of the prototype were already assumptions vs. spec-driven. Write a short manual test script (QA-1) covering the exact Sprint 1 Demo Criterion from `02_Task_List_Sprint_Plan.md` §2: *"A report can be submitted with a photo and text, given a stub classification, manually routed by a dispatcher, and appear in a technician's queue — full path, end to end, stubs allowed."* Execute that script manually (QA-2) and record the result. **Out of scope:** the Facilities Dashboard component, SLA display, real classification, real routing, duplicate detection UI. **Definition of Done:** the Sprint 1 Demo Criterion passes end to end through the real UI and real APIs (Phases 2–4), with no mocked frontend state remaining in the touched screens.

---

## Phase 6 — Real Category & Severity Classification + Confidence/Override

**Maps to:** A-4, A-5, A-7. **Sprint:** 2. **Traces to:** FR-3, FR-4, FR-6, NFR-2.

> **Prompt — Phase 6:**
> Replace Phase 4's rule-based stub inside `services/intelligence/` with a real model-backed implementation of `POST /classify`: integrate a text/image classification approach (per `01_Business_Plan.md` §2.2, a hosted or self-hosted vision/NLP model behind the same internal interface — the Architecture Spec's §4.2 table makes the external model API optional, so a self-hosted/in-process model is the default path) for category (A-4) and a tuned severity scorer (A-5) using whatever labeled sample-report set the team assembles. The response must now include a confidence score per FR-6/A-7, and Phase 3's `PATCH /work-orders/:id/triage` endpoint must be extended so a dispatcher reviewing a low-confidence result can override the category/severity without re-submitting the report. Do not change the `/classify` contract's shape in a breaking way — only add fields — to keep NFR-11 satisfied without a version bump. **Out of scope:** duplicate detection (Phase 7), the evaluation harness that measures NFR-2 accuracy (Phase 11 / A-10). **Definition of Done:** `/classify` returns category, severity, and a confidence score for real (non-keyword-matched) inputs, and a dispatcher can override a low-confidence result through the existing triage endpoint.

---

## Phase 7 — Real Duplicate Detection

**Maps to:** A-6. **Sprint:** 2. **Traces to:** FR-5.

> **Prompt — Phase 7:**
> Implement real duplicate detection per `05_Architecture_Specification.md` §5.4's Key Design Decision: the Work-Order Platform Service (not the Intelligence Service) must query its own database for open work orders matching the new report's category and building/location within a configurable time window, and pass that candidate set — not a database handle — in the `POST /duplicate-check` request body to `services/intelligence/`. On the Intelligence Service side, replace Phase 4's hardcoded `false` response with real comparison logic (e.g., text-similarity scoring against the candidates' descriptions, combined with the category/location/time-window match already filtered by the caller) and return the best match plus a similarity score if one clears threshold. Wire this into the Phase 3 intake flow: every new report submission now calls `/duplicate-check` before finalizing as its own work order, per the FR-5 behavior and the Activity Diagram branch in `04_UML_Diagrams.md` §2 step 3. **Out of scope:** the dispatcher confirm/merge UI (that's FR-14, done in Phase 11/B-12) — for this phase, a flagged duplicate can just be written to the `duplicate_links` table from Phase 2 and surfaced as a flag on the work order record. **Definition of Done:** submitting a report that matches an already-open ticket's category/location/time-window returns a duplicate flag with a similarity score; an unrelated report does not.

---

## Phase 8 — Auto-Routing Engine & Technician Queue (Real)

**Maps to:** B-6, B-7. **Sprint:** 2. **Traces to:** FR-7, FR-8, FR-9.

> **Prompt — Phase 8:**
> Implement the **Routing Engine** component from `05_Architecture_Specification.md` §5.2: given a classified work order (category, severity, building/location from Phase 6/3), apply rules mapping category+location to one of a configurable set of maintenance teams, and auto-assign the work order (FR-7). When the classifier's confidence (from Phase 6) is below a configurable threshold, fall back to the existing manual-assignment path from Phase 3 instead of guessing (FR-8). Build out the **Technician App**'s queue screen in `web/` beyond Phase 5's walking-skeleton version into its full form per `06_Presentation_Layer_UI_Specification.md` screen 9: assigned-queue listing sorted by severity/age (already returned by Phase 3's `GET /work-orders`), status updates (acknowledged/in-progress/resolved) with resolution notes (FR-10), and the NFR-8 constraint that the technician-facing response must exclude reporter PII beyond what's operationally necessary — filter that at the API layer, not just hide it in the UI. **Out of scope:** the SLA clock/escalation (Phase 9), the Facilities Dashboard (Phase 12). **Definition of Done:** a classified report auto-routes to the correct team without dispatcher involvement in the normal case, falls back to manual assignment when confidence is low, and a technician can acknowledge → work → resolve a ticket from the real queue UI.

---

## Phase 9 — SLA Clock, Scheduler & Escalation

**Maps to:** B-8, B-10. **Sprint:** 2. **Traces to:** FR-11, FR-12, NFR-6.

> **Prompt — Phase 9:**
> Implement the **SLA Scheduler & Escalation Clock** component from `05_Architecture_Specification.md` §2 and §5.2 as a timer/poll-driven module decoupled from the request/response cycle (not something that runs inside the `POST /reports` handler). On routing (Phase 8), attach `sla_target_ack`/`sla_target_resolve` timestamps to the work order based on its severity tier (FR-11) — define concrete target windows per tier (e.g., emergency: 15 min ack / 2 hr resolve; urgent: 1 hr / 24 hr; routine: 4 hr / 5 business days — document the chosen numbers, since no source document fixes them). Have the scheduler poll open work orders and, on breach, transition the ticket to an `escalated` state, raise its priority, and invoke the **Notification Service** (in-app notification record is required by FR-12/FR-13; email via Business Plan §2.2's notification gateway is optional per `05_Architecture_Specification.md` §4.2 and may be stubbed as a logged intent rather than a real SMTP send — note this as a §3 Scope-Management-eligible cut, consistent with `02_Task_List_Sprint_Plan.md` §3 item 1). Write an automated integration test that creates a work order with an artificially shortened SLA window and asserts escalation fires within 60 seconds, across at least 20 runs, to directly verify NFR-6. **Out of scope:** the SLA dashboard UI (Phase 12). **Definition of Done:** the NFR-6 integration test passes consistently, and an escalated ticket's state is visible via the existing `GET /work-orders/:id` endpoint.

---

## Phase 10 — CI/CD Pipeline & Cross-Team Integration Tests (Sprint 2 Demo Gate)

**Maps to:** B-9, QA-3, QA-4. **Sprint:** 2. **Traces to:** NFR-10, NFR-11.

> **Prompt — Phase 10:**
> Fill in the `.github/workflows/` placeholder from Phase 1 with a real CI/CD pipeline (GitHub Actions, per `01_Business_Plan.md` §2.2) that, on every pull request: builds and unit-tests `services/workorder-platform/`, `services/intelligence/`, and `web/` independently; runs a dedicated integration-test job asserting the `/classify` and `/duplicate-check` contract shapes from Phases 4/6/7 have not changed without a version bump (NFR-11); and only merges when every job is green (NFR-10's "CI green on every merge" target). Write the integration test suite itself (QA-3) covering the full contract between the two services plus the routing (Phase 8) and SLA (Phase 9) behavior, and stand up a regression suite (QA-4) that runs on every PR going forward, with a short defect-triage note in the repo describing how a failing regression gets logged and assigned. Then run the **Sprint 2 Demo Criterion** from `02_Task_List_Sprint_Plan.md` §2 as a manual check: *"Five sample reports arrive; the real classifier and routing engine auto-assign four of them correctly and the fifth (an ambiguous/high-severity case) is correctly escalated for review."* **Definition of Done:** CI is green on a clean PR, the integration suite covers the Phase 4–9 contract and behavior, and the Sprint 2 Demo Criterion passes.

---

## Phase 11 — Duplicate-Merge Tooling & Evaluation Harness

**Maps to:** A-8, A-9, A-10, B-12. **Sprint:** 3. **Traces to:** FR-14, NFR-2, NFR-3.

> **Prompt — Phase 11:**
> Two independent pieces of work, both closing out the Intelligence module's evaluation story. (1) **Duplicate-merge tooling:** implement `POST /work-orders/:id/duplicates/:candidateId/confirm` and `.../reject` (A-9) so a dispatcher can act on the flag Phase 7 produces; on confirm, merge the duplicate report's data into the original work order per FR-14 — append the second reporter's identity to the work order without discarding the first (update the `duplicate_links` table from Phase 2), and notify both reporters. Build the minimal Facilities Dashboard duplicate-confirmation screen (B-12, per `06_Presentation_Layer_UI_Specification.md` screen 6/10) to drive these two endpoints — table-only is fine; this is explicitly the item `02_Task_List_Sprint_Plan.md` §3 flags as cuttable to "a direct database action" if time is short. (2) **Evaluation harness (A-8, A-10):** build an automated harness, wired into CI, that runs the category classifier (Phase 6) against a held-out labeled set of ≥100 reports and reports top-1 accuracy (NFR-2's 85% target), and runs the duplicate detector (Phase 7) against a labeled set of ≥50 known-duplicate and ≥50 known-non-duplicate pairs, reporting precision/recall against NFR-3's 80%/75% targets. **Out of scope:** retraining the models to pass the thresholds — this phase measures and reports; if the numbers miss the target, that is a finding for the team to act on, not something this phase's prompt should silently "fix" by changing the eval methodology. **Definition of Done:** the merge flow produces one work order with two attributed reporters, and the CI-wired harness prints both NFR-2 and NFR-3 numbers on every run.

---

## Phase 12 — Facilities Dashboard & Reporter Status Polish

**Maps to:** B-11, B-13. **Sprint:** 3. **Traces to:** FR-13, FR-15, FR-16, FR-18.

> **Prompt — Phase 12:**
> Build out the remaining Facilities Dashboard screens from `06_Presentation_Layer_UI_Specification.md` screen 10 that Phase 11 didn't need: the **SLA dashboard** (B-11) showing all open/overdue work orders, filterable by team, category, severity, and SLA status (FR-15), reading from the state Phases 8–9 already maintain — no new backend state, just a `GET /work-orders` query-filter surface and an aggregate "load by team" view. Add historical search (FR-18) — `GET /work-orders?status=closed&...` filterable by category, location, date range, severity. Separately, finish the **Reporter status-tracking page** (B-13) to its full form per screen 8: real-time status, the escalation state from Phase 9 if applicable, and the audit-history trail from FR-16 rendered as a simple timeline. **Out of scope:** any new backend business logic — this phase is API-filter-surface plus frontend screens over data every prior phase already produces. **Definition of Done:** a facilities manager can filter open/overdue tickets by all four dimensions on one screen, and a reporter can see their ticket's full status history including any escalation.

---

## Phase 13 — Accessibility Pass & Performance/Load Hardening

**Maps to:** B-14, B-15, A-11, QA-5. **Sprint:** 3. **Traces to:** NFR-1, NFR-5, NFR-9.

> **Prompt — Phase 13:**
> Run an automated WCAG 2.1 AA scan (e.g., axe-core) against every screen in `web/`, focused first on the public intake form and reporter status page (NFR-9), and fix every critical/serious violation found — the prototype's accessibility behavior documented in `06_Presentation_Layer_UI_Specification.md` §7 (keyboard reachability, focus trapping, `aria-live`, `aria-current`, non-color status signaling) should already cover most of this; this phase verifies it against the *real*, API-wired build, not the static prototype, and should include a manual keyboard-only and screen-reader pass (QA-5). Separately, load-test `services/workorder-platform/` against NFR-1 (200 concurrent users submitting reports, 95th-percentile response ≤2s, excluding upload transfer time) and NFR-5 (50 submissions/minute sustained for 10 minutes without exceeding that threshold) using k6 or JMeter, and address any bottleneck found (the Architecture Spec's statelessness and offloaded-image-storage decisions in §2 and §5.2 are the intended mitigation — if a test fails, check those boundaries haven't been violated in later phases). Fold A-11's classification-pipeline load test into this same pass rather than a separate task, per `02_Task_List_Sprint_Plan.md` §3 item 2's stated cut/consolidation. **Definition of Done:** zero critical/serious axe-core violations on the intake form and status page, a clean keyboard+screen-reader walkthrough, and the NFR-1/NFR-5 load tests both pass their stated thresholds.

---

## Phase 14 — Final Integration, Deployment Guide & Demo Rehearsal (Sprint 3 Final Demo Gate)

**Maps to:** NFR-12 verification, QA-6, PM-5. **Sprint:** 3.

> **Prompt — Phase 14:**
> Write the Deployment Guide deliverable referenced throughout `05_Architecture_Specification.md` (§2, §7): a step-by-step document for standing up CampusFix from a clean environment using only `docker-compose up` plus this guide — no undocumented manual steps. Have a team member who did not build the pipeline follow it and time themselves, verifying the NFR-12 target (<30 minutes) as a literal checklist item. Confirm automated test coverage across both services is ≥70% of statements (NFR-10) via the CI coverage report from Phase 10, and that CI has stayed green on every merge through Sprint 2 and Sprint 3. Produce a final test report (QA-6) summarizing every NFR's measured result from Phases 9/11/13 (NFR-1 through NFR-12) in one table against its acceptance criterion from `03_Requirements.md` §2. Rehearse the **Sprint 3 Final Demo Criterion** from `02_Task_List_Sprint_Plan.md` §2 end to end at least once before the real demo: *"Five reports arrive live in front of the class: four route automatically end to end including SLA tracking, one is a duplicate of an already-open ticket and is correctly detected, merged, and reflected on the SLA dashboard."* **Definition of Done:** the deployment timing check passes, the final NFR test-report table is complete with no blank cells, and the rehearsal of the five-report demo script succeeds without manual intervention.

---

## 4. Summary

Phases 1–5 realize Sprint 1's walking skeleton, Phases 6–10 realize Sprint 2's real functionality and integration, and Phases 11–14 realize Sprint 3's hardening and final demo — the same three gates `02_Task_List_Sprint_Plan.md` already commits to, now broken into 14 prompts small enough to execute (and verify) one at a time. Every phase prompt cites the specific FR/NFR/backlog IDs it closes, so after all 14 phases run, `03_Requirements.md`'s full FR-1–FR-18 and NFR-1–NFR-12 lists are each traceable to the phase that implemented or verified them.

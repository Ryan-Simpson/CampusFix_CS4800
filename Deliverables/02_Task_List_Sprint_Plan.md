# Task List / Project Backlog & Sprint Plan — CampusFix
### Campus Facilities Triage System — Option 03, Track A
**CS 4800.02 · Software Engineering · Fall 2026**

Source document: `01_Business_Plan.md`. This backlog decomposes the business plan's Product Overview (Section 2) into an estimated, sprint-assigned task list, following the course's three-sprint / four-week-per-sprint frame (Module 3: WBS → estimate → schedule) and the option's own required Sprint 1 gate — a walking skeleton, demoed in Week 4, stub logic allowed.

**Team assumption:** 5 people — 1 Project Manager, 2 Developers (one per sub-team, Team A Intelligence / Team B Work-Order Platform), 1 Business/Systems Analyst, 1 QA — matching the course's Option 1 team make-up. Estimates use relative story points (Fibonacci: 1, 2, 3, 5, 8), not hours, per Module 3's agile-estimation guidance.

---

## 1. Project Backlog (WBS)

Work is decomposed into four streams: **PM** (project management, both sub-teams), **BA** (requirements/analysis, both sub-teams), **Team A** (Intelligence — classification, severity, duplicates), **Team B** (Work-Order Platform — intake, routing, technician app, SLA).

### Stream: Project Management

| ID | Task | Points | Sprint |
|---|---|---:|---|
| PM-1 | Write and sign project charter (scope, objectives, stakeholders, roles) | 3 | 1 |
| PM-2 | Build WBS and risk register with mitigation tasks | 3 | 1 |
| PM-3 | Sprint 1 kickoff, demo, and retrospective | 2 | 1 |
| PM-4 | Sprint 2 kickoff, demo, and retrospective | 2 | 2 |
| PM-5 | Sprint 3 kickoff, final demo, and retrospective | 2 | 3 |
| PM-6 | Weekly status tracking (planned vs. actual, velocity) | 3 | 1–3 |

**PM subtotal: 15 points**

### Stream: Business Analysis / Requirements

| ID | Task | Points | Sprint |
|---|---|---:|---|
| BA-1 | Actor and use-case analysis (reporter, technician, facilities admin) | 3 | 1 |
| BA-2 | Data model / ERD (report, work order, user, classification, SLA) | 5 | 1 |
| BA-3 | Activity diagram — report lifecycle, intake to closure | 3 | 1 |
| BA-4 | Requirements specification document (functional + non-functional) | 5 | 1 |
| BA-5 | Acceptance criteria per feature, reviewed with QA | 3 | 2 |

**BA subtotal: 19 points**

### Stream: Team A — Intelligence

| ID | Task | Points | Sprint |
|---|---|---:|---|
| A-1 | Define intake data contract (image + text payload passed to classifier) | 2 | 1 |
| A-2 | Category classifier — stub/rule-based version for the walking skeleton | 3 | 1 |
| A-3 | Severity scorer — stub/rule-based version for the walking skeleton | 3 | 1 |
| A-4 | Real category classifier (text + image model integration) | 8 | 2 |
| A-5 | Severity scoring model, tuned against labeled sample reports | 5 | 2 |
| A-6 | Duplicate-candidate detection (same category + location + open window) | 8 | 2 |
| A-7 | Classifier confidence score + human-override hook for dispatcher review | 3 | 2 |
| A-8 | Duplicate-detection precision/recall tuning against a labeled test set | 5 | 3 |
| A-9 | Duplicate-merge decision API (confirm/reject a candidate match) | 3 | 3 |
| A-10 | Classification accuracy evaluation harness wired into CI | 5 | 3 |
| A-11 | Load test the classification pipeline (burst of concurrent reports) | 3 | 3 |

**Team A subtotal: 48 points**

### Stream: Team B — Work-Order Platform

| ID | Task | Points | Sprint |
|---|---|---:|---|
| B-1 | Work-order data model and state machine (open → assigned → in-progress → resolved → closed) | 5 | 1 |
| B-2 | Student-facing intake form (photo upload + text description) | 5 | 1 |
| B-3 | Manual triage path — dispatcher assigns category/severity/team by hand | 3 | 1 |
| B-4 | Authentication stub (campus SSO or equivalent login) | 3 | 1 |
| B-5 | Walking skeleton: intake → stub classifier → manual assignment → technician view, demoed end of Sprint 1 | 5 | 1 |
| B-6 | Auto-routing rules engine (category + severity + location → maintenance team) | 8 | 2 |
| B-7 | Technician queue app (assigned tickets, status updates) | 5 | 2 |
| B-8 | SLA clock (time-to-acknowledge / time-to-resolve targets by severity tier) | 5 | 2 |
| B-9 | CI/CD pipeline; cross-team integration tests (Team A ↔ Team B contract) | 5 | 2 |
| B-10 | SLA breach escalation + in-app/email notification | 3 | 2 |
| B-11 | SLA dashboard for facilities staff (open/overdue tickets, load by team) | 5 | 3 |
| B-12 | Duplicate-merge UI (confirm a flagged duplicate, merge reporters into one ticket) | 3 | 3 |
| B-13 | Reporter status-tracking page | 3 | 3 |
| B-14 | Accessibility pass on the public intake form (WCAG 2.1 AA) | 5 | 3 |
| B-15 | Performance hardening and edge-case handling (large images, concurrent submits) | 5 | 3 |

**Team B subtotal: 63 points**

### Stream: Quality Assurance

| ID | Task | Points | Sprint |
|---|---|---:|---|
| QA-1 | Test plan and test case specification | 3 | 1 |
| QA-2 | Manual test execution — walking skeleton | 2 | 1 |
| QA-3 | Integration test suite (Team A ↔ Team B contract, routing, SLA) | 5 | 2 |
| QA-4 | Regression suite + defect triage process | 3 | 2 |
| QA-5 | Accessibility audit of the intake form and dashboard | 3 | 3 |
| QA-6 | Final test report and demo rehearsal | 3 | 3 |

**QA subtotal: 19 points**

**Total backlog: 164 points**

---

## 2. Sprint Assignment

| Sprint | Weeks | Theme (per course frame) | Points Committed |
|---|---|---|---:|
| **Sprint 1** | 1–4 | Requirements and models; walking skeleton end to end; stub logic acceptable | 51 |
| **Sprint 2** | 5–8 | Real functionality; cross-team integration; CI green on every commit | 57 |
| **Sprint 3** | 9–12 | Hardening and coverage; performance and edge cases; demonstration | 56 |

Points are roughly balanced across the three sprints (51 / 57 / 56) for a 5-person team, consistent with a sustainable ~10–12 points per person per sprint. Sprint 1 is intentionally not the lightest sprint: the walking-skeleton gate (Module 3 / course-option requirement) demands a thin but complete slice through every layer — intake UI, stub classification, manual routing, and a technician view — by the Week 4 demo, which is why B-5 and its supporting tasks are front-loaded.

### Sprint 1 Demo Criterion
A report can be submitted with a photo and text, given a stub classification, manually routed by a dispatcher, and appear in a technician's queue — full path, end to end, stubs allowed.

### Sprint 2 Demo Criterion
Five sample reports arrive; the real classifier and routing engine auto-assign four of them correctly and the fifth (an ambiguous/high-severity case) is correctly escalated for review — matching the option's own stated demo target.

### Sprint 3 Demo Criterion (final)
Five reports arrive live in front of the class: four route automatically end to end including SLA tracking, one is a duplicate of an already-open ticket and is correctly detected, merged, and reflected on the SLA dashboard.

---

## 3. Scope Management — What Gets Cut If the Backlog Doesn't Fit

At 164 points across three sprints for a 5-person team, this backlog is sized to fit without dropping a full epic, unlike several of the higher-integration-risk options (per the course's own option-comparison table, this option carries **medium** integration risk and **no external dependency**). If Sprint 1 or Sprint 2 velocity comes in below plan, cut in this order — each item is chosen so that cutting it preserves the required demo criterion for its sprint:

1. **SMS/email escalation notifications (B-10)** — keep the SLA clock and in-app escalation state; drop the outbound notification channel. The dashboard still shows the breach.
2. **Load/performance testing as a dedicated task (A-11, B-15)** — fold into regular QA regression pass instead of a separate hardening sprint task.
3. **Classifier confidence + human override (A-7)** — ship the classifier without a manual override UI; dispatchers can still edit a work order's category directly through the existing manual-triage path from Sprint 1.
4. **Duplicate-merge UI polish (B-12)** — ship duplicate detection and flagging (A-6, A-8) without a dedicated merge screen; merge handled as a direct database action for the demo if needed.
5. **Full WCAG 2.1 AA accessibility pass (B-14)** — descope to automated accessibility linting only (e.g., axe-core in CI) rather than a full manual audit, if QA capacity is the constraint.

Items **not** eligible for cutting, because they are required by the option's own demo criterion and the course's Sprint 1 gate: the walking skeleton (B-5), the real classifier and auto-routing (A-4, A-6, B-6), the SLA clock (B-8), and cross-team integration tests (B-9, QA-3).

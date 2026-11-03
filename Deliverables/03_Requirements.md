# High-Level Requirements — CampusFix
### Campus Facilities Triage System — Option 03, Track A
**CS 4800.02 · Software Engineering · Fall 2026**

Source documents: `01_Business_Plan.md` (Product Overview) and `02_Task_List_Sprint_Plan.md`. Functional requirements describe what the system does; non-functional requirements describe how well it must do it, and each non-functional requirement carries an objectively testable acceptance criterion, per Module 3's estimation/verification guidance and the course's emphasis on requirements precise enough for both a human team and a model to build from.

---

## 1. Functional Requirements

| ID | Requirement | Primary Actor |
|---|---|---|
| FR-1 | The system shall allow a reporter (student, faculty, or staff) to submit a facilities issue with at least one photo and a text description. | Reporter |
| FR-2 | The system shall require the reporter to be authenticated via campus credentials before a report can be submitted. | Reporter |
| FR-3 | The system shall automatically classify each submitted report into a maintenance category (electrical, plumbing, HVAC, structural, custodial, safety/hazard, other). | Intelligence module |
| FR-4 | The system shall automatically assign each submitted report a severity tier (routine, urgent, emergency). | Intelligence module |
| FR-5 | The system shall compare each new report against currently open work orders and flag it as a likely duplicate when it matches an open report by category, location, and time window. | Intelligence module |
| FR-6 | The system shall allow a facilities dispatcher to manually review and, if necessary, correct the automatically assigned category or severity of a work order. | Facilities Dispatcher |
| FR-7 | The system shall automatically route a classified work order to the maintenance team responsible for its category, severity, and building/location. | Work-Order Platform |
| FR-8 | The system shall allow a facilities dispatcher to manually assign or re-assign a work order to a maintenance team when automatic routing does not apply or is overridden. | Facilities Dispatcher |
| FR-9 | The system shall present each maintenance technician with a queue of work orders assigned to their team, sorted by severity and age. | Technician |
| FR-10 | The system shall allow a technician to update a work order's status (e.g., acknowledged, in progress, resolved) and add resolution notes. | Technician |
| FR-11 | The system shall attach an SLA target for time-to-acknowledge and time-to-resolve to every work order, based on its severity tier. | Work-Order Platform |
| FR-12 | The system shall automatically escalate a work order when it breaches its SLA target, and notify the responsible facilities supervisor. | Work-Order Platform |
| FR-13 | The system shall allow the original reporter to view the current status of their submitted report at any time. | Reporter |
| FR-14 | The system shall allow a facilities dispatcher to confirm or reject a flagged duplicate; on confirmation, the system shall merge the duplicate report's data into the original work order without discarding either reporter's identity. | Facilities Dispatcher |
| FR-15 | The system shall provide facilities staff with a dashboard showing all open and overdue work orders, filterable by team, category, severity, and SLA status. | Facilities Manager |
| FR-16 | The system shall maintain a complete audit history of state changes, assignments, and status updates for every work order. | Work-Order Platform |
| FR-17 | The system shall restrict access to facilities-staff and dispatcher functions to authenticated users holding the appropriate role (reporter, technician, dispatcher, or facilities manager). | Work-Order Platform |
| FR-18 | The system shall allow facilities staff to search and filter historical (closed) work orders by category, location, date range, and severity. | Facilities Manager |

---

## 2. Non-Functional Requirements

Each requirement below states the quality attribute, then a **verification criterion**: a concrete, measurable test that determines pass/fail. A requirement with no measure attached is not usable as an engineering target, so every entry here names a number, a method, or both.

### NFR-1 — Performance (Response Time)
**Requirement:** The system shall return a response to a report-submission request within an acceptable time under normal load.
**Verification Criterion:** Under a load test of 200 concurrent simulated users submitting reports, the 95th-percentile server response time for a report submission (excluding client-side image upload transfer time) shall not exceed 2 seconds, measured with a load-testing tool (e.g., k6 or JMeter) against the staging environment.

### NFR-2 — Classification Accuracy
**Requirement:** The Intelligence module's automatic category classification shall be accurate enough to reduce, not increase, manual dispatcher workload.
**Verification Criterion:** On a held-out labeled evaluation set of at least 100 sample reports, the category classifier shall achieve at least 85% top-1 accuracy against the human-labeled category, measured by the automated evaluation harness (Task A-10) and reported per sprint.

### NFR-3 — Duplicate Detection Precision and Recall
**Requirement:** Duplicate detection shall flag true duplicates without excessively flagging unrelated reports.
**Verification Criterion:** On a labeled evaluation set of paired duplicate and non-duplicate reports (at least 50 known duplicate pairs and 50 known non-duplicate pairs), the duplicate detector shall achieve at least 80% recall (true duplicates flagged) and at least 75% precision (flagged pairs that are true duplicates), measured by the evaluation harness (Task A-8).

### NFR-4 — Availability
**Requirement:** The system shall be available for report submission and status checking during the academic term with minimal unplanned downtime.
**Verification Criterion:** The production/staging deployment shall maintain at least 99.0% uptime measured over any rolling 30-day window via uptime-monitoring tooling (e.g., a scheduled health-check probe hitting `/health` every 5 minutes), excluding scheduled maintenance windows announced at least 24 hours in advance.

### NFR-5 — Scalability
**Requirement:** The system shall handle realistic peak submission volume for a mid-size campus without degrading response time.
**Verification Criterion:** The system shall sustain a sustained load of 50 report submissions per minute for a continuous 10-minute period with 95th-percentile response time remaining within the NFR-1 threshold (2 seconds), verified by a load test scaled to that submission rate.

### NFR-6 — SLA Timer Accuracy
**Requirement:** SLA breach detection shall trigger reliably and on time.
**Verification Criterion:** In automated integration tests that create a work order with an artificially shortened SLA window, the system shall transition the ticket to "escalated" state and fire the escalation notification within 60 seconds of the SLA deadline passing, verified for 100% of test runs across at least 20 executions.

### NFR-7 — Security (Authentication & Authorization)
**Requirement:** The system shall prevent unauthenticated or under-privileged access to restricted functions and data.
**Verification Criterion:** An automated security test suite (or manual penetration-test checklist) shall confirm that 100% of dispatcher-, technician-, and facilities-manager-only API endpoints return an authorization failure (HTTP 401/403) when called by an unauthenticated request or by an authenticated user lacking the required role, across all endpoints listed in the API specification.

### NFR-8 — Data Privacy
**Requirement:** The system shall protect reporter-identifying information from exposure to unauthorized parties, consistent with FERPA obligations for student-submitted data.
**Verification Criterion:** A manual review of every API response and dashboard view accessible to the "technician" role shall confirm that no reporter personally-identifying information (name, student ID, email) beyond what is operationally necessary is exposed; any exposure found is a defect that must be closed before the Sprint 3 demo, tracked as zero open critical-severity privacy defects at release.

### NFR-9 — Usability / Accessibility
**Requirement:** The public-facing reporting form shall be usable by reporters with disabilities.
**Verification Criterion:** The reporting form and reporter status page shall achieve zero critical or serious violations on an automated WCAG 2.1 AA scan (e.g., axe-core) and shall be confirmed navigable end-to-end using keyboard-only input and a screen reader (e.g., NVDA or VoiceOver) in a manual QA pass, per Task B-14/QA-5.

### NFR-10 — Maintainability
**Requirement:** The codebase shall be structured so a developer who did not write a given module can safely modify it.
**Verification Criterion:** Automated test coverage across both team modules shall be at least 70% of statements at the Sprint 3 demo, measured by the CI coverage report, and the CI pipeline shall pass (all tests green) on every merge to the main branch throughout Sprint 2 and Sprint 3.

### NFR-11 — Interoperability (Module Contract Stability)
**Requirement:** The Intelligence module and the Work-Order Platform module shall communicate through a stable, versioned contract so either sub-team can iterate independently.
**Verification Criterion:** The integration test suite (Task B-9/QA-3) covering the classification-request/response contract between the two modules shall pass with zero contract-breaking changes merged without a corresponding version bump, verified automatically in CI on every pull request touching either module's API boundary.

### NFR-12 — Portability
**Requirement:** The system shall be deployable to a fresh environment without manual, undocumented setup steps.
**Verification Criterion:** A team member other than the one who built the deployment pipeline shall be able to stand up a working instance of the system from a clean environment using only the Deployment Guide deliverable, in under 30 minutes, verified as a checklist item before the final demo.

---

## 3. Traceability Note

Every functional requirement above maps to at least one backlog task in `02_Task_List_Sprint_Plan.md` (e.g., FR-5 and FR-14 trace to A-6/A-8/A-9/B-12; FR-11/FR-12 trace to B-8/B-10). Non-functional requirements NFR-2, NFR-3, NFR-6, and NFR-9 each have a dedicated evaluation or hardening task in Sprint 3 (A-8, A-10, B-14/QA-5) specifically because they cannot be verified as "done" until real functionality exists to measure — consistent with the course's guidance that estimation and verification are planning activities, not end-of-project afterthoughts.

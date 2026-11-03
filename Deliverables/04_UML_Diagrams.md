---
geometry: margin=1in
---

# High-Level UML Diagrams — CampusFix
### Campus Facilities Triage System — Option 03, Track A
**CS 4800.02 · Software Engineering · Fall 2026**

Source documents: `01_Business_Plan.pdf` (Product Overview), `02_Task_List_Sprint_Plan.pdf` (Backlog), and `03_Requirements.pdf` (Functional & Non-Functional Requirements). This document models the system's actors and behavior at a high level using one UML Use Case diagram and two UML Activity diagrams, per the course's Week 4 deliverable (Use Cases, Activity Diagrams & Data Model) and Module 3/4 modeling guidance.

---

## 1. Use Case Diagram

The use case diagram captures every actor who interacts with CampusFix and the behavior the system exposes to each of them, traced back to the functional requirements in `03_Requirements.pdf`. Two of the actors — the **Intelligence Module** and the **Work-Order Platform** — are modeled as system actors rather than human actors: they perform automated behavior (classification, duplicate detection, routing, SLA tracking) on behalf of the system itself, which is the standard UML convention for representing an automated process that another part of the system depends on as a black box.

![Use Case Diagram](assets/use_case_diagram.pdf)

### 1.1 Actors

| Actor | Type | Role |
|---|---|---|
| Reporter | Human, primary | Student, faculty, or staff member submitting a facilities issue and checking on it |
| Facilities Dispatcher | Human, primary | Reviews automated classification/routing exceptions, confirms duplicates, manually assigns tickets |
| Maintenance Technician | Human, primary | Works assigned tickets from intake to resolution |
| Facilities Manager | Human, primary | Monitors SLA compliance and historical ticket data across all teams |
| Intelligence Module | System, secondary | Classifies reports and detects duplicates (traces to FR-3, FR-4, FR-5) |
| Work-Order Platform | System, secondary | Routes tickets and tracks the SLA clock (traces to FR-7, FR-11, FR-12) |

### 1.2 Use Cases and Requirement Traceability

| Use Case | Traces to |
|---|---|
| Submit Facilities Report | FR-1 |
| Authenticate User | FR-2 |
| View Report Status | FR-13 |
| Classify Report (Category & Severity) | FR-3, FR-4 |
| Detect Duplicate Report | FR-5 |
| Review / Override Classification | FR-6 |
| Route Work Order | FR-7 |
| Manually Assign Work Order | FR-8 |
| Manage Technician Queue | FR-9 |
| Update Work Order Status | FR-10 |
| Track SLA & Escalate Breach | FR-11, FR-12 |
| Confirm & Merge Duplicate | FR-14 |
| View SLA Dashboard | FR-15 |
| Search Historical Work Orders | FR-18 |

### 1.3 Relationship Notes

- **`<<include>>`** models mandatory, always-performed sub-behavior: submitting a report or checking status always requires authentication; submitting a report always triggers classification, which always triggers a duplicate check, which always triggers routing, which always starts the SLA clock. This chain is the automated pipeline at the heart of the system.
- **`<<extend>>`** models optional, conditional behavior that only runs under specific circumstances: a dispatcher only reviews/overrides a classification when the automated result looks wrong, only confirms and merges a duplicate when one was actually flagged, and only manually assigns a ticket when automatic routing was not confident enough.

---

## 2. Activity Diagram — Facilities Report Lifecycle (Intake to Closure)

This diagram traces the full path of a single report from submission to closure across all five participants, showing where the flow branches on the two decisions that matter most to the option's design: whether a report is a duplicate, and whether automatic routing was confident enough to act without a human.

![Activity Diagram — Report Lifecycle](assets/activity_report_lifecycle.pdf)

**Walkthrough:**

1. The Reporter submits a report with a photo and text description.
2. The Intelligence Module classifies its category and severity, then checks it against open tickets for a duplicate.
3. **If a duplicate is found**, the Dispatcher reviews and confirms it; on confirmation, the new report is merged into the existing work order and the reporter is notified — the flow ends without creating a new ticket (FR-14).
4. **If no duplicate is found**, the Work-Order Platform auto-routes the ticket to the responsible maintenance team and starts the SLA clock (FR-7, FR-11).
5. **If routing confidence is low**, the Dispatcher manually assigns the team instead (FR-8); either way, the ticket reaches the Technician's queue.
6. The Technician acknowledges the ticket, performs the repair, and updates its status to resolved (FR-9, FR-10).
7. The Work-Order Platform closes the ticket, stops the SLA clock, and notifies the reporter (FR-12), who can see the resolved status (FR-13).

This is the same flow the Sprint 1 walking skeleton (Task B-5) builds end to end with stub classification, and that Sprint 2/3 replace with real classification, real routing, and a real SLA clock (Tasks A-4, A-6, B-6, B-8).

---

## 3. Activity Diagram — SLA Monitoring & Escalation

This diagram isolates the SLA-breach path referenced in FR-11/FR-12 and NFR-6, since it runs independently of — and in parallel with — the main report lifecycle for as long as a ticket stays open.

![Activity Diagram — SLA Monitoring & Escalation](assets/activity_sla_escalation.pdf)

**Walkthrough:**

1. The SLA timer starts the moment a work order is routed (from step 4 of the lifecycle diagram above).
2. The Work-Order Platform continuously checks elapsed time against the ticket's SLA target for its severity tier.
3. **If the ticket resolves within its SLA window**, monitoring simply ends with the ticket closed on time — no escalation occurs.
4. **If the SLA target is breached**, the ticket is flagged and its priority raised, and the Facilities Supervisor is notified.
5. The Dispatcher decides whether the ticket needs to be reassigned to a different technician or team, or whether the current team is already working it and just needs the revised, escalated SLA target applied.
6. Either way, tracking resumes against the (now escalated) SLA target until the ticket closes.

This flow is the acceptance target for NFR-6 (SLA Timer Accuracy) and is verified by Task B-8/B-10's integration tests: an artificially shortened SLA window must trigger this exact escalation path within 60 seconds of breach.

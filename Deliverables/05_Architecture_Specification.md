---
geometry: margin=1in
---

# Software Architecture Specification — CampusFix
### Campus Facilities Triage System — Option 03, Track A
**CS 4800.02 · Software Engineering · Fall 2026**

Source documents: `01_Business_Plan.pdf` (Product Overview, Technology Stack), `03_Requirements.pdf` (Functional & Non-Functional Requirements), `04_UML_Diagrams.pdf` (Use Cases, Activity Diagrams). This specification defines the architecture that satisfies those requirements, states the external systems and actors the application must interact with, and is realized in the Software Architecture Diagram in Section 9.

---

## 1. Introduction

### 1.1 Purpose
This document specifies the software architecture for CampusFix: the components the system is built from, how those components are deployed and communicate, which external systems and human actors the application interacts with, and how each architectural decision supports a specific functional or non-functional requirement from `03_Requirements.pdf`.

### 1.2 Scope
The architecture covers the full system as scoped for the three-sprint class project: the two team-owned services (Intelligence and Work-Order Platform), their shared client applications, their data stores, and their integration points with systems outside the application's own deployment boundary.

---

## 2. Architectural Goals and Constraints

| Driver | Source | Architectural Implication |
|---|---|---|
| Two independently owned sub-teams (Intelligence / Work-Order Platform) must build and integrate in parallel across three 4-week sprints | `02_Task_List_Sprint_Plan.pdf`; course Option 03 team structure | The system is split into two independently deployable services with a stable, versioned API contract between them, not a single shared codebase |
| 95th-percentile response time ≤ 2s under 200 concurrent users | NFR-1 | Stateless application services behind a load balancer; no synchronous long-running work on the request path |
| Sustain 50 submissions/minute for 10 minutes without degradation | NFR-5 | Horizontally scalable Work-Order Platform service; image upload offloaded to dedicated object storage rather than passed through the application tier |
| Classifier/duplicate-detector contract must stay stable and versioned, verified in CI | NFR-11 | Intelligence Service exposes a documented REST contract (`/classify`, `/duplicate-check`) that Work-Order Platform calls synchronously; contract changes are versioned |
| SLA breach must be detected and escalated within 60 seconds | NFR-6 | A dedicated SLA Scheduler component inside the Work-Order Platform service, polling/timer-driven, decoupled from the request/response cycle |
| No externally required service for the class-project demo (course Option 03: "External Dependency: None") | Course project option comparison | Every external system in Section 4.2 is either stubbable for the demo or optional/pluggable (the classification model can run self-hosted) |
| Deployable from a clean environment in under 30 minutes using only the Deployment Guide | NFR-12 | Containerized services (Docker) with a documented, scripted startup — no manual configuration steps |
| 70% automated test coverage, CI green on every merge | NFR-10 | Clear component boundaries that are independently unit-testable; integration tests run against the versioned service contract |

---

## 3. Architectural Style

**CampusFix uses a service-oriented modular architecture: two independently deployable services — the Work-Order Platform Service and the Intelligence Service — each internally organized in layers, communicating over a synchronous REST/JSON contract.**

This was chosen over the two most obvious alternatives:

- **A single monolith** was rejected because the project is explicitly staffed as two sub-teams (Team A: Intelligence, Team B: Work-Order Platform) building in parallel from Sprint 1; a monolith would force the teams to coordinate on a single deployable artifact and a single codebase, increasing integration risk exactly where the course's own option comparison already flags this option as carrying *medium* integration risk.
- **A full microservices decomposition** (separate services per component — routing, SLA, notifications, etc.) was rejected as unnecessary complexity for a 12-week, moderate-scale project: it would multiply the number of deployables, network hops, and failure modes without a corresponding requirement that demands it (the NFRs call for one shared contract to stay stable — NFR-11 — not for independent scaling of five sub-components).

The two-service split directly mirrors the team boundary, gives each sub-team an independently testable and deployable unit, and keeps the number of runtime deployables small enough to meet NFR-12's 30-minute deployment target.

---

## 4. System Context

### 4.1 Actors (human, inside the campus community)

| Actor | Interacts With | Primary Use Cases (see `04_UML_Diagrams.pdf`) |
|---|---|---|
| Reporter (student, faculty, or staff) | Reporter Portal | Submit Facilities Report, View Report Status |
| Facilities Dispatcher | Facilities Dashboard | Review/Override Classification, Manually Assign Work Order, Confirm & Merge Duplicate |
| Maintenance Technician | Technician App | Manage Technician Queue, Update Work Order Status |
| Facilities Manager | Facilities Dashboard | View SLA Dashboard, Search Historical Work Orders |

These are the same four actors modeled in the Use Case Diagram. No actor requires a role not already covered by one of CampusFix's own client applications.

### 4.2 External Systems (outside the application's deployment boundary)

| External System | Direction | Purpose | Required for the class-project demo? |
|---|---|---|---|
| **Campus SSO / Identity Provider** | CampusFix → SSO | Authenticates every reporter, dispatcher, technician, and facilities manager via OAuth 2.0 / SAML before any restricted action (FR-2, FR-17); this is also why no ledger or signed-record component is needed — identity is already verified upstream | Can be stubbed with a mock identity provider for the Sprint 1 walking skeleton; a real campus SSO integration is a Sprint 2/3 hardening item |
| **Email / Notification Gateway** | CampusFix → Gateway | Delivers reporter and supervisor notifications (ticket resolved, SLA breach escalated — FR-12) over SMTP or a transactional email API | No — in-app status (FR-13) satisfies the demo; email is an enhancement, not a blocking dependency |
| **External Classification Model API (optional)** | Intelligence Service → External API | A pluggable, swappable inference backend the Category Classifier and Severity Scorer can call instead of a self-hosted model | No — the option's own comparison table lists this system's external dependency as "None"; CampusFix therefore defaults to a self-hosted/in-process model and treats the external API as an optional alternative behind the same internal interface, never a hard requirement |

No external system is required for CampusFix to meet its own demo criteria; every integration in this table is either stubbable or optional, consistent with the course's classification of this option as carrying no required external dependency.

---

## 5. Component View

### 5.1 Presentation Layer — Client Applications
Three client applications share one responsive codebase family (per the Business Plan's technology stack: a React/SPA frontend) and talk to the Application Layer only through its REST API — none of them access the database or the Intelligence Service directly.

| Component | Responsibility | Traces to |
|---|---|---|
| Reporter Portal | Photo + text report submission, status lookup | FR-1, FR-13 |
| Technician App | Assigned queue, status updates | FR-9, FR-10 |
| Facilities Dashboard | Classification override, manual assignment, duplicate confirmation, SLA dashboard, historical search | FR-6, FR-8, FR-14, FR-15, FR-18 |

### 5.2 Application Layer — Work-Order Platform Service (Team B)
Owns every work order from creation to closure and is the only component with direct database access — a deliberate boundary (see Section 5.4) that keeps the Intelligence Service stateless.

| Component | Responsibility | Traces to |
|---|---|---|
| Intake & Validation Service | Accepts report submissions, validates payload, stores the photo in Object Storage, creates the initial report record | FR-1 |
| Routing Engine | Applies routing rules against a classification result to assign a maintenance team; falls back to manual assignment when confidence is low | FR-7, FR-8 |
| Work-Order Lifecycle Service | Owns the work-order state machine (open → assigned → in-progress → resolved → closed) and its audit history | FR-9, FR-10, FR-16 |
| SLA Scheduler & Escalation Clock | Attaches an SLA target per severity tier, polls for breaches, and triggers escalation | FR-11, FR-12, NFR-6 |
| Notification Service | Sends in-app and (optionally) email notifications on status change and SLA breach | FR-12, FR-13 |
| Auth & Session Middleware | Validates the campus SSO token on every request and enforces role-based access | FR-2, FR-17, NFR-7 |

### 5.3 Intelligence Service (Team A)
A stateless, independently deployable service. It receives everything it needs in the request payload and never queries the database directly — see the key design decision below.

| Component | Responsibility | Traces to |
|---|---|---|
| Category Classifier | Classifies a report's maintenance category from its photo and text | FR-3 |
| Severity Scorer | Scores a report's severity tier | FR-4 |
| Duplicate Detector | Compares an incoming report against the candidate open tickets supplied by the Work-Order Platform and flags likely duplicates | FR-5 |

### 5.4 Key Design Decision — Intelligence Service Statelessness
The Duplicate Detector needs to compare a new report against *currently open* work orders (FR-5), but the Work-Order Platform Service is the sole owner of that data (Section 5.2). Rather than granting the Intelligence Service direct database access — which would couple two independently deployable services to the same schema and violate the clean service boundary this architecture is built around — the Work-Order Platform queries the candidate set of open tickets itself and includes their relevant metadata (category, location, time window) in the `/duplicate-check` request payload. This keeps the Intelligence Service fully stateless, keeps the inter-service contract self-contained and easy to version (satisfying NFR-11), and means the Intelligence Service can be scaled, tested, or even redeployed with a different model backend without any database migration coordination.

### 5.5 Data Layer

| Store | Contents | Traces to |
|---|---|---|
| PostgreSQL | Work orders, users, reports, SLA state, audit history | FR-1, FR-9–FR-18, NFR-10 |
| Object Storage | Report photo attachments, referenced by URL from PostgreSQL records | FR-1 |

---

## 6. Integration & Communication View

| Connection | Protocol | Notes |
|---|---|---|
| Client Applications → Work-Order Platform | REST/JSON over HTTPS | Single API surface; all three client apps use the same endpoints with role-scoped responses |
| Client Applications → Campus SSO | OAuth 2.0 / SAML redirect | Login/token issuance; the Work-Order Platform validates the resulting token on every subsequent request (never re-prompts the external system per request) |
| Work-Order Platform → Intelligence Service | REST/JSON, `POST /classify`, `POST /duplicate-check` | Synchronous request/response; versioned contract per NFR-11; covered by the integration test suite (Task B-9/QA-3 in `02_Task_List_Sprint_Plan.pdf`) |
| Intelligence Service → External Classification Model API | REST, optional | Only invoked if the Intelligence Service is configured with an external model backend instead of its self-hosted default |
| Work-Order Platform → Email/Notification Gateway | SMTP or transactional email API | Fire-and-forget from the Notification Service; failure to send does not block ticket state transitions |
| Work-Order Platform → PostgreSQL / Object Storage | Internal data access (ORM / SDK) | No other component touches these stores directly |

---

## 7. Deployment View

Per the Business Plan's technology stack, each service is packaged as a Docker container:

- **campusfix-web** — the three client applications, served as static assets (or via a lightweight Node server) behind HTTPS.
- **campusfix-workorder** — the Work-Order Platform Service (stateless API process; horizontally scalable to meet NFR-5).
- **campusfix-intelligence** — the Intelligence Service (stateless; can scale independently of the Work-Order Platform since classification is compute-bound while work-order operations are I/O-bound).
- **PostgreSQL** and **Object Storage** — managed/external-to-the-app-tier data services, provisioned once per environment.

A documented `docker-compose` (or equivalent) startup, referenced by the course's Deployment Guide deliverable, brings up all three application containers against a seeded database — the mechanism NFR-12 is verified against (a teammate who did not build the pipeline standing up a working instance in under 30 minutes). CI/CD (GitHub Actions, per the Business Plan) builds and tests each service independently and only promotes a build when its own test suite is green, consistent with the course's CI/CD module and NFR-10.

---

## 8. Cross-Cutting Concerns

| Concern | Architectural Treatment | Traces to |
|---|---|---|
| Security | All restricted endpoints sit behind the Auth & Session Middleware; role-based access checked per request, not per UI screen | NFR-7 |
| Data Privacy | Technician-facing responses are filtered at the Work-Order Lifecycle Service layer to exclude reporter PII beyond operational necessity | NFR-8 |
| Accessibility | Enforced at the Presentation Layer only (WCAG 2.1 AA applies to the client applications, not the backend services) | NFR-9 |
| Performance & Scalability | Stateless application services, offloaded image storage, and an asynchronous-friendly SLA Scheduler keep the request path short | NFR-1, NFR-5 |
| Maintainability | Clean service and component boundaries (Section 5) make each piece independently unit-testable | NFR-10 |
| Interoperability | A single documented, versioned contract between the two services (Section 6) | NFR-11 |

---

## 9. Software Architecture Diagram

![CampusFix Software Architecture Diagram](assets/architecture_diagram.pdf)

The diagram shows, left to right and top to bottom: the four human actors and the two genuinely external systems (dashed boxes); the Presentation Layer's three client applications; the Application Layer (Work-Order Platform Service) and its six internal components, including the shared Auth & Session Middleware; the Intelligence Service as a separate container with its three components; and the Data Layer's two stores. Every arrow is labeled with the protocol or purpose of that connection and points in the direction of the call, so the diagram can be read as a data-flow map as well as a structure map.

---

## 10. Traceability Summary

Every component in Section 5 traces to at least one functional requirement in `03_Requirements.pdf`, and every architectural decision in Sections 2–3 and 8 traces to at least one non-functional requirement. The two requirements with no direct architectural component — NFR-2 (Classification Accuracy) and NFR-3 (Duplicate Detection Precision/Recall) — are properties *measured against* the Category Classifier and Duplicate Detector components (Section 5.3) by the evaluation harness already scheduled as Task A-10 in `02_Task_List_Sprint_Plan.pdf`, rather than structural decisions in their own right.

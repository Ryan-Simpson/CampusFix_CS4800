# Business Plan — CampusFix
### A Campus Facilities Triage System
**CS 4800.02 · Software Engineering · Fall 2026**
**Course Project Option:** Option 03 · Track A — Campus Facilities Triage System
**Prepared by:** [Team Name / Student Names]
**Date:** [Insert Date]

---

## 1. Executive Summary

### 1.1 Business Concept

CampusFix is a web-based facilities-maintenance triage platform for university campuses. Students, faculty, and staff report physical-plant issues — a broken light fixture, a leaking pipe, a malfunctioning HVAC unit, a safety hazard — by submitting a photo and a short text description from any browser. The system automatically classifies the issue by category and severity, detects when a new report describes a problem someone has already reported, and routes the resulting work order to the correct maintenance team with a service-level-agreement (SLA) clock attached. Facilities staff work the ticket to closure through a technician-facing queue, and the reporting party sees the status of their submission the entire time.

The core value proposition is speed and accuracy at the moment of intake: today, campus facilities issues are reported by phone call, email, or paper form, triaged manually by a dispatcher, and frequently re-reported by multiple people because no one can tell a duplicate has already been filed. CampusFix removes the manual triage bottleneck and the duplicate-reporting problem in one system.

### 1.2 Target Market

The primary market is **facilities management (FM) departments at higher-education institutions** — public and private universities, community colleges, and CSU/UC-scale systems — that operate their own maintenance staff and currently rely on phone/email intake or a legacy work-order system with no automated triage. A mid-size campus (10,000–35,000 students, several hundred buildings and rooms) is the target beachhead, sized similarly to Cal Poly Pomona.

Secondary markets, reachable once the core product is proven, include K-12 school districts (multi-site facilities with the same reporting-and-routing problem at smaller scale), corporate and healthcare campuses with in-house facilities teams, and residential/commercial property management companies managing distributed maintenance requests across many units.

### 1.3 Proposed Solution

CampusFix is built as two integrated modules that together carry a facilities issue from photo to closed ticket:

- **Intelligence module** — parses the photo and text of an incoming report, classifies it into a maintenance category (electrical, plumbing, HVAC, structural, custodial, safety/hazard, other), scores its severity (routine, urgent, emergency), and checks incoming reports against open work orders to flag likely duplicates of the same physical issue.
- **Work-Order Platform module** — owns the lifecycle of a work order from creation to closure: the intake form students use to submit a report, the routing rules that assign a classified report to the correct maintenance team, the technician-facing queue and status app, and the SLA clock that tracks time-to-acknowledge and time-to-resolve and escalates a ticket automatically when it breaches its window.

No blockchain, distributed ledger, or signed-record component is required for this option — every reporter is a verified member of the campus community authenticated through existing campus credentials, so there is no adversarial trust problem to solve with a ledger. The engineering difficulty in this option is entirely in the classification quality, the routing logic, and the reliability of the two modules integrating cleanly, not in cryptographic verification.

### 1.4 Team

The team is organized around the two modules the option specifies, following the course's standard four-role team structure (Project Manager, Developer(s), Business/Systems Analyst, Quality Assurance), split across two sub-teams that integrate continuously rather than at the end of the project.

| Role | Owner | Responsibilities |
|---|---|---|
| Project Manager | [Name] | Owns the schedule, the risk register, and sprint ceremonies (kickoff, demo, retrospective) for both sub-teams |
| Team A Lead — Intelligence | [Name] | Image/text classification, severity scoring, duplicate detection |
| Team B Lead — Work-Order Platform | [Name] | Intake UI, work-order state machine, routing rules, technician app, SLA clock |
| Business/Systems Analyst | [Name] | Requirements capture, use cases, data model, acceptance criteria |
| Quality Assurance | [Name] | Test plan, test execution, defect tracking, accessibility pass |

*Team composition to be finalized once teams form in Weeks 1–2 per the course schedule; the roles above follow the course's Option 2 team make-up (4 roles across 3 people, with Business Analyst and QA combined where the team is small).*

---

## 2. Product Overview

### 2.1 Core Features

| Feature | Module | Description |
|---|---|---|
| Photo + text report intake | Work-Order Platform | Mobile-responsive form for submitting a facilities issue with an image and description; no app install required |
| Automatic category & severity classification | Intelligence | Every incoming report is scored into a maintenance category and a severity tier without manual dispatcher review |
| Duplicate detection | Intelligence | New reports are compared against open work orders for the same location/category and flagged as a likely duplicate before a second ticket is created |
| Rules-based routing | Work-Order Platform | Classified reports are automatically assigned to the correct maintenance team based on category, severity, and building/location |
| Technician queue & status app | Work-Order Platform | Maintenance staff see an assigned queue, update ticket status, and close work orders from a lightweight interface |
| SLA clock & escalation | Work-Order Platform | Each ticket carries a time-to-acknowledge and time-to-resolve target by severity tier; a breach auto-escalates the ticket |
| Reporter status tracking | Work-Order Platform | The person who filed the report can check its status and see when it is resolved |
| SLA dashboard | Work-Order Platform | Facilities staff see open/overdue tickets, SLA compliance, and load by team in one view |
| Duplicate merge tooling | Intelligence + Work-Order Platform | Confirmed duplicates are merged into a single work order without losing either reporter's information |
| Accessibility-compliant intake | Work-Order Platform | The public-facing reporting form meets WCAG 2.1 AA so the system is usable by reporters with disabilities |

### 2.2 Technology Stack

| Layer | Choice | Rationale |
|---|---|---|
| Frontend | React (or equivalent SPA framework), responsive/mobile-first | One codebase for the student intake form, technician app, and staff dashboard |
| Backend API | Node.js/Express or Python/FastAPI | REST/JSON API shared by both team modules; language chosen by team skill inventory |
| Database | PostgreSQL | Relational integrity for the work-order state machine, routing rules, and SLA timers |
| Image storage | Object storage (e.g., S3-compatible bucket) | Photo attachments stored outside the relational DB, referenced by URL |
| Classification | Hosted vision/text model API (e.g., an image-classification and an NLP model), wrapped behind an internal service boundary | Keeps the Intelligence module swappable without changing the Work-Order Platform's contract |
| Authentication | Campus SSO (SAML/OAuth) or a stubbed equivalent for the class project | Reporters and technicians are always verified campus members — the reason no ledger is required |
| CI/CD | GitHub Actions | Matches course Module 7 (configuration management & CI/CD); CI green on every commit is a stated Sprint 2 gate |
| Hosting | Containerized deployment (Docker) to a cloud VM or PaaS | Simple, teachable deployment path suitable for a 12-week class project |

---

## 3. Market Analysis

### 3.1 Industry Overview

Campus facilities departments run on Computerized Maintenance Management Systems (CMMS) — a mature software category with commercial vendors such as TMA Systems, FAMIS, Incident IQ, and general-purpose tools like UpKeep and Maintainx used outside higher education. Universities are under sustained pressure to do more with flat or shrinking facilities budgets, while deferred-maintenance backlogs at U.S. institutions are well documented as a persistent, growing liability. Reducing the labor cost of triage (today performed manually by a dispatcher reading phone/email reports) and reducing duplicate work-order volume are both directly measurable cost savings a facilities department can act on.

### 3.2 Target Market & Competitive Analysis

| Competitor | Strength | Gap CampusFix addresses |
|---|---|---|
| TMA Systems / FAMIS | Established CMMS, asset management depth | Built for facilities staff, not students; intake is still largely manual, no automatic classification |
| Incident IQ | Strong in K-12, ticketing UX | Not purpose-built for campus-scale physical-plant reporting with photo-based triage |
| UpKeep / Maintainx | Modern mobile UX, general CMMS | Horizontal product not tuned to the campus-reporter workflow (any student, any building) |
| Status quo (phone/email/paper) | Zero switching cost, already in place everywhere | No automatic triage, no duplicate detection, no SLA visibility to the reporter |

CampusFix's differentiation is narrow and defensible for the target segment: it is purpose-built for the campus reporter-to-technician workflow, it removes the manual triage step with automatic classification, and it solves the duplicate-report problem that generic CMMS tools do not address directly. Because every reporter is already an authenticated member of the institution, CampusFix can offer a lower-friction self-service intake experience than a generic CMMS designed for facilities staff use only.

---

## 4. Marketing and Sales Strategy

### 4.1 Marketing Channels

- **Direct outreach to campus facilities/IT departments** — the buyer is the VP of Facilities or Director of Facilities Management, reached through higher-ed facilities associations (e.g., APPA) and higher-ed IT channels (e.g., EDUCAUSE).
- **Conference presence** at APPA and EDUCAUSE regional events, where facilities and campus-IT decision makers already gather.
- **Student government partnerships** — student-facing usability and a visibly faster response time is a strong pitch to Associated Students organizations, who can advocate internally for adoption.
- **Case studies and pilot data** — a single successful campus deployment with measurable duplicate-reduction and SLA-compliance numbers is the strongest marketing asset in this vertical.

### 4.2 Customer Acquisition

- **Single-building or single-college pilot**: offer a scoped, low-risk pilot (one building or one college within a university) to a facilities department, with a defined 90-day success metric (e.g., reduction in duplicate tickets, SLA compliance rate).
- **Free pilot tier**: no-cost pilot for the first campus building, converting to a paid subscription once the department sees the SLA dashboard in production.
- **Warm introduction through higher-ed networks**: facilities directors reference each other; a successful pilot at one CSU campus is a direct sales lead into the rest of the CSU system.

### 4.3 Growth Strategy & Monetization

- **Pricing model**: SaaS subscription priced per campus, tiered by building count and monthly ticket volume, billed annually to match university budget cycles.
- **Expansion path**: land with a single department pilot, expand campus-wide, then expand to additional properties within a university system (CSU/UC-wide agreements).
- **Adjacent markets**: after the core CMMS-triage product is proven on a campus, extend into K-12 districts and corporate/healthcare campuses with the same underlying routing-and-SLA engine.
- **Add-on modules** as future revenue lines: predictive maintenance (using historical ticket data to flag recurring problem assets), an asset-management module, and a facilities-analytics product built on the same ticket history the core platform already captures.

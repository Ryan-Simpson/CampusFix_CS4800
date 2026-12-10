# CampusFix final documentation (release 1.0.0)

The as-built documentation for CampusFix, the CS 4800 Fall 2026 final project (Option 03, Track A). Every document here matches the code at release 1.0.0. The diagrams are written in [Mermaid](https://mermaid.js.org/), so GitHub draws them right on the page. PDF copies with the diagrams drawn in are in [`pdf/`](pdf/).

These documents replace the planning-stage class assignments in [`../Deliverables/`](../Deliverables/), which describe features that were later cut. Where they disagree, these documents and the code are correct.

## Where to find each required item

| Required item | Owner | Where |
|---|---|---|
| **Project Charter** | PM | [01_Project_Charter.md](01_Project_Charter.md) |
| **Functional / Requirement Spec** | BA | [02_Requirements_Specification.md](02_Requirements_Specification.md) |
| · Use Cases | | [§5 Use cases](02_Requirements_Specification.md#5-use-cases): diagram, summary, 11 detailed descriptions |
| · Activity Diagrams | | [§6 Activity diagrams](02_Requirements_Specification.md#6-activity-diagrams): report lifecycle, automatic triage, sign-in, state diagram |
| · Domain Object Model | | [§7.1 Domain object model](02_Requirements_Specification.md#71-domain-object-model-conceptual) |
| · ER Diagram | | [§7.2 ER diagram](02_Requirements_Specification.md#72-er-diagram-physical-sqlite) |
| **Technical / Design Spec** | DEV | [03_Technical_Design_Specification.md](03_Technical_Design_Specification.md) |
| · Context (Deployment) Diagram | | [§2 Context and deployment diagrams](03_Technical_Design_Specification.md#2-context-and-deployment-diagrams) |
| · Architecture Layout | | [§3 Architecture layout](03_Technical_Design_Specification.md#3-architecture-layout) |
| · Component Diagram | | [§4 Component diagram](03_Technical_Design_Specification.md#4-component-diagram) |
| · Class Hierarchy & Relationship Diagrams | | [§5 Class hierarchy and relationship diagrams](03_Technical_Design_Specification.md#5-class-hierarchy-and-relationship-diagrams) |
| · Sequence Diagrams | | [§6 Sequence diagrams](03_Technical_Design_Specification.md#6-sequence-diagrams): 7 diagrams |
| **Test Case Spec** | QA | [04_Test_Case_Specification.md](04_Test_Case_Specification.md) |
| · Test Strategy / Approach | | [§1 Test strategy and approach](04_Test_Case_Specification.md#1-test-strategy-and-approach) |
| · Test Plan | | [§2 Test plan](04_Test_Case_Specification.md#2-test-plan) |
| · Traceability Matrix | | [§3 Traceability matrix](04_Test_Case_Specification.md#3-traceability-matrix) |
| · Test Cases | | [§4 Automated](04_Test_Case_Specification.md#4-test-cases-automated-unit-and-integration) and [§5 System and validation](04_Test_Case_Specification.md#5-test-cases-system-and-validation): TC-01 to TC-38 |
| · Test Results Summary | | [§7 Test results summary](04_Test_Case_Specification.md#7-test-results-summary) and [§8 Defect log](04_Test_Case_Specification.md#8-defect-log) |
| **Project Source Code** | DEV | [`../server/`](../server/) (back end), [`../app/`](../app/) (browser app), [`../server/test/`](../server/test/) (tests). Map: [Design Spec §12](03_Technical_Design_Specification.md#12-source-code-map) |
| **Project Build & Deployment Instructions** | DEV | [05_Build_and_Deployment.md](05_Build_and_Deployment.md) |
| **Project Release Notes** | PM | [06_Release_Notes.md](06_Release_Notes.md) |

## Other material

| | |
|---|---|
| [`screenshots/`](screenshots/) | The final app, captured during the system test run on 9 Dec 2026 (rules mode, AI not connected) |
| [`pdf/`](pdf/) | PDF copies of documents 01 to 06 |
| [`tools/`](tools/) | Scripts that rebuild the PDFs and rerun the browser system test |
| [`../server/demo/LIVE_DEMO.md`](../server/demo/LIVE_DEMO.md) | The stage demo script |
| [`../planning/CampusFix_Final_Scope_Plan.pdf`](../planning/CampusFix_Final_Scope_Plan.pdf) | The scope plan that decided what was built and what was cut |

## Screenshots

| | |
|---|---|
| ![Sign in](screenshots/01-sign-in.png) Sign in with a demo account | ![Fix First board](screenshots/05-fix-first-board.png) Fix First board (manager) |
| ![New report](screenshots/03-new-report.png) Reporter: new report | ![Report page for the reporter](screenshots/04-reporter-report.png) Reporter: report status and history |
| ![Staff report page](screenshots/06-staff-report-detail.png) Staff: triage panel and steps | ![Needs review](screenshots/08-needs-review.png) Dispatcher: Needs review |
| ![Technician queue](screenshots/07-technician-queue.png) Technician: team queue | ![Phone](screenshots/11-mobile-fix-first.png) Fix First on a phone |

## AI use disclosure

As the course policy asks: these documents and parts of the code were written with help from Claude (Anthropic) through Claude Code. The team is responsible for checking them against the running system, as the course policy requires. The system test results in the Test Case Specification come from scripts that were actually run on 9 December 2026; the AI accuracy figures come from the team's own runs on 29 November 2026.

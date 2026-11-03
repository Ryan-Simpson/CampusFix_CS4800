# Source Map: CampusFix Proof of Concept

This table links each major prototype choice to where it comes from in the project documents. Rows marked **ASSUMPTION** are reasonable choices that the source documents do not specify.

**Source abbreviations**

| Short name | Full file |
|---|---|
| BP | `Deliverables/01_Business_Plan.md` |
| REQ | `Deliverables/03_Requirements.md` |
| UML | `Deliverables/04_UML_Diagrams.md` |
| SP | `Deliverables/02_Task_List_Sprint_Plan.md` |
| ARCH | `Deliverables/05_Architecture_Specification.md` |
| OPT | `ClassResources/CS4800-02-Fall-2026-Course-Project-Options.pdf` |
| M5 | `ClassResources/CS4800-02-Fall-2026-Module-5-Design-Architecture.pdf` |

## Product and scenario

| Prototype choice | Basis in sources | Source |
|---|---|---|
| Product name "CampusFix", tagline around campus facilities triage | Title and §1.1 Business Concept | BP |
| Primary user is a student reporter; secondary views for technician and facilities manager | §1.1 "Students, faculty, and staff report…"; actors table (Reporter, Technician, Dispatcher, Facilities Manager) | BP, UML §1.1 |
| Scenario: ceiling leak reported by several people, detected as a duplicate and merged | §1.1 "frequently re-reported by multiple people"; Sprint 3 demo "one is a duplicate … detected, merged, and reflected on the SLA dashboard" | BP, SP §2 |
| Water near an outlet is scored *Urgent* | Severity tiers routine/urgent/emergency (FR-4); safety/hazard category | REQ FR-4, BP §1.3 |
| Persona "Jordan Reyes", campus "Westbrook State University", buildings, technician "Luis Ortega", manager "Dana Whitfield", dispatcher "K. Moreno" | **ASSUMPTION.** Fictional names, so no real people or institutions are portrayed. BP says the target campus is "sized similarly to Cal Poly Pomona" but names no pilot campus. | — |

## Screens and features

| Prototype choice | Basis in sources | Source |
|---|---|---|
| Simulated "Sign in with Campus SSO" dialog; no password field | "Campus SSO (SAML/OAuth) or a stubbed equivalent for the class project"; FR-2; B-4 authentication stub | BP §2.2, REQ FR-2, SP B-4 |
| Browser-based, mobile-responsive intake, no app install | "Mobile-responsive form … no app install required" | BP §2.1 |
| Photo + text description required; photo-and-description validation | FR-1 "at least one photo and a text description" | REQ FR-1 |
| 10 MB image limit and non-image error | B-15 "edge-case handling (large images…)" | SP B-15 (size **ASSUMPTION**) |
| Location step (building + room) before details | Routing by "building/location" (FR-7); duplicate match by "location" (FR-5) | REQ FR-5, FR-7 |
| Seven categories: Electrical, Plumbing, HVAC, Structural, Custodial, Safety/Hazard, Other | Exact list in §1.3 and FR-3 | BP §1.3, REQ FR-3 |
| Keyword/rule-based classifier with a confidence score | A-2/A-3 "stub/rule-based version"; A-7 "confidence score" | SP A-2, A-3, A-7 |
| Low-confidence ("Other") report goes to a dispatcher for manual assignment | FR-8; UML lifecycle step 5 "If routing confidence is low, the Dispatcher manually assigns" | REQ FR-8, UML §2 |
| Duplicate check on category + building + open time window, with "Why these match" list | FR-5 "matches … by category, location, and time window"; A-6 | REQ FR-5, SP A-6 |
| Reporter chooses "add to it" or "different issue"; **dispatcher confirms** the merge afterward; both reporters kept | FR-14 dispatcher confirms and merges "without discarding either reporter's identity"; UML §2 step 3 | REQ FR-14, UML §2 |
| Reporter-side "Is this the same problem?" prompt | **ASSUMPTION.** BP gives confirmation to the dispatcher. The prototype adds a reporter hint before that step to show duplicate detection from the primary user's point of view; the dispatcher confirmation is still shown. | — |
| Auto-routing to a team by category (Plumbing Shop, Electrical Shop, HVAC Shop, etc.) | FR-7; B-6 routing rules engine | REQ FR-7, SP B-6 |
| Team names | **ASSUMPTION.** Typical campus facilities shop names. | — |
| SLA targets: Emergency 15 min / 4 h, Urgent 1 h / 8 h, Routine 1 day / 5 days (acknowledge / resolve) | FR-11 requires per-tier targets but gives no values | REQ FR-11 (values **ASSUMPTION**) |
| Work-order states Submitted → Classified → Routed → Acknowledged → In progress → Resolved | B-1 state machine (open → assigned → in-progress → resolved → closed); FR-10 statuses | SP B-1, REQ FR-10 |
| Reporter status tracker with SLA countdown | FR-13; "Reporter status tracking" feature; B-13 | REQ FR-13, BP §2.1 |
| Activity / audit history on every work order | FR-16 "complete audit history" | REQ FR-16 |
| In-app notifications (bell) on status changes | UML §2 step 7 "notifies the reporter"; B-10 "in-app/email notification" | UML §2, SP B-10 |
| Technician queue sorted by severity, then age | FR-9 "sorted by severity and age" | REQ FR-9 |
| Acknowledge / Start work / Mark resolved with required resolution note | FR-10 "update … status … and add resolution notes" | REQ FR-10 |
| Reporter names hidden in the technician view | NFR-8 data privacy (FERPA) | REQ NFR-8 |
| SLA dashboard: open/overdue KPIs, SLA compliance, load by team, filters by team/severity/SLA status | FR-15; "SLA dashboard" feature; B-11 | REQ FR-15, BP §2.1, SP B-11 |
| Escalated ticket alert; supervisor notified; manager chooses reassign vs. keep crew with escalated target | FR-12; UML §3 SLA escalation flow steps 4–5; FR-8 reassign | REQ FR-12, FR-8, UML §3 |
| "Duplicates merged" KPI | BP §4.2 success metric "reduction in duplicate tickets" | BP §4.2 |
| Dashboard KPI values (42 open, 94.1% compliance, 22 min average acknowledge, etc.) | **ASSUMPTION.** Illustrative sample data. | — |
| Role switcher (Reporter / Technician / Manager) | FR-17 role-based access; each role sees a different interface. The switcher itself is a demo-only control. | REQ FR-17 |

## Design and UX

| Prototype choice | Basis in sources | Source |
|---|---|---|
| In-app screen-flow map (nodes = screens, arrows = links) | "Each use case is modelled as a navigation map or storyboard" | M5 (Content architecture & navigation) |
| Navigation stays in the same place on every screen; "where you are / next" guidance; back link on every screen; white space; resizable layout | UI design guidelines DO/DO NOT list | M5 (UI design guidelines) |
| Top bar shows which of the three Presentation Layer apps is active ("Reporter Portal" / "Technician App" / "Facilities Dashboard"), in the same top-left spot on every screen | §5.1 Presentation Layer — Client Applications names exactly these three components | ARCH §5.1 |
| CampusFix logo in the top bar is a real button that returns to the signed-in role's home screen | M5 DO NOT "Drop the link back to the main or home page" | M5 (UI design guidelines) |
| WCAG-minded build: labelled inputs, visible focus, keyboard dialogs, `aria-live` status, contrast-checked colors | NFR-9 (WCAG 2.1 AA, keyboard-only navigable); B-14 accessibility pass | REQ NFR-9, SP B-14 |
| Linear intake flow (Where → What → Review) | Linear content shape for a single sequential task | M5 |
| Visual identity: deep navy and safety orange, "work-order slip" card | **ASSUMPTION.** No branding is defined in the source documents; the colors suggest facilities and safety signage. | — |
| Single self-contained HTML file, no framework | BP names React for the real product; the POC uses vanilla HTML/CSS/JS so it opens offline with no build step, as the assignment requires | BP §2.2 (deliberate deviation for the POC) |

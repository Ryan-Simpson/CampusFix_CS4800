---
geometry: margin=1in
---

# Presentation Layer UI Specification — CampusFix
### Campus Facilities Triage System — Option 03, Track A
**CS 4800.02 · Software Engineering · Fall 2026**

Source documents: `04_UML_Diagrams.pdf` (Use Cases), `03_Requirements.pdf` (Functional & Non-Functional Requirements), `05_Architecture_Specification.pdf` (Presentation Layer component definitions, §5.1). Reference implementation: `submission/index.html`, a clickable, self-contained HTML/CSS/JS prototype of the Presentation Layer, built against an earlier draft of these same source documents and reviewed and corrected against the current ones as part of this deliverable (see Section 6).

---

## 1. Purpose and Scope

This document specifies the user interface for CampusFix's Presentation Layer — the three client applications named in `05_Architecture_Specification.pdf` §5.1 — and records how that interface satisfies the use cases, functional requirements, and the course's UI design guidelines (Module 5, "User Interface Design Guidelines"). It covers interface structure and behavior only; visual branding choices not specified by any source document (color palette, persona names, sample data) are prototype-level assumptions, documented in `submission/SOURCE_MAP.md`.

---

## 2. Presentation Layer Components

Per the Architecture Specification, the Presentation Layer is three client applications, each serving a distinct actor group and talking to the Application Layer only through its REST API (no client touches the database or the Intelligence Service directly):

| Component | Actor(s) | Primary Use Cases |
|---|---|---|
| **Reporter Portal** | Reporter | Submit Facilities Report, View Report Status |
| **Technician App** | Maintenance Technician | Manage Technician Queue, Update Work Order Status |
| **Facilities Dashboard** | Facilities Dispatcher, Facilities Manager | Review/Override Classification, Manually Assign Work Order, Confirm & Merge Duplicate, View SLA Dashboard, Search Historical Work Orders |

All three share one visual and interaction system (color tokens, typography, spacing, the top bar component) rather than being three unrelated designs — they are one product viewed through three role-scoped lenses, matching how a signed-in user's role determines which screens they can reach (FR-17).

---

## 3. Screen Inventory and Traceability

| # | Screen | Component | Actor | Traces to |
|---|---|---|---|---|
| 1 | Sign in | Reporter Portal | Reporter | FR-2 |
| 2 | Home | Reporter Portal | Reporter | FR-1, FR-13 |
| 3 | Report — location | Reporter Portal | Reporter | FR-1, FR-7 |
| 4 | Report — photo & details | Reporter Portal | Reporter | FR-1, NFR-9 |
| 5 | Report — review | Reporter Portal | Reporter | FR-1 |
| 6 | Triage & duplicate check | Reporter Portal | Reporter (viewing Intelligence Service output) | FR-3, FR-4, FR-5, FR-14 |
| 7 | Confirmation | Reporter Portal | Reporter | FR-7, FR-11, FR-14 |
| 8 | Status tracker | Reporter Portal | Reporter | FR-13, FR-11, FR-16 |
| 9 | Technician queue | Technician App | Maintenance Technician | FR-9, FR-10, NFR-8 |
| 10 | SLA dashboard | Facilities Dashboard | Facilities Manager, Facilities Dispatcher | FR-15, FR-12, FR-8, FR-14, FR-18 |
| 11 | Resolved | Reporter Portal | Reporter | FR-13, FR-16 |

Screen 6 (Triage & duplicate check) and the audit entries visible on Screens 8 and 10 are the Reporter Portal's and Facilities Dashboard's *view into* Intelligence Service and Work-Order Platform output (per the Architecture Specification, those are backend services, not client applications) — the UI never calls them directly; it reflects what the Application Layer returns.

---

## 4. Navigation and Information Architecture

Per Module 5's content-architecture shapes (linear, grid, hierarchical, network):

- **Report submission (Screens 3–5) is a linear flow** — a fixed three-step sequence (location → photo & details → review) with a visible stepper, matching a single sequential task with one way through.
- **The signed-in product overall is hierarchical/network** — each role has a home screen (Reporter: Home; Technician: Technician queue; Facilities: SLA dashboard) that fans out to detail screens (a specific work order, a specific queue item), and any screen can reach any other screen's starting point through the shared top bar, not just through a strict parent-child path.
- **The in-app Flow map is the navigation map** called for by Module 5 ("each use case is modelled as a navigation map or storyboard"): every screen is a node, every link is an edge, and selecting a node jumps straight there with its scenario data filled in.

The top bar is a single shared component rendered identically on every screen (not reimplemented per screen), containing, left to right: a **home link** (the CampusFix logo — see Section 6), the **primary navigation** for whichever role is signed in, and **global tools** (Flow map, Guide, Restart). This placement is fixed in the same position on every screen, satisfying Module 5's "keep those items in the same place on every page."

---

## 5. UI Design Guideline Compliance

The course's UI design guidelines (Module 5, "User Interface Design Guidelines") list six DO's and six DO NOT's. Every one is satisfied by a specific, checkable element of the implementation:

| # | Guideline | Evidence in `submission/index.html` |
|---|---|---|
| DO-1 | Put important, clickable items near the top | The single primary action for each screen (Report an issue / Submit report / Acknowledge–Start–Resolve / Review) sits in the first screenful, not below supporting content |
| DO-2 | Keep those items in the same place on every page | `renderTop()` renders one shared top-bar component for every screen; it is not redrawn or repositioned per screen |
| DO-3 | Align elements vertically or horizontally | CSS Grid/Flexbox classes (`.kv`, `.result-grid`, `.track`, `.queue-grid`, the work-order table) give every repeated element the same column grid and baseline |
| DO-4 | Use resizable layouts that adapt to the screen | Breakpoints at 1100px, 900px, and 640px reflow the two-column layout to one column and collapse the side guide panel into a bottom sheet; the layout holds down to phone width (~360px) |
| DO-5 | Say where the user is, has been, and can go next | A persistent step indicator ("Story step *n* of 11 · *screen name*"), a per-screen stepper on the report flow, `aria-current="step"` on the active item, and an explicit "what to click next" field |
| DO-6 | Do not crowd the user interface (white space) | Card-based sections with consistent padding; no screen exceeds roughly one to two scrolls on desktop |
| DN-1 | Do not crowd the display until the target is hard to find | One visually distinct primary action per screen; secondary actions are visually subordinate |
| DN-2 | Do not move the navigation between pages | Same shared top-bar component on every screen (DO-2 applies identically) |
| DN-3 | Do not let a page run longer than its content needs | Report intake is split into three short steps instead of one long form |
| DN-4 | Do not pin panels in place unless an area must stay visible | Only the top bar is pinned (`position:sticky`); the technician detail panel is sticky only within its own scroll region |
| DN-5 | Do not drop the link back to the main or home page | The CampusFix logo is a real, keyboard-reachable button on every screen, returning to the signed-in role's home screen |
| DN-6 | Do not leave elements a few pixels out of alignment | Shared component classes (`.ticket-row`, `.qitem`, `.kv`, `.track`) give every repeated element identical edges and padding |

---

## 6. Corrections Made for This Deliverable

The reference prototype was built against an earlier draft of the project's source documents, before `05_Architecture_Specification.pdf` existed. Reviewing it against the current Architecture Specification for this deliverable surfaced two gaps, both fixed directly in `submission/index.html`:

1. **The CampusFix logo was not a link.** The top bar had a "Back to home" button on only one screen (the confirmation screen) and a "My reports" back link on only one other; there was no single, always-present way back to the current role's home screen from *every* screen, which Module 5's DO NOT list calls out directly ("Drop the link back to the main or home page"). The logo is now a real button (`data-action="homeRole"`) that returns to the signed-in role's home screen — Home for the Reporter Portal, the queue for the Technician App, the dashboard for the Facilities Dashboard — from anywhere in the product.
2. **The three Presentation Layer components were not named consistently.** The Technician App and Facilities Dashboard screens had different, inconsistent labels ("Technician app" / "Facilities management"), and the Reporter Portal had none at all. The top bar's subtitle now shows the active component's name — exactly as named in `05_Architecture_Specification.pdf` §5.1 — in the same position on every screen once signed in, and both page-header labels were corrected to match.

---

## 7. Accessibility (NFR-9)

Every interactive control is keyboard-reachable (Tab order, Enter to activate), focus is trapped inside open dialogs and returned to the triggering control on close, status changes are announced through `aria-live` regions, the active step/item in any list uses `aria-current`, and color is never the only signal of state (severity, status, and SLA condition are each also shown as text). Motion respects `prefers-reduced-motion`. This satisfies NFR-9's WCAG 2.1 AA / keyboard-navigable acceptance criterion at the prototype level; a production build would still need an automated WCAG scan (per NFR-9's verification criterion) before release.

---

## 8. How to Review

Open `submission/index.html` directly in a browser — no build step, server, or network connection is required (see `submission/README.md`). `submission/SOURCE_MAP.md` gives the item-by-item traceability of every design choice, including labelled assumptions, and `submission/screenshots/` has representative desktop and mobile captures of all eleven screens.

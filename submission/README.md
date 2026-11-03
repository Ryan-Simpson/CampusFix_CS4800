# CampusFix — Clickable Proof of Concept

**CS 4800.02 · Software Engineering · Fall 2026 · Individual Proof of Concept storyboard**
Course Project Option 03 · Track A: Campus Facilities Triage System

## Concept

CampusFix is a web-based facilities-maintenance triage platform for university campuses. Students, faculty and staff report a physical-plant problem with a **photo and a short description**. The system then:

1. classifies the problem by **category** and **severity** (Intelligence module)
2. checks it against open work orders to **catch duplicates** (Intelligence module)
3. **routes** it to the right maintenance team with an **SLA clock** attached (Work-Order Platform)
4. lets the **reporter track it** until it is closed

The prototype shows that full journey screen by screen, from the reporter, technician and facilities-manager views.

## Primary user and use case

**Primary user:** Jordan Reyes, a 3rd-year Civil Engineering student (a fictional persona).

**Scenario ("a day in the life"):**

1. **Problem.** At 8:41 AM on a Monday, Jordan walks into Science Hall room 214 for a 9:00 class. Water is dripping from a stained ceiling tile, and a puddle is creeping toward a wall outlet.
2. **Opens the product.** Jordan signs in with campus SSO. There is no new account and no app to install.
3. **Main workflow.** Jordan picks the location, adds a photo and a sentence, and submits the report.
4. **Feedback.** CampusFix classifies the report as *Plumbing · Urgent* and finds that two other people already reported the same leak (WO-24817). Jordan adds the report to that work order instead of creating a duplicate, and a dispatcher confirms the merge.
5. **Outcome.** Jordan follows the SLA clock on the status page. The plumbing technician acknowledges, starts and resolves the ticket. Jordan is notified with the resolution note, and the leak is fixed within SLA without a single phone call.

## Screens

| # | Screen | Role | What it shows |
|---|---|---|---|
| 01 | Sign in | Reporter | Simulated campus SSO (no credentials collected) and the product's value proposition |
| 02 | Reporter home | Reporter | "Report an issue" call to action, *My reports* list with an empty state, and a past resolved report |
| 03 | Report: location | Reporter | Building/room form, a simulated "Nearby" location shortcut, and validation errors |
| 04 | Report: photo & details | Reporter | Photo upload (real local file preview) or a scenario photo, description with a character counter, and an emergency notice |
| 05 | Review | Reporter | Summary with one-click *Edit* links, and a privacy note |
| 06 | Triage & duplicate check | Intelligence | Animated pipeline (upload → classify → severity → duplicate check), category/severity result with confidence and matched keywords, and the **duplicate-match modal** |
| 07 | Confirmation | Platform | Work-order "slip" with team, SLA targets and reporters, plus a live "awaiting → confirmed by dispatcher" merge status |
| 08 | Status tracker | Reporter | 6-step progress tracker, SLA countdown ring, activity (audit) history, merged photos, and in-app notifications |
| 09 | Technician queue | Technician | Queue sorted by severity then age, detail panel with hidden reporter identities, Acknowledge → Start work → Mark resolved (resolution form with validation) |
| 10 | SLA dashboard | Manager | KPIs, escalation alert, load by team, filterable work-order table, work-order history modal, and an escalation decision modal |
| 11 | Resolved | Reporter | Resolution banner, completed tracker, "Resolved within SLA", and a restart option |

**Alternate paths included:**
- On the duplicate modal, choosing **"No, this is a different issue"** creates a new work order (WO-24833) routed by the rules engine.
- A description the classifier can't place (for example, "the vending machine keeps eating my coins") returns *Other* with low confidence and is **sent to a dispatcher** for manual assignment.

## How to open

1. Open `submission/index.html` in any modern browser (Chrome, Edge, Firefox or Safari). Double-clicking the file is enough.
2. No install, build step, server or internet connection is needed. Everything (HTML, CSS, JavaScript, icons and illustrations) is in that one file.

## How to use it

- **Prototype Guide** (right-hand panel on desktop, bottom sheet on mobile). It explains who the user is, why the current screen exists, which requirements it covers (FR/NFR tags), and **what to click next**. The next control also pulses; turn this off with "Highlight the next click".
- **Demo view switcher** (top bar). Switch between *Reporter*, *Technician* and *Manager* to see the same work order from each role.
- **Flow** (top bar). Opens the screen-flow map. Select any node to jump straight to that screen; scenario data is filled in automatically.
- **Restart** (top bar). Resets the demonstration to the sign-in screen.
- **Deep links.** `index.html#step=1` … `#step=11` open a specific storyboard step.
- **Keyboard.** Every control can be reached with Tab. Esc closes dialogs, focus stays inside open dialogs, and table rows open with Enter.

## Suggested click-through demo (about 3 minutes)

1. **Sign in with Campus SSO** → **Continue as Jordan**
2. **Report an issue**
3. Tap **Nearby: Science Hall (Bldg 8)** → **Next**
4. **Use scenario photo**, then either type a description or click **Fill in scenario data** in the guide → **Next**
5. **Submit report**, then watch the triage pipeline
6. In the duplicate modal: **Yes, add my report to it**. Watch the merge change to "Confirmed by dispatcher".
7. **Track status**. Point out the SLA countdown and the audit history.
8. **Continue as Technician** (or the *Technician* tab) → select **WO-24817** → **Acknowledge** → **Start work** → **Mark resolved** → **Insert scenario note** → **Confirm resolved**
9. **Continue as Manager** → **Review** the escalated WO-24702 → choose an option → **Apply decision**. Optionally try the filters or click a table row to see its history.
10. **Back to Jordan's view**. The report shows **Fixed**, and the bell has the notifications.
11. **Restart demo**. Optionally replay with **"No, this is a different issue"** at step 6.

The screen-flow map is also available in the prototype under **Flow**:

```
01 Sign in → 02 Home → 03 Where → 04 Photo & details → 05 Review → 06 Triage & duplicate check
      ├─ duplicate found → "Add my report" → dispatcher confirms merge ─┐
      └─ no duplicate / "different issue" → new work order routed ───────┤
                                                                         ▼
           07 Confirmation → 08 Status tracker → 09 Technician queue → 10 SLA dashboard → 11 Resolved
```

## How the prototype reflects the Business Plan

- **Core value proposition (Business Plan §1.1).** Speed and accuracy at intake, plus removing duplicate reports. Duplicate detection is the centerpiece of the scenario, and the triage screen shows that no dispatcher had to read the report first.
- **Two modules (§1.3).** The triage pipeline labels each step *Intelligence* or *Platform*. Category, severity, confidence and duplicate matching come from the Intelligence module. Routing, the SLA clock, technician status and escalation come from the Work-Order Platform.
- **Core features table (§2.1).** Photo + text intake, automatic classification, duplicate detection, rules-based routing, technician queue, SLA clock and escalation, reporter status tracking, SLA dashboard and duplicate merging are each a visible, working interaction. Accessibility (WCAG 2.1 AA) is covered by labelled inputs, focus states, keyboard support, `aria-live` updates and color-contrast-checked tokens.
- **Authentication (§2.2).** "Campus SSO … or a stubbed equivalent for the class project" becomes a simulated SSO dialog.
- **Classification (Sprint Plan A-2/A-3).** The prototype's classifier is a keyword/rule-based stub, which is exactly the Sprint 1 walking-skeleton approach.
- **Demo criteria (Sprint Plan §2, Project Options).** The final demo target, "one is a duplicate of an already-open ticket and is correctly detected, merged, and reflected on the SLA dashboard", is the primary path. The escalation criterion ("one escalates correctly") appears as WO-24702 on the dashboard.
- **Privacy (NFR-8).** Technicians see "3 reporters · names and contact details hidden". The reporter sees that other reporters' identities are private.
- **Storyboard / navigation map (Module 5).** The in-app **Flow** map is the navigation map, and the UI follows Module 5's UI guidelines: navigation stays in the same place on every page, the user always knows where they are and what comes next, and there is always a link back.

## Source documents used

| File | Used for |
|---|---|
| `Deliverables/01_Business_Plan.md` (+ `.pdf`) | **Primary source.** Concept, users, features, modules, SSO stub, value proposition |
| `Deliverables/03_Requirements.md` | FR-1…FR-18 and NFR-8/NFR-9, shown as requirement tags in the guide |
| `Deliverables/04_UML_Diagrams.md` | Actors, report lifecycle, SLA escalation activity flows |
| `Deliverables/05_Architecture_Specification.md` | Presentation Layer component names (Reporter Portal, Technician App, Facilities Dashboard) and their scope, shown in the top bar and page headers of every screen |
| `Deliverables/02_Task_List_Sprint_Plan.md` | Work-order state machine, stub classifier, demo criteria |
| `ClassResources/CS4800-02-Fall-2026-Course-Project-Options.pdf` | Option 03 Track A definition and demo target |
| `ClassResources/CS4800-02-Fall-2026-Module-5-Design-Architecture.pdf` | Storyboard / navigation map and UI design guidelines (full DO / DO NOT list below) |
| `ClassResources/CS4800-02-Fall-2026-Module-1-Foundations.pdf` | Course deliverable sequence (prototype milestones) |

See `SOURCE_MAP.md` for the item-by-item traceability of design choices, including labelled assumptions. See `Deliverables/06_Presentation_Layer_UI_Specification.pdf` for the formal write-up: the Presentation Layer component mapping, full requirement traceability, and the UI guideline compliance checklist.

## Presentation Layer component mapping

The Architecture Specification (`05_Architecture_Specification.md`, §5.1) names three client applications in the Presentation Layer. Each is a real, distinct interface in this prototype, labelled consistently in the top bar (click the CampusFix logo to return to that app's home screen) and in the page header:

| Architecture component | Prototype screens | Role |
|---|---|---|
| **Reporter Portal** | Sign in, Home, Report (location / photo & details / review), Triage & duplicate check, Confirmation, Status tracker, Resolved | Reporter |
| **Technician App** | Technician queue | Maintenance Technician |
| **Facilities Dashboard** | SLA dashboard | Facilities Dispatcher, Facilities Manager |

## UI design guideline compliance (Module 5, "User Interface Design Guidelines")

| Guideline | How the prototype satisfies it |
|---|---|
| **DO** Put important, clickable items near the top | The primary action on every screen sits in the first screenful: "Report an issue" on Home, "Submit report" on Review, "Acknowledge / Start work / Mark resolved" on the Technician App, "Review" on an escalated ticket on the Facilities Dashboard |
| **DO** Keep those items in the same place on every page | The top bar (logo/home, demo role switcher, Flow, Guide, Restart, notifications) is one shared component (`renderTop()`) rendered identically on every screen, not redrawn per screen |
| **DO** Align elements vertically or horizontally | CSS Grid/Flexbox throughout: KPI tiles, the work-order table, the queue cards, and the status tracker all share one column/baseline grid per component |
| **DO** Use resizable layouts that adapt to the screen | Responsive breakpoints at 1100px, 900px, and 640px reflow the two-column layout to one column, collapse the role switcher, and turn the side guide panel into a bottom sheet; verified down to ~360px |
| **DO** Say where the user is, has been, and can go next | A step indicator ("Story step 10 of 11 · SLA dashboard"), a per-screen stepper on the report flow, `aria-current="step"` on the active flow/queue item, and the guide panel's "What to click next" field |
| **DO** Use white space — an uncrowded page reads faster | Card-based sections with consistent padding; no screen exceeds what fits in roughly one to two scrolls on desktop |
| **DO NOT** Crowd the display until the target is hard to find | Each screen has one primary call to action, visually distinct (filled accent button) from secondary actions |
| **DO NOT** Move the navigation between pages | Same shared top-bar component on every screen (see above) |
| **DO NOT** Let a page run longer than its content needs | Report intake is split into three short steps (location / photo & details / review) instead of one long form |
| **DO NOT** Pin panels in place unless an area must stay visible | Only the top bar is pinned (`position:sticky`); the technician detail panel is sticky only within its own scroll region, not the whole page |
| **DO NOT** Drop the link back to the main or home page | The CampusFix logo in the top bar is a real, keyboard-reachable button on every screen that returns to the signed-in role's home screen (Home / Technician queue / SLA dashboard) |
| **DO NOT** Leave elements a few pixels out of alignment | Shared component classes (`.ticket-row`, `.qitem`, `.kv`, `.track`) give every repeated element the same edges, padding, and baseline |

## Technical notes

- **No backend, database, real authentication or external APIs.** All state is in front-end JavaScript memory. The prototype makes **no network requests**: no CDNs, web fonts or analytics. Uploaded photos are read locally with `FileReader` and never leave the browser.
- All names, buildings, work orders and metrics are **fictional sample data**. "Westbrook State University" is a made-up campus.
- Responsive from about 360px (phone) to wide desktop, and honors `prefers-reduced-motion`.

## Files

```
submission/
├── index.html        ← the clickable prototype (self-contained)
├── README.md         ← this file
├── SOURCE_MAP.md     ← design choice → source document traceability
└── screenshots/      ← representative screens (desktop 1440px + mobile 390px)
```

# Functional / Requirements Specification: CampusFix

CS 4800.02 Software Engineering, Fall 2026 · Course Project Option 03, Track A
Owner: Business / Systems Analyst · Version 1.0 (as built, release 1.0.0) · 9 December 2026

This document describes what CampusFix **actually does** at release 1.0.0. It replaces the Sprint 1 requirements in `Deliverables/03_Requirements.md`. The original requirement IDs (FR-1 to FR-18) are kept so earlier class work still traces, and every requirement has a status. Requirements added during the build start at FR-19.

**Contents**

1. [Purpose and scope](#1-purpose-and-scope)
2. [Actors](#2-actors)
3. [Functional requirements](#3-functional-requirements)
4. [Non-functional requirements](#4-non-functional-requirements)
5. [Use cases](#5-use-cases)
6. [Activity diagrams](#6-activity-diagrams)
7. [Domain object model and ER diagram](#7-domain-object-model-and-er-diagram)
8. [Business rules and data dictionary](#8-business-rules-and-data-dictionary)

---

## 1. Purpose and scope

CampusFix is a web application for reporting and handling campus maintenance problems at Cal Poly Pomona. A reporter sends a photo and a short description. A local AI model (Gemma 3 12B through Ollama) reads the text and the photo, decides the category and severity, and routes the report to a maintenance team. Staff work from a live **Fix First** board that ranks open reports by urgency, and the reporter can follow the report until it is resolved.

The system boundary is one Node.js server (API, database and web pages) plus one AI server that the team runs itself. Campus single sign-on, email, SLA timers and duplicate merging are outside the boundary (see the [charter](01_Project_Charter.md#out-of-scope-cut-from-the-original-plan)).

## 2. Actors

| Actor | Type | Description | Demo accounts |
|---|---|---|---|
| Reporter | Primary, human | Student, faculty or staff member who reports a problem | `alex` (student), `jordan` (faculty) |
| Technician | Primary, human | Member of one maintenance team; works that team's queue | `sam` (Plumbing), `eli` (Electrical), `casey` (HVAC), `taylor` (Building & Grounds), `jamie` (Custodial), `quinn` (Safety) |
| Dispatcher | Primary, human | Facilities staff who reviews unclear reports and corrects triage | `dana` |
| Facilities manager | Primary, human | Oversees all work; everything a dispatcher can do, plus the AI on/off switch | `morgan` |
| Triage AI | Secondary, system | Ollama server running `gemma3:12b`; classifies reports and writes the board briefing | none |
| Operator | Secondary, human | Team member who installs, starts and resets the system (not a role inside the app) | none |

Technician, dispatcher and manager are together called **staff**.

## 3. Functional requirements

Status key: **Done** = implemented and tested. **Partial** = implemented in a reduced form (the note says how). **Cut** = removed from scope in the final scope plan.

### 3.1 Original requirements (Sprint 1 IDs)

| ID | Requirement (as built) | Actor | Status | Notes |
|---|---|---|---|---|
| FR-1 | A reporter shall submit a problem with a building (from a list of 133 campus locations), a room or landmark, a description (10 to 500 characters) and exactly one photo. | Reporter | Done | The browser shrinks the photo to 800 px and re-encodes it as JPEG. The server accepts only a JPEG of about 1.5 MB or less. |
| FR-2 | A user shall sign in before using the system. Sign-in needs a username, a password and the account's 9-digit Bronco ID. | All | Partial | Demo accounts with fake IDs (all start `000000`) stand in for campus SSO. |
| FR-3 | The system shall classify every report into a category: electrical, plumbing, HVAC, structural, custodial, safety or other. | Triage AI | Done | AI reads text and photo; keyword rules are the fallback. |
| FR-4 | The system shall give every report a severity: routine, urgent or emergency. | Triage AI | Done | Also an urgency score from 0 to 100 for ranking. |
| FR-5 | The system shall flag likely duplicate reports. | Triage AI | Cut | Future work. Demo data contains a near-duplicate pair. |
| FR-6 | A dispatcher or manager shall be able to change a report's category and severity. | Dispatcher, Manager | Done | A reason is required and kept in the history. |
| FR-7 | The system shall route a classified report to the team for its category automatically. | System | Done | Routing is by category only (building-based rules cut). "Other" has no team and goes to review. |
| FR-8 | A dispatcher or manager shall be able to assign or reassign a report's team. | Dispatcher, Manager | Done | Same form and rules as FR-6. |
| FR-9 | A technician shall see a queue of their own team's reports, most severe first, then oldest first. | Technician | Done | Tabs: Open, Resolved, All. |
| FR-10 | Staff shall update a report's status (Submitted, Acknowledged, In progress, Resolved) and add notes. | Staff | Done | Resolving needs a note. Saving the same status needs a note. |
| FR-11 | Each report shall have SLA time targets by severity. | System | Cut | Replaced by waiting-time points on the Fix First board (FR-20). |
| FR-12 | Reports that breach their SLA shall escalate automatically. | System | Cut | Escalation instead happens at triage time: unclear reports go to a person (FR-22). |
| FR-13 | A reporter shall see the current status and history of their own reports at any time. | Reporter | Done | Reporters see which team has the report, not the AI's reasoning. |
| FR-14 | A dispatcher shall confirm and merge duplicates. | Dispatcher | Cut | Depends on FR-5. |
| FR-15 | Staff shall have a dashboard of all open work. | Manager, Dispatcher | Partial | Fix First board (ranked) and the maintenance queue, filterable by team and by Open / Needs review / Resolved / All. No category, severity or SLA filters. |
| FR-16 | The system shall keep a complete, append-only history of every status change, triage decision and override. | System | Done | Each entry records who (a person, "Keyword rules" or "Triage AI") and when. |
| FR-17 | The server shall restrict each function to the roles allowed to use it. | System | Done | See the role matrix in [section 8.3](#83-role-permissions). |
| FR-18 | Staff shall be able to look at closed reports. | Staff | Partial | Resolved tab, filterable by team. No search by date or category. |

### 3.2 Requirements added during the build

| ID | Requirement | Actor | Status |
|---|---|---|---|
| FR-19 | Certain words shall always make a report an Emergency, whatever the AI says (gas, smoke, fire, sparks, carbon monoxide, flooding, sewage, exposed or live wires, burning, shock, injury, bleeding, collapse, or water near anything electrical). This **severity floor** is enforced in code after classification. | System | Done |
| FR-20 | Staff shall see a **Fix First** board of open reports ranked by priority score = AI urgency × 0.85 + up to 15 points for waiting time (1.5 per hour). An Emergency never counts below urgency 75, an Urgent never below 40. The board shall explain the ranking. | Staff | Done |
| FR-21 | Open pages shall update by themselves within seconds when a report arrives, is triaged or changes, without the update message carrying any report data. | System | Done |
| FR-22 | A report shall go to the dispatcher's **Needs review** tab, with no team, when the AI's confidence is below 80%, the category is "other", or the keyword rules find a tie. | System | Done |
| FR-23 | When the AI is not set up, switched off, unreachable, slower than the time limit (20 s by default), or gives an unusable answer twice, the keyword rules shall triage the report, and the report shall say why. | System | Done |
| FR-24 | Staff shall see, for each report, what the AI decided and why, what the keyword rules said, the steps it took with timings, what it saw in the photo, and its raw answer. | Staff | Done |
| FR-25 | Dispatchers and managers shall see a two-sentence AI **briefing** on what to handle first, rewritten shortly after the ranking changes. Without the AI, a plain summary is shown and labelled as such. | Dispatcher, Manager | Done |
| FR-26 | A facilities manager shall switch the AI off and on without restarting the server. The choice is saved. Staff see the AI state in the header. | Manager | Done |
| FR-27 | A reporter's unfinished report form shall be kept as a draft in the browser and restored when they return. | Reporter | Done |

## 4. Non-functional requirements

The Sprint 1 targets (200 concurrent users, 99% uptime, 85% accuracy on 100 reports, 70% coverage gate) assumed a production deployment that was cut. These are the targets the release was actually built and checked against.

| ID | Quality | Requirement | Verification | Result |
|---|---|---|---|---|
| NFR-1 | Performance | Submitting a report shall return at once; triage runs in the background. A warm AI triage shall take a few seconds. | Timing printed by `npm run demo-reset` | About 2 s per report with `gemma3:12b` warm. The first load (~46 s) is done at server start. |
| NFR-2 | AI accuracy | The AI shall be more accurate than the keyword rules on the team's labelled demo set. | `npm run demo-reset` (TC-30) | Severity 84% vs 52%. Both right 72% vs 40%. |
| NFR-3 | Safety | No report containing a hazard term shall end up below Emergency. | Unit and API tests (TC-12, TC-13, TC-19) | Pass |
| NFR-4 | Resilience | The system shall keep triaging when the AI fails, and shall finish triage of reports left half-done by a restart. | Tests TC-17, TC-18, TC-20 | Pass |
| NFR-5 | Security | Passwords stored as salted scrypt hashes; session tokens stored only as SHA-256 hashes, in HttpOnly SameSite cookies; every restricted API call checks the role on the server; wrong username, password or ID give the same message in about the same time; other people's reports answer 404. | Tests TC-02 to TC-06, TC-09, TC-21 | Pass |
| NFR-6 | Privacy | The reporter's name is never sent to the AI. The AI runs on team hardware reachable only over NetBird. Staff see "Reporter" in histories, not the name. Live-update messages carry no report data. | Tests TC-19, TC-23, TC-26; host setup script | Pass |
| NFR-7 | Prompt-injection resistance | Text typed by reporters shall be treated as data. It cannot close the `<report>` block or lower a severity below the floor. | Test TC-19 | Pass |
| NFR-8 | Accessibility | WCAG 2.1 AA colour contrast; keyboard use; skip link; screen-reader announcements for messages; reduced motion respected; usable on a phone. | axe-core scan and manual checks (TC-35, TC-36) | See [test results](04_Test_Case_Specification.md#7-test-results-summary) |
| NFR-9 | Maintainability | Validation rules shared by browser and server in one file; numbered schema migrations; automated tests run on every push. | 75 automated tests; GitHub Actions CI | Pass |
| NFR-10 | Portability and cost | One npm dependency (Express); runs on Windows, macOS and Linux with Node 22.13+; the AI address is one setting (`OLLAMA_URL`); no paid service. | Clean-install test (TC-37) | Pass |

## 5. Use cases

### 5.1 Use case diagram

```mermaid
flowchart LR
    R["🧑‍🎓 Reporter"]
    T["🔧 Technician"]
    D["🗂️ Dispatcher"]
    M["👔 Facilities manager"]
    AI["🤖 Triage AI<br/>(Ollama, gemma3:12b)"]

    subgraph CF["CampusFix"]
        direction TB
        UC1(["UC-1 Sign in / sign out"])
        UC2(["UC-2 Submit a report"])
        UC3(["UC-3 Track my reports"])
        UC4(["UC-4 Triage a report automatically"])
        UC5(["UC-5 Work the team queue"])
        UC6(["UC-6 Update report status"])
        UC7(["UC-7 View the Fix First board"])
        UC8(["UC-8 Inspect the AI's decision"])
        UC9(["UC-9 Review and override triage"])
        UC10(["UC-10 Read the AI briefing"])
        UC11(["UC-11 Switch the AI on or off"])
    end

    R --- UC1
    R --- UC2
    R --- UC3
    T --- UC1
    T --- UC5
    T --- UC6
    T --- UC7
    T --- UC8
    D --- UC1
    D --- UC5
    D --- UC6
    D --- UC7
    D --- UC8
    D --- UC9
    D --- UC10
    M --- UC1
    M --- UC7
    M --- UC9
    M --- UC10
    M --- UC11
    UC2 -. "«include»" .-> UC4
    UC4 --- AI
    UC10 --- AI
    UC9 -. "«extend»" .-> UC8
```

*A facilities manager can also do everything a dispatcher can (UC-5, UC-6, UC-8). Those lines are left off to keep the diagram readable.*

### 5.2 Use case summary

| ID | Use case | Primary actor | Requirements |
|---|---|---|---|
| UC-1 | Sign in / sign out | All | FR-2, FR-17 |
| UC-2 | Submit a report | Reporter | FR-1, FR-27 |
| UC-3 | Track my reports | Reporter | FR-13, FR-16 |
| UC-4 | Triage a report automatically | Triage AI (system) | FR-3, FR-4, FR-7, FR-19, FR-22, FR-23 |
| UC-5 | Work the team queue | Technician, Dispatcher | FR-9, FR-15, FR-18 |
| UC-6 | Update report status | Staff | FR-10, FR-16 |
| UC-7 | View the Fix First board | Staff | FR-15, FR-20, FR-21 |
| UC-8 | Inspect the AI's decision | Staff | FR-24 |
| UC-9 | Review and override triage | Dispatcher, Manager | FR-6, FR-8, FR-16, FR-22 |
| UC-10 | Read the AI briefing | Dispatcher, Manager | FR-25 |
| UC-11 | Switch the AI on or off | Manager | FR-26, FR-23 |

### 5.3 Use case descriptions

#### UC-1 Sign in / sign out

| | |
|---|---|
| **Actor** | Any user |
| **Precondition** | The user has a demo account. |
| **Main flow** | 1. User opens CampusFix. 2. System shows the sign-in page with the demo accounts. 3. User enters username, password and Bronco ID, or clicks a demo account (which fills all three in and signs in). 4. System checks all three and starts a session (7-day cookie). 5. System opens the user's home: **My reports** for reporters, **Fix First** for staff. |
| **Alternate flows** | 4a. Any of the three is wrong: system shows "Wrong username, password or Bronco ID." and does not say which. 6. User clicks **Sign out**: the session is deleted on the server. |
| **Postcondition** | The user is signed in with their role's permissions. |

#### UC-2 Submit a report

| | |
|---|---|
| **Actor** | Reporter |
| **Precondition** | Signed in as a reporter. |
| **Main flow** | 1. Reporter opens **Report an issue**. 2. Reporter searches for and picks a building, enters a room or landmark, describes the problem and adds a photo. 3. Browser shrinks the photo and checks every field. 4. Reporter submits. 5. Server checks every field again, saves the report as **Submitted** with ID `CF-####`, and records the first history entry. 6. Reporter is taken to the report page; system triages the report in the background (includes UC-4). |
| **Alternate flows** | 3a/5a. A field is missing or invalid: the form shows a message next to each field and keeps the input. 2a. Reporter leaves the page: the form is kept as a draft and restored next time. 5b. Server unreachable: the form shows a connection message and nothing is lost. |
| **Postcondition** | Report saved; staff boards update live. |

#### UC-3 Track my reports

| | |
|---|---|
| **Actor** | Reporter |
| **Main flow** | 1. Reporter opens **My reports**. 2. System lists only their reports, newest first, with status and which team has each one. 3. Reporter opens a report and sees the status steps, the photo and the history (status changes, notes and team changes). |
| **Alternate flow** | 2a. Reporter asks for someone else's report by ID: system answers "Report not found" (404). |
| **Business rule** | Reporters never see category, severity, confidence or AI reasoning (BR-7). |

#### UC-4 Triage a report automatically

| | |
|---|---|
| **Actor** | System, with the Triage AI |
| **Trigger** | A report is saved (or found unfinished when the server starts). |
| **Main flow** | 1. The triage queue takes the next report (one at a time). 2. The keyword rules classify it, for comparison. 3. System sends the building, room, description and photo (no reporter name) to the AI in one request and asks for JSON matching a fixed schema. 4. AI answers with category, severity, urgency, confidence, reason, a line for the board and a photo note. 5. System checks the answer against the schema. 6. Safety floor: if hazard words appear and the severity is lower than Emergency, it is raised, and the reason says so. 7. Confidence is 80% or higher and the category has a team, so the report is routed to that team. 8. System saves the decision, the rules' answer, the steps with timings and the raw AI answer, adds a history entry ("Sent to the Plumbing team."), and tells open pages to refresh. |
| **Alternate flows** | 3a. AI not set up, switched off or unreachable: the rules' answer is used and the reason is saved. 4a. Answer is not valid JSON or breaks the schema: ask once more; if it fails again, use the rules. 4b. No answer within 20 s: use the rules (no retry). 7a. Confidence below 80%, category "other", or a rules tie: the report goes to **Needs review** with no team (this is the "one escalates" case in the instructor's demo). 7b. A dispatcher changed the triage while the AI was working: the dispatcher's change is kept. |
| **Postcondition** | The report has a category, a severity and either a team or the Needs review state. |

#### UC-5 Work the team queue

| | |
|---|---|
| **Actor** | Technician (dispatchers and managers too) |
| **Main flow** | 1. Staff member opens **Queue**. 2. A technician sees only their team's reports. A dispatcher or manager sees every team, with a team filter and a **Needs review** tab showing a count. 3. Reports are sorted most severe first, then oldest first; reports still being triaged are shown on top. 4. Staff member switches between Open, Needs review, Resolved and All, and opens a report (UC-6). |

#### UC-6 Update report status

| | |
|---|---|
| **Actor** | Staff |
| **Main flow** | 1. Staff member opens a report. 2. Chooses a new status (Acknowledged, In progress, Resolved) and optionally types a note. 3. System saves the status and a history entry with the staff member's name and role. 4. The reporter sees the new status and note. |
| **Alternate flows** | 2a. Status Resolved with no note: "Add a resolution note so the reporter knows what was done." 2b. Same status and no note: "Choose a new status or add a note." 2c. A reporter tries this through the API: 403. |

#### UC-7 View the Fix First board

| | |
|---|---|
| **Actor** | Staff |
| **Main flow** | 1. Staff member signs in and lands on **Fix First**. 2. System ranks open, triaged reports by priority score (FR-20). 3. Top three are large cards, with bars showing how much of the score came from the AI and how much from waiting; the rest follow in a list. 4. A new report appears at once as "✦ AI is reading…" and slides into its place when triage finishes. 5. A **How the ranking works** box explains the formula in plain words. |
| **Alternate flow** | 2a. Technicians see only their own team's reports on the board. |

#### UC-8 Inspect the AI's decision

| | |
|---|---|
| **Actor** | Staff |
| **Main flow** | 1. Staff member opens a report. 2. Triage panel shows category, severity, team, who decided (Triage AI, Keyword rules or Dispatcher), confidence, urgency and reason. 3. "AI said vs keyword rules said" table. 4. "AI saw in the photo". 5. The steps (read the report, looked at the photo, AI classified it, compared with the rules, safety check, routed), each with its time. 6. The AI's raw JSON answer. |
| **Alternate flow** | 2a. The rules decided: the panel says why the AI was not used, for example "AI switched off by a manager". |

#### UC-9 Review and override triage

| | |
|---|---|
| **Actor** | Dispatcher or manager |
| **Main flow** | 1. Dispatcher opens **Needs review** (or any report). 2. Reads the AI's reasoning (UC-8). 3. In **Change triage**, picks a category, severity and team and types a reason. 4. System saves the change, marks the report as triaged by Dispatcher, and adds a staff-only history entry with the reason. 5. If the team changed, the reporter sees "Sent to the [team] team." |
| **Alternate flows** | 3a. Any field missing, or no reason: message next to each field. 3b. A technician or reporter tries this through the API: 403. |

#### UC-10 Read the AI briefing

| | |
|---|---|
| **Actor** | Dispatcher or manager |
| **Main flow** | 1. The Fix First board shows a briefing box at the top. 2. About 2.5 s after triage settles, the system sends the top eight ranked reports to the AI and gets two sentences back: what to handle first and what comes next. 3. The box updates live. |
| **Alternate flow** | 2a. AI off, unreachable or empty answer: a plain summary is shown ("6 open reports: 1 emergency, 2 urgent, 3 routine. Start with …"), labelled as not from the AI. |

#### UC-11 Switch the AI on or off

| | |
|---|---|
| **Actor** | Facilities manager |
| **Main flow** | 1. Manager clicks the AI badge in the header (**✦ AI online**). 2. System saves the setting and tells open pages. 3. Badge changes to **AI off**; new reports are triaged by the keyword rules with the reason "AI switched off by a manager". 4. Clicking again turns the AI back on and reloads the model in the background. |
| **Alternate flow** | 1a. Other roles see the badge but cannot click it; the API answers 403. |

## 6. Activity diagrams

### 6.1 Report lifecycle, from submission to closure

```mermaid
flowchart TD
    A([Reporter opens Report an issue]) --> B[Fill in building, room,<br/>description and photo]
    B --> C{Fields valid<br/>in browser?}
    C -- No --> B
    C -- Yes --> D[Submit]
    D --> E{Fields valid<br/>on server?}
    E -- No --> B
    E -- Yes --> F[Save report as Submitted<br/>and add history entry]
    F --> G[Reporter sees report page]
    F --> H[[Automatic triage<br/>see 6.2]]
    H --> I{Routed to a team?}
    I -- "No: Needs review" --> J[Dispatcher reviews<br/>and picks a team]
    J --> K
    I -- Yes --> K[Report appears in the team queue<br/>and on the Fix First board]
    K --> L[Technician sets Acknowledged<br/>or In progress, adds a note]
    L --> M{Fixed?}
    M -- No --> L
    M -- Yes --> N[Technician sets Resolved<br/>with a resolution note]
    N --> O[Reporter sees Resolved<br/>and the note]
    O --> P([End])
```

### 6.2 Automatic triage decision

```mermaid
flowchart TD
    S([Report saved]) --> Q[Triage queue takes the next report<br/>one at a time]
    Q --> R1[Keyword rules classify it<br/>for comparison]
    R1 --> C1{AI set up,<br/>switched on and reachable?}
    C1 -- No --> FB[Use the rules' answer<br/>and save why]
    C1 -- Yes --> ASK[Send building, room, description<br/>and photo to the AI]
    ASK --> C2{Valid answer<br/>within 20 s?}
    C2 -- "Timeout or server error" --> FB
    C2 -- "Unreadable answer" --> C3{First try?}
    C3 -- Yes --> ASK
    C3 -- No --> FB
    C2 -- Yes --> USE[Use the AI's answer]
    USE --> SF
    FB --> SF{Hazard words present and<br/>severity below Emergency?}
    SF -- Yes --> RAISE[Raise to Emergency<br/>and say why]
    SF -- No --> CONF
    RAISE --> CONF{Confidence at least 80%,<br/>category has a team,<br/>and no rules tie?}
    CONF -- Yes --> ROUTE[Route to the team]
    CONF -- No --> REV[Send to Needs review]
    ROUTE --> SAVE
    REV --> SAVE[Save decision, rules answer, steps,<br/>raw AI answer and history entry<br/>unless a dispatcher already changed it]
    SAVE --> LIVE[Tell open pages to refresh;<br/>schedule a new briefing]
    LIVE --> E([End])
```

### 6.3 Sign-in

```mermaid
flowchart TD
    A([Open CampusFix]) --> B{Valid session<br/>cookie?}
    B -- Yes --> H
    B -- No --> C[Show sign-in page]
    C --> D[Enter username, password and Bronco ID<br/>or click a demo account]
    D --> E[Server looks up the user and always<br/>checks a password hash]
    E --> F{Password right and<br/>Bronco ID matches?}
    F -- No --> G[Show the same message for any mistake:<br/>Wrong username, password or Bronco ID]
    G --> D
    F -- Yes --> S[Create session: random token in an<br/>HttpOnly cookie, only its hash stored]
    S --> H{Staff?}
    H -- Yes --> I([Fix First board])
    H -- No --> J([My reports])
```

### 6.4 Report and triage states

```mermaid
stateDiagram-v2
    direction LR
    state "Report status" as status {
        [*] --> Submitted
        Submitted --> Acknowledged
        Submitted --> InProgress
        Acknowledged --> InProgress
        InProgress --> Resolved : note required
        Acknowledged --> Resolved : note required
        Submitted --> Resolved : note required
        Resolved --> InProgress : reopened
        Resolved --> [*]
        InProgress : In progress
    }
    state "Triage state" as triage {
        [*] --> pending
        pending --> running : queue claims it
        running --> done : routed to a team
        running --> needs_review : unsure, other or tie
        needs_review --> done : dispatcher override
        done --> done : dispatcher override
        pending --> done : dispatcher override
    }
```

*The status rules allow staff to pick any status, so a resolved report can be reopened. The triage state is separate: a report can be In progress and still be re-routed by a dispatcher.*

## 7. Domain object model and ER diagram

### 7.1 Domain object model (conceptual)

```mermaid
classDiagram
    direction TB
    class User {
        username
        displayName
        role : Role
        team : Team [0..1]
        broncoId
    }
    class Role {
        <<enumeration>>
        reporter
        technician
        dispatcher
        manager
    }
    class Session {
        tokenHash
        createdAt
    }
    class Report {
        id : CF-number
        building
        room
        description
        photo : JPEG
        status : Status
        createdAt
        updatedAt
    }
    class TriageDecision {
        state : TriageState
        category : Category
        severity : Severity
        team : Team [0..1]
        triagedBy : ai | rules | dispatcher
        confidence : 0..1
        urgency : 0..100
        reason
        whyFirst
        photoNote
        fallbackReason
    }
    class RulesOpinion {
        category
        severity
        reason
    }
    class TriageStep {
        key
        label
        ms
        detail
    }
    class HistoryEntry {
        kind : status | triage
        status
        note : visible to reporter
        detail : staff only
        actor : rules | ai
        at
    }
    class Priority {
        score
        urgencyPoints
        waitPoints
    }
    class Briefing {
        text
        by : ai | rules
        at
    }
    class Team {
        <<enumeration>>
        electrical
        plumbing
        hvac
        grounds
        custodial
        safety
    }
    class Category {
        <<enumeration>>
        electrical
        plumbing
        hvac
        structural
        custodial
        safety
        other
    }
    class Severity {
        <<enumeration>>
        routine
        urgent
        emergency
    }

    User "1" -- "0..*" Session : signs in with
    User "1" -- "0..*" Report : submits
    Report "1" *-- "1" TriageDecision : has
    TriageDecision "1" *-- "0..1" RulesOpinion : compared with
    TriageDecision "1" *-- "0..*" TriageStep : explained by
    Report "1" *-- "1..*" HistoryEntry : records
    HistoryEntry "0..*" -- "0..1" User : made by
    Report ..> Priority : ranked by
    Briefing ..> Report : summarises top 8
    Category ..> Team : routes to
    User --> Role
    TriageDecision --> Severity
```

`Priority` and `Briefing` are computed, not stored per report. `Category` maps to `Team` through a fixed table (structural goes to Building & Grounds; other has no team).

### 7.2 ER diagram (physical, SQLite)

This is the schema after all four migrations in `server/db.js`.

```mermaid
erDiagram
    users ||--o{ sessions : "has"
    users ||--o{ reports : "submits"
    reports ||--|{ report_history : "has"
    users |o--o{ report_history : "made by"

    users {
        INTEGER id PK
        TEXT username UK
        TEXT display_name
        TEXT role "reporter | technician | dispatcher | manager"
        TEXT password_hash "scrypt, salted"
        TEXT team "technicians only"
        TEXT bronco_id UK "fake 9-digit demo ID"
    }
    sessions {
        TEXT token_hash PK "SHA-256 of the cookie token"
        INTEGER user_id FK
        TEXT created_at
    }
    reports {
        TEXT id PK "CF-1001, CF-1002, ..."
        INTEGER reporter_id FK
        TEXT building
        TEXT room
        TEXT description
        BLOB photo "JPEG bytes"
        TEXT status
        TEXT created_at
        TEXT updated_at
        TEXT category
        TEXT severity
        TEXT team
        TEXT triage_state "pending | running | done | needs_review"
        TEXT triaged_by "ai | rules | dispatcher"
        REAL triage_confidence
        TEXT triage_reason
        TEXT triaged_at
        TEXT ai_model
        INTEGER urgency "0-100"
        TEXT why_first
        TEXT photo_note
        INTEGER triage_ms
        TEXT rules_category
        TEXT rules_severity
        TEXT rules_reason
        TEXT triage_steps "JSON list"
        TEXT fallback_reason
        TEXT ai_raw
    }
    report_history {
        INTEGER id PK
        TEXT report_id FK
        TEXT kind "status | triage"
        TEXT status
        TEXT note "shown to the reporter"
        TEXT detail "staff only"
        INTEGER user_id FK "null for automatic steps"
        TEXT actor "rules | ai, when no user"
        TEXT at
    }
    settings {
        TEXT key PK "ai_enabled"
        TEXT value
    }
```

Indexes: `reports(reporter_id)`, `reports(team)`, `reports(triage_state)`, `report_history(report_id)`, unique `users(bronco_id)`. Every history row has either a `user_id` or an `actor` (a CHECK constraint enforces it).

## 8. Business rules and data dictionary

### 8.1 Business rules

| ID | Rule | Where enforced |
|---|---|---|
| BR-1 | Hazard terms (FR-19) and water near electrical terms make a report at least Emergency. | `server/triage/rules.js` `severityFloor`, applied in `server/triage/queue.js` `decide` |
| BR-2 | A report routes automatically only if confidence ≥ 0.80, the category has a team, and the rules found no tie. | `server/triage/queue.js` `decide` |
| BR-3 | Category to team: electrical → Electrical; plumbing → Plumbing; hvac → HVAC; structural → Building & Grounds; custodial → Custodial; safety → Safety; other → none. | `app/js/shared.js` `CATEGORY_TEAM` |
| BR-4 | Priority score = urgency × 0.85 + min(15, hours waiting × 1.5). Minimum urgency: Emergency 75, Urgent 40. Rules-triaged reports use 85 / 55 / 25 by severity. | `app/js/shared.js` `priorityOf` |
| BR-5 | Resolving a report needs a note. Saving an unchanged status needs a note. | `app/js/shared.js` `validateUpdate` |
| BR-6 | Every triage override needs a reason, kept in the history. | `app/js/shared.js` `validateTriage` |
| BR-7 | Reporters see only the triage state and team, never category, severity, confidence, reasoning, or who on staff filed what. | `server/routes.js` `triageJson`, `historyEntry` |
| BR-8 | History rows are only ever added, never changed or deleted (except when a report itself is deleted by a demo reset). | `server/routes.js`, `server/triage/queue.js` |
| BR-9 | A dispatcher's change made while the AI is still working wins over the AI's late answer. | `server/triage/queue.js` (save only `WHERE triage_state = 'running'`) |

### 8.2 Enumerations

| Name | Values |
|---|---|
| Status | Submitted, Acknowledged, In progress, Resolved |
| Category | electrical, plumbing, hvac (shown as "Heating & cooling"), structural, custodial, safety, other |
| Severity | routine, urgent, emergency (lowest to highest) |
| Team | electrical, plumbing, hvac, grounds (Building & Grounds), custodial, safety |
| Triage state | pending, running, done, needs_review |
| Triaged by | ai (Triage AI), rules (Keyword rules), dispatcher |

### 8.3 Role permissions

| Function | Reporter | Technician | Dispatcher | Manager |
|---|---|---|---|---|
| Submit a report | ✔ | ✔ (API allows any signed-in user) | ✔ | ✔ |
| See reports | Own only | Own team's | All | All |
| See AI reasoning and steps | | ✔ | ✔ | ✔ |
| Update status and notes | | ✔ | ✔ | ✔ |
| Fix First board | | ✔ (own team) | ✔ | ✔ |
| Needs review tab, team filter | | | ✔ | ✔ |
| Change category, severity, team | | | ✔ | ✔ |
| AI briefing | | | ✔ | ✔ |
| See AI status badge | | ✔ | ✔ | ✔ |
| Switch the AI on or off | | | | ✔ |

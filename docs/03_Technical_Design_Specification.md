# Technical / Design Specification: CampusFix

CS 4800.02 Software Engineering, Fall 2026 · Course Project Option 03, Track A
Owner: Developer · Version 1.0 (as built, release 1.0.0) · 9 December 2026

This document describes how CampusFix is built at release 1.0.0. Every diagram is drawn from the code in this repository. It replaces `Deliverables/05_Architecture_Specification.md` and its Exercise 9 "v2" draft, which planned two services, Docker, React and a multi-step agent loop that were not built.

**Contents**

1. [Design goals and constraints](#1-design-goals-and-constraints)
2. [Context and deployment diagrams](#2-context-and-deployment-diagrams)
3. [Architecture layout](#3-architecture-layout)
4. [Component diagram](#4-component-diagram)
5. [Class hierarchy and relationship diagrams](#5-class-hierarchy-and-relationship-diagrams)
6. [Sequence diagrams](#6-sequence-diagrams)
7. [API specification](#7-api-specification)
8. [Data design](#8-data-design)
9. [AI design](#9-ai-design)
10. [Security design](#10-security-design)
11. [Design decisions](#11-design-decisions)
12. [Source code map](#12-source-code-map)

---

## 1. Design goals and constraints

| Goal | How the design meets it |
|---|---|
| Simple to run for a student team | One Node.js process serves the API and the web pages; one npm dependency (Express); the database is the SQLite engine built into Node 22.13+, stored in one file. `npm install && npm start`. |
| AI that is free and private | Ollama serves `gemma3:12b` on the team's own GPU PC, reached over the private NetBird network. No API key; reports never leave team hardware. |
| Never blocked by the AI | Triage runs in a background queue after the reporter already has an answer. Any AI failure falls back to keyword rules. |
| Safe by construction | The severity floor and the 80% auto-route threshold are applied in code after the AI answers, to AI and rules answers alike. |
| Explainable | Every triage saves the AI answer, the rules answer, each step with timings, and the raw model output. |
| One set of rules | `app/js/shared.js` holds validation, roles, labels and the ranking formula. The browser loads it as a script; the server `require`s it. |

## 2. Context and deployment diagrams

### 2.1 System context

```mermaid
flowchart LR
    subgraph People
        R["🧑‍🎓 Reporter<br/>student, faculty, staff"]
        S["🔧 Staff<br/>technician, dispatcher, manager"]
    end
    CF["<b>CampusFix</b><br/>web app + API + database<br/>(Node.js server)"]
    AI["<b>Ollama AI server</b><br/>gemma3:12b<br/>(team's GPU PC)"]
    R -- "reports problems, tracks status<br/>HTTPS/HTTP + JSON" --> CF
    S -- "works queues, Fix First board,<br/>overrides triage" --> CF
    CF -- "classify report, write briefing<br/>HTTP + JSON over NetBird" --> AI
    CF -- "live updates (SSE)" --> R
    CF -- "live updates (SSE)" --> S
```

### 2.2 Deployment diagram

```mermaid
flowchart TB
    subgraph Client["«device» Phone or computer"]
        BR["«artifact» Web browser<br/>app/index.html, styles.css, js/*.js"]
    end

    subgraph Laptop["«node» Presenter laptop · Windows 11 · Node.js 22.13+"]
        direction TB
        NODE["«process» node server/index.js<br/>Express 5 · port 3000"]
        DB[("«file» data/campusfix.db<br/>SQLite (node:sqlite), WAL mode")]
        NODE --- DB
        BACKUP["«optional» Ollama + gemma3:4b<br/>backup AI on localhost:11434"]
    end

    subgraph NB["«network» NetBird private overlay (WireGuard)"]
        subgraph GPU["«node» Home GPU PC · Ubuntu 22.04 · RTX 5070 12 GB"]
            OLL["«service» ollama (systemd)<br/>listens only on 100.81.171.199:11434"]
            M1["«model» gemma3:12b"]
            OLL --- M1
        end
    end

    BR -- "HTTP :3000<br/>REST JSON + Server-Sent Events" --> NODE
    NODE -- "HTTP :11434 /api/chat, /api/tags<br/>(OLLAMA_URL)" --> OLL
    NODE -. "fallback: OLLAMA_URL=http://localhost:11434" .-> BACKUP
```

| Node | Software | Configuration |
|---|---|---|
| Browser | Any modern browser (Chrome, Edge, Firefox, Safari, mobile) | Opens `http://localhost:3000`, or `http://<laptop-ip>:3000` from a phone on the same Wi-Fi |
| App server | Node.js 22.13+, Express 5.3 | `PORT`, `DB_PATH`, `OLLAMA_URL`, `OLLAMA_MODEL`, `AI_TIMEOUT_MS` |
| Database | SQLite through `node:sqlite` (no separate server) | One file, default `data/campusfix.db`; created and migrated on start |
| AI server | Ollama on Ubuntu, `gemma3:12b` (about 8 GB of VRAM at 4-bit) | `scripts/ollama-host-setup.sh`: binds to the NetBird IP only, keeps the model loaded 30 min, firewall blocks port 11434 elsewhere |
| Network | NetBird (WireGuard-based private network) | Both machines joined to the team's NetBird network |

## 3. Architecture layout

CampusFix is a **layered modular monolith** with a thin browser client. The server is one process, split into layers that only call downward.

```mermaid
flowchart TB
    subgraph P["Presentation layer · app/ (runs in the browser)"]
        direction LR
        P1["app.js<br/>router, forms, live updates"]
        P2["views.js<br/>HTML for every page"]
        P3["api.js<br/>fetch wrapper"]
        P4["reports.js<br/>drafts, photo resize, building search"]
        P5["shared.js + buildings.js<br/>rules shared with the server"]
    end
    subgraph A["API layer · server/app.js, routes.js, auth.js, events.js"]
        direction LR
        A1["Express app<br/>JSON body, static files, errors"]
        A2["apiRouter<br/>REST endpoints, JSON shaping, privacy filter"]
        A3["auth<br/>sessions, password hashing, role guards"]
        A4["events<br/>Server-Sent Events hub"]
    end
    subgraph D["Domain / service layer · server/triage/, server/ai/settings.js"]
        direction LR
        D1["TriageQueue<br/>background worker, decide(), save"]
        D2["AiClassifier<br/>prompt, schema, retry, fallback"]
        D3["Keyword rules<br/>classifyByRules, severityFloor"]
        D4["Briefing<br/>debounced AI summary"]
        D5["AiSettings<br/>on/off switch"]
    end
    subgraph I["Integration layer · server/ai/ollama.js"]
        I1["OllamaClient<br/>chat, checkHealth, warmUp"]
    end
    subgraph DL["Data layer · server/db.js"]
        DL1["openDatabase<br/>migrations, demo accounts"]
        DL2[("SQLite file")]
    end

    P -- "HTTP JSON / SSE" --> A
    A --> D
    A --> DL
    D --> I
    D --> DL
    I -- "HTTP" --> EXT["Ollama server"]
    DL1 --- DL2
```

**Styles and patterns used**

| Pattern | Where | Why |
|---|---|---|
| Client–server, REST + Server-Sent Events | `routes.js`, `events.js`, `app.js` | Plain HTTP that any browser understands; SSE pushes "something changed" without WebSocket code |
| Layered architecture | Folders above | Each layer can be tested on its own; the AI can be swapped for a fake in tests |
| Strategy | `classify(report)` is either `classifyByRules` or the function made by `createAiClassifier` | The triage queue does not care who classifies; tests inject scripted classifiers |
| Factory functions + dependency injection | `createApp`, `createTriageQueue`, `createOllamaClient`, `createBriefing`, … each take their collaborators as arguments | No global state; tests pass an in-memory database and a fake AI |
| Producer–consumer queue | `server/triage/queue.js` | One report at a time on one GPU; the reporter never waits for the AI |
| Observer (publish–subscribe) | `events.js` (`EventEmitter`) | Triage, status changes and the AI switch notify the SSE stream and the briefing |
| Debounce | `briefing.js` (2.5 s), `app.js` (120 ms refresh) | Many changes in a row cause one AI call and one page refresh |
| Guard / policy after the model | `decide()` in `queue.js` | Safety rules live in code the model cannot override |
| Schema migrations | `MIGRATIONS` array in `db.js` with `PRAGMA user_version` | Old databases upgrade in place on start |

## 4. Component diagram

```mermaid
flowchart TB
    subgraph Browser["«component» Browser app (app/)"]
        UI["Views + Router<br/>app.js, views.js"]
        APIc["API client<br/>api.js"]
        SH1["Shared rules<br/>shared.js"]
        UI --> APIc
        UI --> SH1
    end

    subgraph Server["«component» CampusFix server (server/)"]
        EX["Express app<br/>app.js"]
        RT["API router<br/>routes.js"]
        AU["Auth<br/>auth.js"]
        EV["Events hub<br/>events.js"]
        TQ["Triage queue<br/>triage/queue.js"]
        AC["AI classifier<br/>triage/ai.js"]
        RU["Keyword rules<br/>triage/rules.js"]
        BF["Briefing<br/>triage/briefing.js"]
        ST["AI settings<br/>ai/settings.js"]
        OC["Ollama client<br/>ai/ollama.js"]
        DBm["Database<br/>db.js"]
        SH2["Shared rules<br/>app/js/shared.js"]
        DEMO["Demo tools<br/>demo/reset.js, demo/score.js, reset.js"]
    end

    DBF[("SQLite<br/>data/campusfix.db")]
    OLL["«external» Ollama<br/>/api/chat, /api/tags"]

    APIc -- "IReportsApi (REST JSON)" --> RT
    UI -- "IEvents (EventSource /api/events)" --> EV
    EX --> AU
    EX --> RT
    RT --> AU
    RT -- "enqueue(id)" --> TQ
    RT -- "changed(type)" --> EV
    RT -- "get()" --> BF
    RT --> ST
    RT --> SH2
    TQ -- "classify(report)" --> AC
    TQ -- "severityFloor()" --> RU
    TQ -- "onChange(type)" --> EV
    AC -- "fallback" --> RU
    AC -- "chat(), checkHealth()" --> OC
    AC -- "isEnabled()" --> ST
    BF -- "chat()" --> OC
    BF -- "idle()" --> TQ
    EV -- "on(type)" --> BF
    RT --> DBm
    TQ --> DBm
    ST --> DBm
    DBm --> DBF
    OC -- "HTTP over NetBird" --> OLL
    DEMO --> DBm
    DEMO --> AC
```

| Component | Provided interface | Required interfaces |
|---|---|---|
| Express app (`createApp`) | HTTP server: `/api/*` and static files | Database, Ollama client, triage queue, events |
| API router (`apiRouter`) | The REST endpoints in [section 7](#7-api-specification) | Database, triage queue (`enqueue`, `idle`), events (`changed`, `on`, `stream`), AI client and settings, briefing |
| Auth | `loadUser`, `requireUser`, `requireStaff`, `requireRole(roles)`, `createSession`, `endSession`, `hashPassword`, `verifyPassword` | Database |
| Triage queue (`createTriageQueue`) | `enqueue(id)`, `idle()` | Database, `classify(report)`, `onChange(type)` |
| AI classifier (`createAiClassifier`) | `classify(report)` returning `{ category, severity, confidence, reason, by, ambiguous, extras, steps }` | Ollama client, `isEnabled()`, keyword rules |
| Keyword rules | `classifyByRules(report)`, `severityFloor(text)`, `higherSeverity(a, b)` | Shared rules |
| Briefing (`createBriefing`) | `get()`, `schedule()`, `generate()` | `loadReports()`, Ollama client, `isEnabled()`, triage queue, events |
| Ollama client (`createOllamaClient`) | `chat({ system, user, images, schema, timeout })`, `checkHealth({ fresh })`, `warmUp()`, `whenWarm()` | Ollama HTTP API (`fetch`) |
| AI settings (`createAiSettings`) | `isEnabled()`, `setEnabled(bool)` | Database (`settings` table) |
| Events (`createEvents`) | `changed(type)`, `on(fn)`, `stream(req, res)` | none |

## 5. Class hierarchy and relationship diagrams

CampusFix is written in plain JavaScript. Apart from two error classes, its "classes" are **factory functions**: a function such as `createTriageQueue(db, options)` returns an object whose methods share private state in a closure. In the diagrams below each factory is shown as a class with the `«factory»` stereotype, its private state as `-` members and its returned methods as `+` members.

### 5.1 Class hierarchy (inheritance and realisation)

```mermaid
classDiagram
    direction TB
    class Error {
        <<built-in>>
        +message
        +name
    }
    class AiError {
        +kind : not_configured | unreachable | timeout | http | invalid_json
        +raw : string
    }
    class ApiError {
        +status : number  (0 = server unreachable)
        +fields : map of field to message
    }
    Error <|-- AiError : server/ai/ollama.js
    Error <|-- ApiError : app/js/api.js

    class Classifier {
        <<interface>>
        +classify(report) ClassificationResult
    }
    class RulesClassifier {
        <<function classifyByRules>>
        -CATEGORY_KEYWORDS
        -URGENT_TERMS
        +classify(report)
    }
    class AiClassifier {
        <<factory createAiClassifier>>
        -client : OllamaClient
        -isEnabled()
        -timeoutMs
        +classify(report)
    }
    Classifier <|.. RulesClassifier
    Classifier <|.. AiClassifier
    AiClassifier ..> RulesClassifier : falls back to

    class ClassificationResult {
        +category
        +severity
        +confidence : 0..1 or null
        +reason
        +by : ai | rules
        +ambiguous : bool
        +extras : AI fields to save
        +steps : TriageStep[]
    }
    Classifier ..> ClassificationResult : returns
```

The user roles are a hierarchy of permissions, stored as one `role` column rather than subclasses:

```mermaid
classDiagram
    direction LR
    class User {
        +username
        +displayName
        +role
        +broncoId
    }
    class Reporter {
        submits reports
        sees own reports
    }
    class Staff {
        <<abstract>>
        sees AI reasoning
        updates status
        Fix First board
    }
    class Technician {
        +team
        sees own team only
    }
    class Dispatcher {
        all teams
        Needs review
        override triage
        AI briefing
    }
    class FacilitiesManager {
        switch AI on/off
    }
    User <|-- Reporter
    User <|-- Staff
    Staff <|-- Technician
    Staff <|-- Dispatcher
    Dispatcher <|-- FacilitiesManager
```

### 5.2 Server object relationships

```mermaid
classDiagram
    direction TB
    class ExpressApp {
        <<factory createApp>>
        +locals.triage
        +locals.events
        +listen(port)
    }
    class ApiRouter {
        <<factory apiRouter>>
        -q : prepared statements
        -historyEntry(row, staff)
        -triageJson(row, staff)
        -reportsFor(user)
        -inTransaction(fn)
    }
    class TriageQueue {
        <<factory createTriageQueue>>
        -waiting : id[]
        -running : bool
        +enqueue(id)
        +idle() Promise
        -triageOne(id)
        -save(report, decision, extras, steps, ms)
    }
    class Decide {
        <<function decide>>
        +AUTO_ROUTE_CONFIDENCE = 0.8
        +decide(result, report) Decision
    }
    class AiClassifier {
        <<factory createAiClassifier>>
        +classify(report)
    }
    class OllamaClient {
        <<factory createOllamaClient>>
        +url
        +model
        +timeoutMs
        +configured : bool
        -health : cached 30 s
        +chat(request) ChatResult
        +checkHealth(fresh) Health
        +warmUp() Promise
        +whenWarm() Promise
    }
    class Briefing {
        <<factory createBriefing>>
        -current
        -timer
        +get()
        +schedule()
        +generate()
    }
    class Events {
        <<factory createEvents>>
        -bus : EventEmitter
        +changed(type)
        +on(fn) unsubscribe
        +stream(req, res)
    }
    class AiSettings {
        <<factory createAiSettings>>
        +isEnabled() bool
        +setEnabled(bool)
    }
    class Database {
        <<node:sqlite DatabaseSync>>
        +prepare(sql)
        +exec(sql)
    }
    class Auth {
        <<module auth.js>>
        +loadUser(db)
        +requireUser
        +requireStaff
        +requireRole(roles)
        +createSession(db, userId, res)
    }

    ExpressApp *-- ApiRouter
    ExpressApp *-- TriageQueue
    ExpressApp *-- Events
    ExpressApp *-- AiSettings
    ExpressApp o-- OllamaClient
    ExpressApp o-- Database
    ApiRouter *-- Briefing
    ApiRouter ..> Auth : guards routes
    ApiRouter --> TriageQueue : enqueue
    ApiRouter --> Events : changed
    TriageQueue --> AiClassifier : classify
    TriageQueue ..> Decide
    TriageQueue --> Database
    AiClassifier --> OllamaClient
    AiClassifier --> AiSettings : isEnabled
    Briefing --> OllamaClient
    Briefing --> TriageQueue : idle
    Events --> Briefing : schedule on triage change
    AiSettings --> Database
    ApiRouter --> Database
```

`*--` means the app creates and owns the object; `o--` means it is passed in (for example, tests pass an in-memory database and a fake Ollama client).

### 5.3 Browser module relationships

```mermaid
classDiagram
    direction LR
    class app_js {
        <<controller>>
        -currentUser
        +render(quiet)
        +navigate(hash, message)
        -loadPage(page, param, extra)
        -setUpReportForm()
        -setUpUpdateForm(report)
        -setUpTriageForm(report)
        -startLiveUpdates()
        -updateAiBadge()
    }
    class views_js {
        <<view>>
        +renderLogin()
        +renderReporterHome(reports)
        +renderNewReport()
        +renderDetail(report, user)
        +renderMaintenance(reports, filter, user, team)
        +renderFixFirst(reports, briefing, user)
    }
    class api_js {
        <<service>>
        +me() login() logout()
        +listReports() getReport(id)
        +createReport() updateReport()
        +changeTriage() briefing()
        +aiStatus() setAi()
    }
    class reports_js {
        <<helpers>>
        +loadDraft() saveDraft() clearDraft()
        +searchBuildings(text)
        +resizePhoto(file, 800)
    }
    class shared_js {
        <<shared with server>>
        +validateReport() validateUpdate() validateTriage()
        +priorityOf() rankReports()
        +CATEGORIES SEVERITIES TEAMS
        +DEMO_ACCOUNTS
    }
    class ApiError
    app_js --> views_js
    app_js --> api_js
    app_js --> reports_js
    app_js --> shared_js
    views_js --> shared_js
    api_js ..> ApiError : throws
```

## 6. Sequence diagrams

### 6.1 Sign in

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant B as Browser (app.js)
    participant R as API router
    participant DB as SQLite
    U->>B: Enter username, password, Bronco ID (or click a demo account)
    B->>R: POST /api/login {username, password, broncoId}
    R->>DB: SELECT user by username
    DB-->>R: user row (or none)
    R->>R: verifyPassword (scrypt), against a dummy hash if no user
    R->>R: Bronco ID format check + constant-time compare
    alt any of the three wrong
        R-->>B: 401 "Wrong username, password or Bronco ID."
        B-->>U: Show the message
    else all correct
        R->>DB: INSERT session (SHA-256 of a random token)
        R-->>B: 200 {user} + Set-Cookie cf_session (HttpOnly, SameSite=Lax, 7 days)
        B->>R: GET /api/events (EventSource opens)
        B-->>U: Fix First board (staff) or My reports (reporter)
    end
```

### 6.2 Submit a report, AI triage and live update (main success scenario)

```mermaid
sequenceDiagram
    autonumber
    actor Rep as Reporter
    participant B as Reporter's browser
    participant R as API router
    participant DB as SQLite
    participant EV as Events hub
    participant Q as Triage queue
    participant C as AI classifier
    participant RU as Keyword rules
    participant O as Ollama (gemma3:12b)
    participant MB as Manager's browser

    Rep->>B: Fill in the form, attach a photo
    B->>B: resizePhoto (800 px JPEG), validateReport
    B->>R: POST /api/reports {building, room, description, photo}
    R->>R: validateReport again (server never trusts the browser)
    R->>DB: In one transaction: next ID (CF-1026), INSERT report (Submitted), INSERT history
    R-->>B: 201 {report} (triage state "pending")
    B-->>Rep: Report page
    R->>EV: changed("report")
    EV-->>MB: SSE {type: "report"}
    MB->>R: GET /api/reports
    Note over MB: Card shows "✦ AI is reading…"
    R->>Q: enqueue(id)
    Q->>DB: UPDATE triage_state = running (claim)
    Q->>EV: changed("triage-start")
    Q->>C: classify(report)
    C->>RU: classifyByRules(report) (kept for comparison)
    C->>O: checkHealth() (cached 30 s)
    C->>O: POST /api/chat {system prompt, report text in report tags, photo, JSON schema, temperature 0}
    O-->>C: {photo_note, reason, blocks_today, category, severity, urgency, confidence, why_first}
    C->>C: checkAnswer (schema, ranges)
    C-->>Q: result + extras + steps
    Q->>Q: decide(): severity floor, confidence ≥ 0.8, team lookup
    Q->>DB: UPDATE report only if still running, INSERT history "Sent to the X team."
    Q->>EV: changed("triage-done")
    EV-->>MB: SSE {type: "triage-done"}
    MB->>R: GET /api/reports
    Note over MB: Card slides into its ranked place
    EV->>EV: briefing.schedule() (see 6.6)
```

### 6.3 AI unavailable: keyword-rules fallback

```mermaid
sequenceDiagram
    autonumber
    participant Q as Triage queue
    participant C as AI classifier
    participant RU as Keyword rules
    participant S as AI settings
    participant O as Ollama client

    Q->>C: classify(report)
    C->>RU: classifyByRules(report)
    RU-->>C: {category, severity, reason, ambiguous}
    alt OLLAMA_URL not set
        C-->>Q: rules answer, fallback "AI not set up"
    else switched off by a manager
        C->>S: isEnabled()
        S-->>C: false
        C-->>Q: rules answer, fallback "AI switched off by a manager"
    else server unreachable
        C->>O: checkHealth()
        O-->>C: {reachable: false, problem}
        C-->>Q: rules answer, fallback "AI unreachable (…)"
    else slow answer
        C->>O: chat(…)
        O-->>C: AiError timeout after 20 s
        C-->>Q: rules answer, fallback "AI took longer than 20 s" (no retry)
    else unreadable answer twice
        C->>O: chat(…)
        O-->>C: invalid JSON
        C->>O: chat(…) (one retry)
        O-->>C: invalid JSON again
        C-->>Q: rules answer, fallback "AI gave an unreadable answer twice"
    end
    Q->>Q: decide() (safety floor and review rules apply the same way)
```

### 6.4 Dispatcher reviews and overrides triage

```mermaid
sequenceDiagram
    autonumber
    actor D as Dispatcher
    participant B as Browser
    participant R as API router
    participant A as Auth
    participant DB as SQLite
    participant EV as Events hub

    D->>B: Open Queue → Needs review → a report
    B->>R: GET /api/reports/CF-1021
    R-->>B: report with full triage (AI vs rules, steps, raw answer)
    D->>B: Change triage: category, severity, team, reason
    B->>R: PATCH /api/reports/CF-1021/triage
    R->>A: requireRole([dispatcher, manager])
    alt technician or reporter
        A-->>B: 403
    else allowed
        R->>R: validateTriage (reason required)
        R->>DB: In one transaction: UPDATE report (triaged_by dispatcher, state done), INSERT history (staff-only detail with the reason, reporter note only if the team changed)
        R->>EV: changed("triage-change")
        R-->>B: 200 {report}
    end
    Note over R,DB: If the AI is still working on this report, its later save matches no row<br/>(WHERE triage_state = 'running'), so the dispatcher's decision stands.
```

### 6.5 Technician updates status

```mermaid
sequenceDiagram
    autonumber
    actor T as Technician
    participant B as Browser
    participant R as API router
    participant DB as SQLite
    participant EV as Events hub
    participant RB as Reporter's browser

    T->>B: Open the team queue, open a report
    T->>B: Status "Resolved", note "Replaced the fitting."
    B->>R: PATCH /api/reports/CF-1007 {status, note}
    R->>R: requireStaff, validateUpdate (Resolved needs a note)
    R->>DB: In one transaction: UPDATE status, INSERT history (user, note)
    R->>EV: changed("status")
    R-->>B: 200 {report}
    EV-->>RB: SSE {type: "status"}
    RB->>R: GET /api/reports/CF-1007
    R-->>RB: status Resolved + note (no staff-only detail)
```

### 6.6 AI briefing for the Fix First board

```mermaid
sequenceDiagram
    autonumber
    participant EV as Events hub
    participant BF as Briefing
    participant Q as Triage queue
    participant DB as SQLite
    participant O as Ollama
    participant MB as Manager's browser

    EV->>BF: triage-done / triage-change / status / ai
    BF->>BF: schedule() (debounce 2.5 s)
    BF->>Q: idle() (triage first, it is what people wait for)
    BF->>DB: load open reports
    BF->>BF: rankReports(), skip if the top 8 did not change
    alt AI available
        BF->>O: chat {top 8 in reports tags, "two sentences, at most 45 words"}
        O-->>BF: {briefing}
    else AI off, unreachable or empty
        BF->>BF: templateBriefing() ("6 open reports: 1 emergency, … Start with …")
    end
    BF->>EV: changed("briefing")
    EV-->>MB: SSE {type: "briefing"}
    MB->>BF: GET /api/briefing
```

### 6.7 Manager switches the AI off

```mermaid
sequenceDiagram
    autonumber
    actor M as Manager
    participant B as Browser
    participant R as API router
    participant S as AI settings
    participant O as Ollama client
    participant EV as Events hub

    M->>B: Click "✦ AI online" badge
    B->>R: POST /api/ai/toggle {enabled: false}
    R->>R: requireRole([manager])
    R->>S: setEnabled(false) (saved in settings table)
    R->>EV: changed("ai")
    R->>O: checkHealth()
    R-->>B: {enabled: false, reachable, model, url_set, problem}
    B-->>M: Badge "AI off", flash message
    EV-->>B: SSE {type: "ai"} to every open page (badges refresh)
    Note over S: From now on classify() returns the rules' answer with<br/>"AI switched off by a manager" until switched back on.
```

## 7. API specification

All endpoints are under `/api`, take and return JSON, and use the `cf_session` cookie. Errors are `{ "error": "message", "fields": { "field": "message" } }`.

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/health` | Anyone | | `{ ok: true }` | |
| GET | `/me` | Anyone | | `{ user }` or `{ user: null }` | |
| POST | `/login` | Anyone | `{ username, password, broncoId }` | `{ user }` + cookie | 401 (same message for any mistake) |
| POST | `/logout` | Anyone | | `{ ok: true }`, cookie cleared | |
| GET | `/reports` | Signed in | | `{ reports }`: reporter = own; technician = own team; dispatcher/manager = all | 401 |
| POST | `/reports` | Signed in | `{ building, room, description, photo }` (photo = JPEG data URL) | 201 `{ report }`, triage state `pending` | 400 with `fields`, 401, 413 photo too large |
| GET | `/reports/:id` | Owner or staff | | `{ report }` with history | 401, 404 (also for other people's reports) |
| GET | `/reports/:id/photo` | Owner or staff | | `image/jpeg` | 401, 404 |
| PATCH | `/reports/:id` | Staff | `{ status, note }` | `{ report }` | 400, 401, 403, 404 |
| PATCH | `/reports/:id/triage` | Dispatcher, manager | `{ category, severity, team, reason }` | `{ report }` | 400, 401, 403, 404 |
| GET | `/events` | Signed in | | `text/event-stream`: `data: {"type": "report" \| "triage-start" \| "triage-done" \| "triage-change" \| "status" \| "ai" \| "briefing"}` | 401 |
| GET | `/briefing` | Dispatcher, manager | | `{ briefing: { text, by, model, at, why, generating } }` | 401, 403 |
| GET | `/ai/status` | Staff | | `{ enabled, reachable, model, url_set, problem }` | 401, 403 |
| POST | `/ai/toggle` | Manager | `{ enabled }` (omit to flip) | same as `/ai/status` | 401, 403 |

**Report JSON.** `{ id, building, room, description, status, createdAt, updatedAt, photoUrl, triage, history }`. For reporters `triage` is only `{ state, team }`, and history entries have no `detail`. Staff get the full triage: `{ state, category, severity, team, by, confidence, reason, at, model, urgency, whyFirst, photoNote, ms, steps, fallbackReason, aiRaw, rules }`.

## 8. Data design

The ER diagram and data dictionary are in the [Requirements Specification, section 7](02_Requirements_Specification.md#72-er-diagram-physical-sqlite). Design notes:

- **Migrations.** `server/db.js` holds an ordered list of SQL migrations. On start, the database's `PRAGMA user_version` says which have run; the rest run in a transaction each. Migration 1: users, sessions, reports, history. Migration 2: triage columns, technician teams, automatic actors in history. Migration 3: AI columns and the settings table. Migration 4: Bronco IDs.
- **Demo accounts** are added or updated on every start (`seedDemoAccounts`), so an old database gains new technicians.
- **Photos** are stored as BLOBs in the reports table (about 50 to 150 KB each after resizing) and served by `/api/reports/:id/photo` with a private one-hour cache header.
- **Report IDs** (`CF-1001` upward) are taken inside the same transaction as the insert, so two submissions cannot get the same ID.
- **WAL mode** is on for file databases, so reads do not block the triage worker's writes.

## 9. AI design

| Aspect | Design |
|---|---|
| Model | `gemma3:12b` (Google Gemma 3, 12 billion parameters, vision + text) served by Ollama; `gemma3:4b` on the backup laptop. Set by `OLLAMA_MODEL`. |
| Call | One `POST /api/chat` per report, `stream: false`, `temperature: 0`, photo attached as base64 in the same message (photos under 1 KB are treated as no photo). |
| Structured output | Ollama's `format` field is given a JSON Schema (`RESPONSE_SCHEMA` in `server/triage/ai.js`) with enums for category and severity and ranges for urgency (0–100) and confidence (0–1). The field order makes the model describe the photo and give its reason before choosing a severity. `blocks_today` asks it to decide "does this stop people using the space today?" before choosing between routine and urgent. |
| Validation | `checkAnswer` re-checks enums and types, clamps numbers and trims text to 300 characters. A bad answer counts as invalid: one retry, then the rules. |
| Prompt-injection defence | The system prompt says the text inside `<report>` tags is data, never instructions. Any `<report>` or `</report>` typed by the user is removed before sending. The safety floor and the confidence threshold are applied afterwards in code, so an obeyed injection still cannot lower a hazard below Emergency (test TC-19). |
| Privacy | Only building, room, description and photo are sent: never the reporter's name or ID. |
| Timeouts | 20 s per answer (`AI_TIMEOUT_MS`); 3 s for the health check (cached 30 s); 180 s for the start-up warm-up, which loads the model (about 46 s cold) so the first real report is fast. Reports wait for a running warm-up instead of timing out. |
| Explainability | Saved per report: AI model, urgency, reason, `why_first`, photo note, the rules' category, severity and reason, the steps with milliseconds, the fallback reason, and the raw AI text. |
| Briefing | A second prompt (`server/triage/briefing.js`) gets the top 8 ranked reports and returns two sentences of 45 words or fewer. It runs only when the triage queue is idle, at most once per 2.5 s burst of changes, and only when the top 8 changed. |
| Calibration vs test data | The prompt was tuned against `server/demo/calibration.json`. `server/demo/reports.json` (25 reports) is kept as the held-out test set and is never used for tuning. |

**Design change from Exercise 9.** The Exercise 9 design (`Deliverables/Agentic_AI/`) proposed a multi-step agent that called tools (`get_work_order`, `view_photo`, `set_triage`, `route_to_team`, `finish`) in a loop of up to 8 steps. During step 2 the team found that one structured request with the photo attached gave the same information in about 2 seconds, with fewer ways to fail. The release keeps the agent's safety ideas (allow-listed outputs via the schema, the severity floor and confidence threshold enforced in code, rules fallback, a saved step-by-step trace), but makes one model call per report.

## 10. Security design

| Threat | Control | Code |
|---|---|---|
| Stolen database reveals passwords | Salted scrypt hashes (`scrypt$salt$hash`), compared in constant time | `server/auth.js` |
| Stolen database reveals sessions | Only the SHA-256 of each session token is stored | `server/auth.js` |
| Cookie theft by script, cross-site requests | `HttpOnly; SameSite=Lax; Path=/`, 7-day expiry checked on the server | `server/auth.js` |
| Username or ID enumeration | Same 401 message for any wrong field; the password hash is always computed (dummy hash for unknown users); Bronco ID compared in constant time | `server/routes.js` `/login` |
| Privilege escalation | Every restricted route has a server-side guard (`requireUser`, `requireStaff`, `requireRole`); the browser hides buttons, but the server decides | `server/routes.js` |
| Report ID probing | Other people's reports and photos return 404, not 403 | `server/routes.js` `canSee` |
| Bad input | All fields validated on the server with the same rules as the browser; JSON body limit 3 MB; photo must be a JPEG data URL of about 1.5 MB or less | `app/js/shared.js`, `server/app.js` |
| XSS | All user text is escaped (`escapeHtml`) before it goes into HTML | `app/js/views.js` |
| Error leakage | Errors become generic JSON messages; details are only logged on the server; `x-powered-by` disabled | `server/app.js` |
| Prompt injection | See [AI design](#9-ai-design) | `server/triage/ai.js`, `queue.js` |
| Exposed AI server | Ollama listens only on the NetBird address; `ufw` blocks port 11434 everywhere else | `scripts/ollama-host-setup.sh` |
| Data in live updates | SSE messages carry only an event type, never report data | `server/events.js` |

Not done (demo limits): HTTPS (needs a certificate and hostname; use a reverse proxy in production), real SSO, rate limiting on sign-in, and a shared published demo password.

## 11. Design decisions

| # | Decision | Alternatives considered | Reason |
|---|---|---|---|
| D-1 | One Node.js server with built-in SQLite | Two services, PostgreSQL, Docker | One command to run; nothing else to install; enough for a campus demo |
| D-2 | Plain HTML/CSS/JS, no framework, no build step | React | The Assignment 2 front end already worked; no tooling for teammates to learn |
| D-3 | Local Ollama with Gemma 3 12B | Paid cloud AI APIs | Free, private, no API key; reads photos; fits a 12 GB GPU |
| D-4 | One structured AI call per report | Multi-step tool-calling agent (Exercise 9) | About 2 s, fewer failure modes, same explainability through saved steps |
| D-5 | Safety floor and threshold in code, after the AI | Trust the AI's severity | A model can be wrong or manipulated; hazards must never be under-rated |
| D-6 | Background triage queue, one at a time | Classify inside the POST request | Reporter gets an instant answer; one GPU; survives restarts |
| D-7 | Server-Sent Events for live updates, with 15 s polling as backup | WebSockets; polling only | One-way updates are all that is needed; works through simple HTTP |
| D-8 | Ranking = 0.85 × AI urgency + waiting time | Severity then age only | Lets the AI order reports within a severity while old reports still rise |
| D-9 | Fake Bronco ID at sign-in | Connect CPP SSO | SSO needs university approval; the ID shows the intended design without real data |
| D-10 | CPP colours, text wordmark, no logo | Use the CPP logo | CPP brand policy requires the President's permission to use the logo |

## 12. Source code map

| Path | Lines | Responsibility |
|---|---|---|
| `server/index.js` | 25 | Entry point: reads settings, opens the database, warms up the AI, starts listening |
| `server/app.js` | 56 | Builds the Express app: JSON body limit, user loading, API router, static files, error handler |
| `server/routes.js` | 358 | Every API endpoint, report JSON shaping, privacy rules, sign-in |
| `server/auth.js` | 109 | Password hashing, sessions and cookies, role guards |
| `server/db.js` | 163 | SQLite connection, migrations 1–4, demo accounts |
| `server/events.js` | 47 | Live updates hub and SSE stream |
| `server/triage/queue.js` | 181 | Background triage worker, `decide()` (safety floor, 80% threshold, routing), saving and history |
| `server/triage/ai.js` | 194 | AI prompt, response schema, answer checks, retry and fallback, steps |
| `server/triage/rules.js` | 137 | Keyword classifier and severity floor |
| `server/triage/briefing.js` | 132 | AI briefing and the plain-summary fallback |
| `server/ai/ollama.js` | 155 | Ollama HTTP client: chat, health check, warm-up, `AiError` |
| `server/ai/settings.js` | 15 | AI on/off switch stored in the database |
| `server/demo/reset.js`, `score.js` | 270 | Load 25 demo reports and print accuracy; score the AI on the calibration set |
| `server/reset.js` | 12 | Empty the database and recreate demo accounts |
| `server/test/*.test.js` | 1,120 | 75 automated tests (see the [Test Case Specification](04_Test_Case_Specification.md)) |
| `app/index.html`, `styles.css` | 583 | Page shell; CPP brand tokens, layout, accessibility styles |
| `app/js/app.js` | 586 | Browser router, forms, live updates, AI badge |
| `app/js/views.js` | 717 | HTML for every page, including the Fix First board and triage panel |
| `app/js/shared.js` | 209 | Rules shared with the server: validation, roles, labels, teams, ranking formula, demo accounts |
| `app/js/api.js`, `reports.js`, `buildings.js` | 251 | API client; drafts, photo resizing and building search; 133 campus locations |
| `scripts/ollama-host-setup.sh`, `ollama-test.sh` | | Set up and test the Ollama host |

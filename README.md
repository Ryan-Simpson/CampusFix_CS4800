# CampusFix · Cal Poly Pomona

> Student project for CS 4800. Not an official Cal Poly Pomona service. It uses CPP's published brand colours and a text wordmark, never the CPP logo, seal or Billy Bronco artwork.

CampusFix is a campus facilities-maintenance triage system for Cal Poly Pomona (CPP). Students, faculty, and staff report a problem with a photo and a short description. A local AI model reads the text and the photo, decides what kind of problem it is and how urgent it is, and routes it to the right maintenance team. Staff see a live **Fix First** board ranked by urgency, and the reporter can track the report until it is fixed.

Final project for **CS 4800 Software Engineering, Fall 2026** (Course Project Option 03, Track A: Campus Facilities Triage System). **Release 1.0.0.**

[![CI](https://github.com/Ryan-Simpson/CampusFix_CS4800/actions/workflows/ci.yml/badge.svg)](https://github.com/Ryan-Simpson/CampusFix_CS4800/actions/workflows/ci.yml)

## Project documentation

The final, as-built documents are in [`docs/`](docs/README.md) (Markdown with diagrams GitHub draws on the page, plus PDF copies in [`docs/pdf/`](docs/pdf/)):

| Document | Owner | Contents |
|---|---|---|
| [Project Charter](docs/01_Project_Charter.md) | PM | Objectives, scope, stakeholders, roles, milestones, risks |
| [Requirements Specification](docs/02_Requirements_Specification.md) | BA | Requirements with status, use cases, activity diagrams, domain model, ER diagram |
| [Technical Design Specification](docs/03_Technical_Design_Specification.md) | DEV | Context and deployment, architecture, components, class and sequence diagrams, API, AI and security design |
| [Test Case Specification](docs/04_Test_Case_Specification.md) | QA | Strategy, test plan, traceability matrix, test cases, results summary, defect log |
| [Build & Deployment](docs/05_Build_and_Deployment.md) | DEV | Install, run, connect the AI, set up the AI host, CI, troubleshooting |
| [Release Notes](docs/06_Release_Notes.md) | PM | Release 1.0.0 features, known issues, history |

![Fix First board](docs/screenshots/05-fix-first-board.png)

## Highlights

- **AI triage from text and photo.** Google's Gemma 3 (12B) runs through [Ollama](https://ollama.com/) on the team's own GPU: free, no API key, and no report leaves our machines.
- **Better than keyword rules.** On our 25 labelled demo reports, the AI got the severity right 84% of the time, against 52% for keyword rules alone. It got both category and severity right 72% of the time, against 40% (`npm run demo-reset` prints these numbers).
- **Fast.** About 2 seconds per report.
- **Safe by design.** Dangerous words (gas, smoke, flooding, water near electrical, and more) always mean Emergency, enforced in code. Reports the AI is unsure about wait for a person. If the AI goes down, keyword rules take over automatically.
- **Live Fix First board** for staff, ranked by AI urgency plus waiting time, with a two-sentence AI briefing on what to handle first.
- **75 automated tests**, all passing (`npm test`), run by GitHub Actions on every push. Zero axe-core WCAG 2.1 AA violations on the main pages.

**Built with:** Node.js and Express, SQLite (built into Node), plain HTML, CSS and JavaScript, Ollama with `gemma3:12b`.

## Running it

You need [Node.js](https://nodejs.org/) 22.13 or newer (it includes the SQLite database CampusFix uses).

```bash
npm install
npm start
```

Then open <http://localhost:3000> and sign in with a demo account (on the sign-in page, one click on an account signs you in):

| Username | Demo Bronco ID | Role | Can do |
|---|---|---|---|
| `alex`, `jordan` | `000000101`, `000000102` | Reporter | Submit reports, see only their own and which team has them |
| `sam` (Plumbing), `eli` (Electrical), `casey` (HVAC), `taylor` (Building & Grounds), `jamie` (Custodial), `quinn` (Safety) | `000000103` to `000000108`, in that order | Technician | See their team's queue, update status and notes |
| `dana` | `000000109` | Dispatcher | See every team's queue and the Needs review tab, change a report's category, severity and team |
| `morgan` | `000000110` | Facilities manager | Same as dispatcher for now |

The password for every demo account is `campusfix`. Campus sign-in (SSO) is not connected.

**Bronco ID (demo only).** To show that not just anyone can file a report, sign-in also asks for the account's 9-digit Bronco ID, standing in for campus single sign-on. The IDs above are made up (they all start with `000000`); never enter or store a real one. The server checks the ID, and a wrong username, password or ID all get the same "Wrong username, password or Bronco ID" answer, so it never says which one was wrong.

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Runs all 75 automated tests: API, keyword rules, AI handling and the Fix First ranking (fresh in-memory database each run, no AI server needed) |
| `npm run dev` | Starts the server and restarts it when server files change |
| `npm run reset-db` | Deletes all reports and recreates the demo accounts (stop the server first) |
| `npm run demo-reset` | Deletes all reports, loads 25 demo reports, and has the AI triage them all fresh (stop the server first). Prints how many the AI and the rules each got right. See `server/demo/LIVE_DEMO.md` for the reports to type live on stage. |
| `npm run ai-score` | Scores the AI against the labelled reports in `server/demo/calibration.json` (needs `OLLAMA_URL`). Use this when changing the AI prompt; never tune against `server/demo/reports.json`, which is the test set. |

### How a report gets to a team

After a report is saved, CampusFix triages it in the background: it picks a category (electrical, plumbing, HVAC, structural, custodial, safety or other), a severity (routine, urgent or emergency) and the team that fixes it.

- **The AI decides** (`server/triage/ai.js`). It reads the description, building, room and photo in one request to our own Ollama server, and answers with a category, severity, confidence, an urgency score (0 to 100), a one-line reason, a line for the priority board, and what it saw in the photo. The reporter's name is never sent.
- **The keyword rules** (`server/triage/rules.js`) also run on every report. Staff see both answers side by side. If the AI is switched off, unreachable, too slow, or answers with junk twice, the rules' answer is used and the report says why.
- Some words always mean Emergency, whatever the AI says: gas, smoke, sparks, flooding, or water near anything electrical. This "severity floor" is enforced in code.
- If the AI is less than 80% sure (or the rules cannot tell), the report waits in the dispatcher's **Needs review** tab.
- Staff can open a report to see the AI's reasoning, each step it took with timings, and its raw answer.
- Dispatchers and managers can change any triage decision. They must give a reason, which is kept in the report's history.
- Reporters see only which team has their report, not the reasoning.

### The Fix First board

Staff land on **Fix First** (`#/fixfirst`): every open report, ranked by what to fix first.

- **Score** = the AI's urgency (0 to 100) × 0.85, plus up to 15 points for time waiting (1.5 per hour). Emergencies never score below an urgency of 75, so the safety rules always win. Reports triaged by the keyword rules use a typical urgency for their severity. The formula is `priorityOf` in `app/js/shared.js`.
- The top three are large cards with bars showing how much of the score came from the AI and how much from waiting. A **How the ranking works** box at the bottom explains it in plain words.
- **Live updates:** the server tells open pages the moment a report arrives or the AI finishes (`GET /api/events`), so a new report appears as "✦ AI is reading…" and then slides into its place.
- **AI briefing** (dispatchers and managers): two sentences from the AI on what to handle first, rewritten a few seconds after the ranking changes (`server/triage/briefing.js`). With the AI off, a plain summary is shown instead and says so.
- On a report's page, staff watch the AI work and then see its steps appear one by one.

### Turning the AI on

The AI runs on the team's GPU PC through Ollama (free, no API key). Point CampusFix at it when you start the server:

```bash
OLLAMA_URL=http://100.81.171.199:11434 npm start
```

On Windows PowerShell:

```powershell
$env:OLLAMA_URL="http://100.81.171.199:11434"; npm start
```

You need NetBird connected to reach that address. Wait for "AI ready" in the terminal (the server loads the model when it starts). Without `OLLAMA_URL`, everything still works on the keyword rules.

Staff see a badge in the header: **✦ AI online** (green), **AI off**, or **Rules only: AI unreachable** (grey). A facilities manager (`morgan`) can click it to switch the AI off and on without a restart; the choice is saved.

### Settings

| Setting | Default | What it does |
|---|---|---|
| `PORT` | 3000 | Port the server listens on |
| `DB_PATH` | `data/campusfix.db` | Database file |
| `OLLAMA_URL` | not set | The Ollama server. Not set = keyword rules only |
| `OLLAMA_MODEL` | `gemma3:12b` | Which model to use (the laptop backup uses `gemma3:4b`) |
| `AI_TIMEOUT_MS` | 20000 | How long to wait for one AI answer before using the rules |

Phones on the same Wi-Fi can open `http://<this-computer's-IP>:3000`.

## Repository layout

| Path | What it is |
|---|---|
| `server/` | **Backend**: Express API, SQLite database, sign-in and role checks. API routes are listed at the top of `server/routes.js`. |
| `app/` | **Browser app**, served by the server. Colours are CPP brand tokens at the top of `app/styles.css` (source: <https://www.cpp.edu/brand/toolkits/design.shtml>); fonts are free stand-ins in `app/fonts/` (OFL licence). `app/js/shared.js` holds the validation rules used by both the browser and the server. [`app/README.md`](app/README.md) describes the earlier browser-only version (Assignment 2). |
| `docs/` | **Final documentation** for release 1.0.0 (see above), screenshots, PDFs, and the scripts that rebuild them. |
| `.github/workflows/` | GitHub Actions: runs `npm test` on every push and pull request. |
| `Deliverables/` | **Earlier class assignments** (business plan, requirements, UML, architecture, test plan, etc.), written before the build. Kept as history; superseded by `docs/`. See [`Deliverables/README.md`](Deliverables/README.md). |
| `submission/` | **Class assignment:** clickable front-end proof of concept with fake data. Open `submission/index.html` in a browser. Not the real application. |
| `planning/` | The agreed final scope plan (`CampusFix_Final_Scope_Plan.pdf`). |
| `scripts/` | Setup and test scripts for the Ollama AI server (`ollama-host-setup.sh`, `ollama-test.sh`). |
| `ClassResources/` | Course materials from the instructor (syllabus, project options, module slides). Reference only. |
| `AGENTS.md`, `CLAUDE.md` | Instructions for AI coding assistants working in this repo. |
| `HANDOFF.md` | Where the project stands, for anyone picking it up on a new machine. |

> **Note:** The documents in `Deliverables/` and `submission/` were written for grading during planning and do not match the final project (for example, the SLA timer and duplicate merging were cut). The documents in `docs/` match release 1.0.0. When anything disagrees with the code, the code is the source of truth.

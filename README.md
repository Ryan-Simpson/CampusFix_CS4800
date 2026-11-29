# CampusFix

CampusFix is a campus facilities-maintenance triage system. Students, faculty, and staff report a problem with a photo and a short description. The system classifies it, catches duplicate reports, routes it to the right maintenance team with an SLA clock, and lets the reporter track it until it is fixed.

Final project for **CS 4800 Software Engineering, Fall 2026** (Course Project Option 03, Track A: Campus Facilities Triage System).

## Running it

You need [Node.js](https://nodejs.org/) 22.13 or newer (it includes the SQLite database CampusFix uses).

```bash
npm install
npm start
```

Then open <http://localhost:3000> and sign in with a demo account:

| Username | Role | Can do |
|---|---|---|
| `alex`, `jordan` | Reporter | Submit reports, see only their own and which team has them |
| `sam` (Plumbing), `eli` (Electrical), `casey` (HVAC), `taylor` (Building & Grounds), `jamie` (Custodial), `quinn` (Safety) | Technician | See their team's queue, update status and notes |
| `dana` | Dispatcher | See every team's queue and the Needs review tab, change a report's category, severity and team |
| `morgan` | Facilities manager | Same as dispatcher for now |

The password for every demo account is `campusfix`. Campus sign-in (SSO) is not connected.

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Runs the API tests (fresh in-memory database each run) |
| `npm run dev` | Starts the server and restarts it when server files change |
| `npm run reset-db` | Deletes all reports and recreates the demo accounts (stop the server first) |

### How a report gets to a team

After a report is saved, CampusFix triages it in the background: it picks a category (electrical, plumbing, HVAC, structural, custodial, safety or other), a severity (routine, urgent or emergency) and the team that fixes it. Right now keyword rules do this (`server/triage/rules.js`). The AI model takes over in the next step, with the rules kept as its fallback.

- Some words always mean Emergency, whatever else the report says: gas, smoke, sparks, flooding, or water near anything electrical. This "severity floor" will apply to the AI's answers too.
- If the rules cannot tell which team should get a report, it waits in the dispatcher's **Needs review** tab.
- Dispatchers and managers can change any triage decision. They must give a reason, which is kept in the report's history.
- Reporters see only which team has their report, not the reasoning.

Settings: `PORT` (default 3000) and `DB_PATH` (default `data/campusfix.db`). Phones on the same Wi-Fi can open `http://<this-computer's-IP>:3000`.

## Repository layout

| Path | What it is |
|---|---|
| `server/` | **Backend**: Express API, SQLite database, sign-in and role checks. API routes are listed at the top of `server/routes.js`. |
| `app/` | **Browser app**, served by the server. `app/js/shared.js` holds the validation rules used by both the browser and the server. [`app/README.md`](app/README.md) describes the earlier browser-only version (Assignment 2). |
| `Deliverables/` | **Class assignments** (business plan, requirements, UML, architecture, test plan, etc.). Background only, not the project spec. See [`Deliverables/README.md`](Deliverables/README.md). |
| `submission/` | **Class assignment:** clickable front-end proof of concept with fake data. Open `submission/index.html` in a browser. Not the real application. |
| `ClassResources/` | Course materials from the instructor (syllabus, project options, module slides). Reference only. |
| `AGENTS.md` | Instructions for AI coding assistants working in this repo. |

> **Note:** The documents in `Deliverables/` and `submission/` were written for grading and may not match the final project. When they disagree with the code, the code is the source of truth.

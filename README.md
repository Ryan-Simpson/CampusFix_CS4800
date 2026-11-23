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
| `alex`, `jordan` | Reporter | Submit reports, see only their own |
| `sam` | Technician | See all reports, update status and notes |
| `dana` | Dispatcher | Same as technician for now |
| `morgan` | Facilities manager | Same as technician for now |

The password for every demo account is `campusfix`. Campus sign-in (SSO) is not connected.

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Runs the API tests (fresh in-memory database each run) |
| `npm run dev` | Starts the server and restarts it when server files change |
| `npm run reset-db` | Deletes all reports and recreates the demo accounts (stop the server first) |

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

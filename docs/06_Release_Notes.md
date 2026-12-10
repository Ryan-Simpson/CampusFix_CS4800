# Release Notes: CampusFix

CS 4800.02 Software Engineering, Fall 2026 · Owner: Project Manager

---

## Release 1.0.0 (final), 9 December 2026

The final release for the CS 4800 presentation. It meets the instructor's demo bar: five reports arrive, four route automatically, and one escalates to a person.

**Demo video:** `CS4800_CampusFixDemoVideo.mp4`, in the top folder of the repository and the submission zip.

### What CampusFix does

- **Report a problem in under a minute.** Pick the building (133 campus locations, searchable), give the room, describe the problem and add a photo. The photo is shrunk in the browser. An unfinished form is kept as a draft.
- **AI triage from text and photo.** Google's Gemma 3 (12B) runs through Ollama on the team's own GPU. It returns a category, severity, urgency score, confidence, a one-line reason and what it saw in the photo, in about 2 seconds. No API key, no cost, and no report leaves team hardware.
- **Safety first, in code.** Gas, smoke, sparks, flooding, water near electrical and other hazard words always mean Emergency, whatever the AI says. Reports the AI is less than 80% sure about go to the dispatcher's **Needs review** tab.
- **Never down because of the AI.** If the AI is off, unreachable, too slow or unreadable, keyword rules take over, and the report says why.
- **Automatic routing** to six teams: Electrical, Plumbing, HVAC, Building & Grounds, Custodial and Safety. Dispatchers and managers can change any decision, with a reason kept in the history.
- **Fix First board** for staff: open reports ranked by AI urgency plus waiting time, with live updates, score bars, a plain-language "How the ranking works" box and a two-sentence AI briefing.
- **Explainable decisions.** Staff see what the AI said next to what the keyword rules said, each step with its timing, the photo note and the raw AI answer.
- **Team queues and status tracking.** Submitted → Acknowledged → In progress → Resolved (resolving needs a note). Reporters follow their own reports and see which team has them.
- **Sign-in and roles.** Reporter, technician, dispatcher and facilities manager, checked on the server for every request. Sign-in needs a fake 9-digit demo Bronco ID as a stand-in for campus SSO.
- **AI on/off switch** for the facilities manager, with no restart needed.
- **Cal Poly Pomona look.** CPP's official colours and free stand-in fonts, with a "not an official CPP service" footer.

### Quality

- **75 automated tests**, all passing; GitHub Actions runs them on every push (Node 22 and 24).
- **AI vs keyword rules** on 25 labelled demo reports: severity right 84% vs 52%; category and severity both right 72% vs 40%.
- **Accessibility:** zero axe-core WCAG 2.1 AA violations on eight main pages, keyboard skip link, reduced-motion support, works on a 390 px phone screen.
- Full results: [Test Case Specification, section 7](04_Test_Case_Specification.md#7-test-results-summary).

### Changes in this release (since the 29 November build)

- **Fixed:** the header no longer wraps "Fix First" onto two lines at 1280 px (DEF-06).
- **Fixed:** with the AI off, the plain-text briefing shortens descriptions at a word boundary instead of mid-word (DEF-07).
- **Fixed:** Fix First cards now pass WCAG 2.5.3 "Label in Name". The link's accessible name is its visible text, with the rank read as "Rank 1" (DEF-05).
- **Added:** final documentation package in `docs/`: project charter, requirements specification (use cases, activity diagrams, domain model, ER diagram), technical design (deployment, architecture, component, class and sequence diagrams), test case specification with traceability matrix and results, build and deployment guide, and these release notes. PDF copies are in `docs/pdf/`.
- **Added:** GitHub Actions CI (`.github/workflows/ci.yml`).
- **Added:** screenshots of the final app in `docs/screenshots/`.
- **Changed:** version set to 1.0.0 in `package.json`; README, HANDOFF and AGENTS updated to point to the final documents.

### Upgrade notes

- No manual steps. Existing databases are upgraded automatically on start (schema migrations 1 to 4).
- To load fresh demo data: stop the server, then `npm run demo-reset`.

### Known issues and limitations

| ID | Issue | Workaround |
|---|---|---|
| DEF-04 | Demo photo `11-projector-screen.jpg` (report CF-1012) is still a grey placeholder | Avoid opening CF-1012 on stage; take the photo on campus |
| DEF-08 | The AI gets 7 of 25 demo reports partly wrong (for example the fountain leak as Structural) | Dispatchers can override; the safety floor is unaffected |
| | **Not included:** SLA timers and escalation, duplicate detection and merging, email or SMS notifications, real campus SSO, HTTPS, search by date or category | Cut in the final scope plan. See the [charter](01_Project_Charter.md#out-of-scope-cut-from-the-original-plan). |
| | Demo accounts share one published password | Demo only; real use needs SSO |

---

## Version history

Only 1.0.0 is a numbered, tagged release. Earlier work is listed by commit.

| Date | Commit | Change |
|---|---|---|
| 9 Dec 2026 | *1.0.0* | Final documentation package, CI, accessibility fix, screenshots |
| 8 Dec 2026 | `4b298c3` | README: accurate feature summary, highlights, Windows start command |
| 29 Nov 2026 | `979ea2d` | Cal Poly Pomona branding, demo Bronco ID at sign-in (migration 4), 24 real licensed demo photos |
| 29 Nov 2026 | `a3fa4ce` | Two-minute stage script in `LIVE_DEMO.md` |
| 29 Nov 2026 | `36383ea` | Step 2c: Fix First board, live updates (SSE), AI briefing, step-by-step reveal; AI severity tuned |
| 29 Nov 2026 | `febc583` | Step 2b: AI triage with `gemma3`, rules fallback, AI on/off switch, `demo-reset` with accuracy report (migration 3) |
| 29 Nov 2026 | `2d3f3bb` | Step 2a: keyword triage, team routing, team queues, dispatcher override (migration 2) |
| 29 Nov 2026 | `3fc598e` | Fix `npm test` on Node 22; Ollama host setup and test scripts |
| 27 Nov 2026 | `13c1027` | HANDOFF.md with project status and team direction |
| 23 Nov 2026 | `04876c3` | Step 1: Node + Express + SQLite backend, sign-in and role checks; browser app switched to the API; final scope plan (package version 0.2.0) |
| 23 Nov 2026 | `67ccf6b` | Exercise 9: agentic AI (Triage Agent) proposal, UML, architecture v2, test cases v2 |
| 12 Nov 2026 | `e4b916a` | Assignment 2: first working version, browser-only with `localStorage` |
| 2 Nov 2026 | `33e8b4a` | Class deliverables (business plan, requirements, UML, architecture, UI spec, test cases) and clickable prototype |

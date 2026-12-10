# Handoff: where CampusFix stands

Context for anyone (human or AI assistant) picking the project up on a new machine. Last updated 9 Dec 2026.

## Status: release 1.0.0 (final)

- The final, as-built documentation is in [`docs/`](docs/README.md): charter, requirements (use cases, activity diagrams, domain and ER models), technical design (deployment, architecture, component, class and sequence diagrams), test case specification (strategy, plan, traceability matrix, cases, results, defect log), build and deployment guide, and release notes. PDFs are in `docs/pdf/`; rebuild them with `cd docs/tools && npm install && npm run pdf`.
- GitHub Actions runs `npm test` on every push (`.github/workflows/ci.yml`).
- Results on 9 Dec 2026: 75/75 automated tests; 22/22 browser system checks; 0 axe violations on 8 pages; clean-clone install passes.
- Still open: the projector-screen demo photo (DEF-04). See the defect log in `docs/04_Test_Case_Specification.md`.
- The SLA timer, duplicate merging and campus SSO were cut (see `docs/01_Project_Charter.md`). Build-order steps 3 and 4 below were not done.
- When the code changes, update the matching document in `docs/` in the same commit.

## Where things are

| | |
|---|---|
| Working app | `app/` (vanilla JS front end) + `server/` (Node + Express, built-in `node:sqlite`). `npm install && npm start` opens <http://localhost:3000>. `npm test` runs the API tests. Demo logins: `alex`, `jordan` (reporters), `sam` (technician), `dana` (dispatcher), `morgan` (manager). Password: `campusfix`, plus a fake demo Bronco ID per account (listed in README; the demo buttons fill it in, one click still signs in). |
| Agreed scope | `planning/CampusFix_Final_Scope_Plan.pdf`. One Node + SQLite server, free local AI through Ollama, keyword rules as fallback. No Docker, no React, no paid AI APIs. Instructor's demo bar: five reports arrive, four route automatically, one escalates. |
| Class deliverables | `Deliverables/` is coursework, not a spec (see `AGENTS.md`). The latest is Exercise 9 in `Deliverables/Agentic_AI/` (submitted as `Exercise_09_CampusFix_Agentic_AI.pdf`): a proposed "Triage Agent", its UML, architecture v2 and test cases v2. Treat it as a design idea, not a requirement. |

## AI setup

- Ollama runs on the team's home Ubuntu GPU PC (12 GB VRAM, `gemma3:12b` plus `nomic-embed-text` for similarity) and is reached over NetBird. The laptop is the backup, running `gemma3:4b` locally.
- The server should read the model address from an `OLLAMA_URL` setting, so switching machines is one change. Ollama has no password: keep it on the NetBird address or localhost only.
- Ollama models produce text and JSON, not images. Any "AI visual" is something the app draws (a chart, board or map) from the AI's output.

## Changes from 29 Nov 2026 (merged into `main`)

- **Cal Poly Pomona look.** Named "CampusFix · Cal Poly Pomona". Colours are CPP's official palette from <https://www.cpp.edu/brand/toolkits/design.shtml> (CPP Green `#005030`, CPP Gold `#FFB81C`, Eggshell `#F2EEE8`, Black `#121212`), all as tokens at the top of `app/styles.css`. CPP's fonts (Transducer CPP, Usual) are not free, so we use Archivo Expanded and Inter (Google Fonts, OFL), served from `app/fonts/`. Text contrast checked to WCAG AA. No CPP logo, seal or Billy Bronco: CPP policy 1.7 says the logo needs the President's advance permission, so it is a text wordmark plus a footer line "Student project for CS 4800. Not an official Cal Poly Pomona service."
- **Fake Bronco ID at sign-in** (demo only, a stand-in for campus SSO). Migration 4 adds `users.bronco_id`; the server checks it; wrong username, password or ID all get the same message and take about the same time. Not part of the stage script.
- **Real demo photos.** 24 of the 25 demo report photos are real, freely licensed photos (credits in `server/demo/photos/CREDITS.md`), plus `live-escalator.jpg`, `live-hallway.jpg` and `live-photo-only.jpg` for the stage reports. **`11-projector-screen.jpg` is still a placeholder: take it on campus** (a ceiling screen stuck rolled up).
- **AI accuracy with the real photos** (`npm run demo-reset`, gemma3:12b): both right 18/25 (72%), severity 21/25 (84%). With the placeholders it was 19/25 (76%) and 22/25 (88%). The photos changed two answers: the cracked window (CF-1002) went from Routine to Urgent (now wrong), and the fountain (CF-1015) went from Safety to Structural (wrong both times; expected Plumbing). Stage reports A and B still give the expected answers.
- **Next:** take the projector-screen photo; decide whether the cracked-window photo (a big crack) should stay.

## Build order (from the scope plan)

1. Backend skeleton: server, database, logins, role checks. **Done.**
2. AI classification (category + severity from text and photo), routing to teams, team queues, dispatcher override. **Done** (plus the Fix First board).
3. SLA clock: per-severity targets, a 30 s escalation timer, demo mode that shrinks targets to minutes. **Cut** (unclear reports escalate to Needs review instead; waiting time raises the Fix First score).
4. Duplicate detection and the manager dashboard. **Duplicates cut**; the Fix First board is the dashboard.
5. Hardening: labeled sample set, AI-vs-rules accuracy, tests, CI, accessibility re-check, scripted demo. **Done.**

## Team direction (Nov 2026)

The final submission is a **live presentation**, so visuals and a smooth demo matter more than internals.

- Target product: today's demo flow, plus AI severity classification, plus an AI-driven **"what to fix first"** view for staff (for example a priority board or campus map highlighting the most urgent issues).
- The team is collecting visual ideas (layouts, colors, example apps). Once a look is agreed, build it and push quickly.
- Teammates are new to this. Keep explanations plain and setup steps short.

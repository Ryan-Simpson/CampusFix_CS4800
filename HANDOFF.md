# Handoff: where CampusFix stands

Context for anyone (human or AI assistant) picking the project up on a new machine. Last updated 27 Nov 2026.

## Where things are

| | |
|---|---|
| Working app | `app/` (vanilla JS front end) + `server/` (Node + Express, built-in `node:sqlite`). `npm install && npm start` opens <http://localhost:3000>. `npm test` runs the API tests. Demo logins: `alex`, `jordan` (reporters), `sam` (technician), `dana` (dispatcher), `morgan` (manager). Password: `campusfix`. |
| Agreed scope | `planning/CampusFix_Final_Scope_Plan.pdf`. One Node + SQLite server, free local AI through Ollama, keyword rules as fallback. No Docker, no React, no paid AI APIs. Instructor's demo bar: five reports arrive, four route automatically, one escalates. |
| Class deliverables | `Deliverables/` is coursework, not a spec (see `AGENTS.md`). The latest is Exercise 9 in `Deliverables/Agentic_AI/` (submitted as `Exercise_09_CampusFix_Agentic_AI.pdf`): a proposed "Triage Agent", its UML, architecture v2 and test cases v2. Treat it as a design idea, not a requirement. |

## AI setup

- Ollama runs on the team's home Ubuntu GPU PC (12 GB VRAM, `gemma3:12b` plus `nomic-embed-text` for similarity) and is reached over NetBird. The laptop is the backup, running `gemma3:4b` locally.
- The server should read the model address from an `OLLAMA_URL` setting, so switching machines is one change. Ollama has no password: keep it on the NetBird address or localhost only.
- Ollama models produce text and JSON, not images. Any "AI visual" is something the app draws (a chart, board or map) from the AI's output.

## Build order (from the scope plan)

1. Backend skeleton: server, database, logins, role checks. **Done.**
2. AI classification (category + severity from text and photo), routing to teams, team queues, dispatcher override.
3. SLA clock: per-severity targets, a 30 s escalation timer, demo mode that shrinks targets to minutes.
4. Duplicate detection and the manager dashboard.
5. Hardening: labeled sample set, AI-vs-rules accuracy, tests, CI, accessibility re-check, scripted demo.

## Team direction (Nov 2026)

The final submission is a **live presentation**, so visuals and a smooth demo matter more than internals.

- Target product: today's demo flow, plus AI severity classification, plus an AI-driven **"what to fix first"** view for staff (for example a priority board or campus map highlighting the most urgent issues).
- The team is collecting visual ideas (layouts, colors, example apps). Once a look is agreed, build it and push quickly.
- Teammates are new to this. Keep explanations plain and setup steps short.

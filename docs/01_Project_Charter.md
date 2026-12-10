# Project Charter: CampusFix

**Campus Facilities Triage System for Cal Poly Pomona**
CS 4800.02 Software Engineering, Fall 2026 · Course Project Option 03, Track A
Owner: Project Manager · Version 1.0 (final, matches release 1.0.0) · 9 December 2026

> Student project for CS 4800. Not an official Cal Poly Pomona service.

---

## 1. Problem statement

When something breaks on campus (a leaking pipe, a dead light, a smell of gas), the people who notice it are students, faculty and staff, not the facilities department. Today they have to find the right phone number or email, describe the problem without a shared vocabulary, and then hear nothing back. Facilities staff receive reports of uneven quality, sort them by hand, and cannot easily see which of many open problems is the most dangerous.

## 2. Objectives

CampusFix lets anyone on campus report a maintenance problem in under a minute, and gets that report to the right team, ranked by how urgent it really is, without a person having to sort it first.

| # | Objective | Measure of success | Result at release 1.0.0 |
|---|---|---|---|
| O-1 | A reporter can submit a problem with a photo and a description, then track it to closure. | End-to-end flow works for every reporter account; reporters see only their own reports. | Met: automated test `full workflow` (TC-09) |
| O-2 | Every report is classified (category and severity) and routed to a team automatically. | Instructor's demo: five reports arrive, four route automatically, one escalates. | Met: low-confidence or unclear reports escalate to the dispatcher's **Needs review** tab (TC-14, TC-15, TC-29) |
| O-3 | The AI must be measurably better than simple keyword rules. | Accuracy on the team's 25 labelled demo reports, AI vs rules. | Met: severity 84% vs 52%; category and severity both right 72% vs 40% |
| O-4 | Dangerous problems can never be under-rated, whatever the AI says. | Safety words (gas, smoke, sparks, flooding, water near electrical) always give Emergency. | Met: enforced in code, covered by tests TC-12, TC-13 and TC-19 |
| O-5 | Staff can see at a glance what to fix first. | A ranked live board with an explanation of the ranking. | Met: **Fix First** board with live updates and an AI briefing |
| O-6 | The app keeps working when the AI is down. | Reports are still triaged with the AI unreachable or switched off. | Met: keyword-rules fallback (TC-17, TC-18) |
| O-7 | No ongoing cost and no report data sent to outside companies. | No paid API, no API key; the AI runs on hardware the team controls. | Met: Gemma 3 12B through Ollama on the team's GPU PC |

## 3. Rationale

- **Every student is a domain expert.** Everyone on campus has reported (or failed to report) a broken thing, so requirements could be gathered from real experience. This is the reason the course gives for Option 03.
- **The course theme** combines artificial intelligence (analysis and insight) with a database. CampusFix uses a vision-language model to read the report text *and* the photo, and SQLite to keep the work orders and their full history.
- **Safety value.** A report like "the hallway smells like rotten eggs" contains no obvious keyword, but it describes a possible gas leak. Ranking it first can matter.

## 4. Scope

### In scope (delivered in 1.0.0)

- Sign-in with demo accounts for four roles (reporter, technician, dispatcher, facilities manager), each with a fake 9-digit demo Bronco ID standing in for campus single sign-on.
- Report submission with a building, room, description and one photo; reporter's list and status tracking.
- AI triage of each report (category, severity, urgency score, confidence, reason, photo note) through a local Ollama model, with keyword rules as fallback and a code-enforced safety floor.
- Automatic routing to one of six teams; dispatcher **Needs review** tab for unclear reports; dispatcher and manager override with a required reason.
- Team queues for technicians; status updates (Submitted, Acknowledged, In progress, Resolved) with notes.
- Append-only audit history for every report.
- **Fix First** board ranked by AI urgency plus waiting time, live updates, AI briefing, and an AI on/off switch for managers.
- Automated test suite and a demo data set with an accuracy report.

### Out of scope (cut from the original plan)

These were in the Sprint 1 requirements but were cut in the final scope plan (`planning/CampusFix_Final_Scope_Plan.pdf`) so the essential demo could be finished well:

| Cut item | Why | What covers part of the need instead |
|---|---|---|
| SLA targets and timer-based escalation (FR-11, FR-12) | Time; the demo bar can be met by escalating unclear reports to a person | Waiting time raises a report's Fix First score (up to 15 points), so old reports rise; unsure reports escalate to **Needs review** |
| Duplicate detection and merging (FR-5, FR-14) | Time; needs a second (embedding) model and a merge UI | Demo data includes a near-duplicate pair (CF-1002, CF-1003) for future work |
| Real campus SSO | Needs university IT approval | Demo accounts with a password and a fake Bronco ID |
| Email or SMS notifications | Needs an outside mail service | Live in-app updates |
| Separate services, Docker, React, cloud hosting | Too much infrastructure for a class team | One Node.js server with a built-in SQLite database |
| Load testing (200 users), 99% uptime | No production deployment | Single-server demo deployment |

## 5. Stakeholders

| Stakeholder | Interest | Involvement |
|---|---|---|
| Reporters (students, faculty, staff) | Quick reporting; knowing it was handled | Primary users; requirements from team members' own experience |
| Maintenance technicians | A clear queue for their team | Users of team queues and status updates |
| Facilities dispatcher | Correct routing; fewer reports to sort by hand | Reviews unclear reports; corrects the AI |
| Facilities manager | Knowing what is most urgent across campus | Uses the Fix First board; controls the AI switch |
| Course instructor (Prof. Hussain Zaidi) | Sponsor and evaluator | Sets the brief and the demo bar; signs off the final demo |
| Project team (Ryan Simpson, George Albasha, Arturo Torres) | Delivering a working, demonstrable system | Builds and documents CampusFix |
| Cal Poly Pomona brand office | Correct use of CPP identity | Brand policy followed: official colours only, no logo, seal or mascot, disclaimer in the footer |

## 6. Roles and responsibilities

The team has three members and uses the course's four-role structure, with George Albasha and Arturo Torres sharing the analyst role.

| Role | Member | Responsibilities | Owns these documents |
|---|---|---|---|
| Project Manager (PM) | George Albasha | Plan, schedule, scope decisions, status, risk register | This charter, release notes |
| Business / Systems Analyst (BA) | George Albasha, Arturo Torres | Requirements, use cases, activity diagrams, domain model | [Requirements Specification](02_Requirements_Specification.md) |
| Developer (DEV) | Ryan Simpson | Architecture, design, implementation, deployment | [Technical Design Specification](03_Technical_Design_Specification.md), [Build & Deployment](05_Build_and_Deployment.md) |
| Quality Assurance (QA) | Arturo Torres | Test strategy, test plan, test execution, defect log | [Test Case Specification](04_Test_Case_Specification.md) |

**Decision making.** The PM decides on scope and schedule after hearing the team. When the code and an older class document disagree, the code wins (see `AGENTS.md`).

## 7. Direction and constraints

- **Technology:** Node.js 22.13+ with Express 5 and the SQLite database built into Node; plain HTML, CSS and JavaScript in the browser (no framework, no build step); Ollama serving Google's Gemma 3 (12B) for the AI.
- **Cost:** no paid services or API keys.
- **Privacy:** the reporter's name is never sent to the AI; the AI server is reachable only over the team's private NetBird network.
- **Branding:** Cal Poly Pomona colours only, with a text wordmark and a "not an official service" disclaimer.
- **Hardware:** the AI runs on the team's Ubuntu PC (RTX 5070, 12 GB VRAM), with a laptop running `gemma3:4b` as backup.

## 8. Milestones (actual dates from the repository history)

| Date | Milestone |
|---|---|
| 2 Nov 2026 | Repository created; class deliverables (business plan, requirements, UML, architecture, UI spec, test cases) |
| 12 Nov 2026 | Assignment 2: first working browser-only version (`app/`) |
| 18 Nov 2026 | Final scope plan agreed (`planning/CampusFix_Final_Scope_Plan.pdf`) |
| 23 Nov 2026 | Step 1: Node + Express + SQLite backend, sign-in and role checks; Exercise 9 (agentic AI design) |
| 29 Nov 2026 | Step 2a: keyword triage, routing, team queues, dispatcher override |
| 29 Nov 2026 | Step 2b: AI triage with Gemma 3, rules fallback, AI switch, demo data |
| 29 Nov 2026 | Step 2c: Fix First board, live updates, AI briefing; CPP branding, demo Bronco ID, licensed demo photos |
| 9 Dec 2026 | Release 1.0.0: final documentation package, CI, final demo video |

## 9. Risks

| Risk | Likelihood | Impact | Mitigation | Status |
|---|---|---|---|---|
| AI server unreachable on demo day (PC off, NetBird down) | Medium | High | Keyword-rules fallback; laptop backup with `gemma3:4b`; AI badge shows the state | Mitigated |
| AI rates a dangerous problem too low | Medium | High | Code-enforced safety floor; low confidence goes to a person | Mitigated |
| Prompt injection in report text | Low | Medium | Report text wrapped in `<report>` tags and treated as data; tags in user text stripped; safety floor applies after the AI | Mitigated |
| Scope too large for the team | High | High | Final scope plan cut SLA, duplicates, SSO and infrastructure | Mitigated |
| First AI request slow (model load ~46 s) | High | Medium | Server warms the model up at start; reports wait for warm-up | Mitigated |
| Misuse of CPP brand | Low | Medium | Colours only, no logo, disclaimer | Mitigated |

## 10. Sign-off

| Name | Role | Signature | Date |
|---|---|---|---|
| George Albasha | Project Manager, Business / Systems Analyst | | |
| Ryan Simpson | Developer | | |
| Arturo Torres | Business / Systems Analyst, Quality Assurance | | |
| Prof. Hussain Zaidi | Sponsor / Instructor | | |

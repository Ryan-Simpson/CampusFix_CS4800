# LLM Prompt: Propose an Agentic AI Feature for CampusFix

**CS 4800.02 · Software Engineering · Fall 2026**

This file records the prompt and the source documents given to the LLM that proposed the Agentic AI feature (`09_Agentic_AI_Feature_Proposal.md`). It follows Module 6's spec-driven prompting guidance: give the model the whole specification set, state the constraints, and fix the output format.

## Run record

| Item | Value |
|---|---|
| Date | 18 Nov 2026 |
| LLM used | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code, with read access to the whole repository |
| Planned LLM (not reachable that day) | Ollama on the team's home GPU PC (`gemma3:12b`) over NetBird. NetBird was logged out, so the prompt could not be sent there. `run_prompt_with_ollama.mjs` re-sends the same prompt and sources once the endpoint is back. |
| Output | `09_Agentic_AI_Feature_Proposal.md`, reviewed and accepted by the team, then used as the input for the UML, architecture and test documents in this folder |

## Source documents provided

All documents were provided in full, as text. PDFs were converted with `pdftotext -layout`.

| # | Document | Why it is relevant |
|---|---|---|
| 1 | `README.md`, `AGENTS.md` | What the repository is and which documents are authoritative |
| 2 | `ClassResources/CS4800-02-Fall-2026-Course-Project-Options.pdf` (Option 03 / 07) | The brief and the demo criterion: five reports, four route automatically, one escalates |
| 3 | `ClassResources/CS4800-02-Fall-2026-Module-5-Design-Architecture.pdf`, section XII | Course definition of an agent (a loop, not a longer prompt), the five workflow patterns, MCP, and the required exits: step limit, cost ceiling, stop condition, human gate |
| 4 | `ClassResources/CS4800-02-Fall-2026-Module-6-AI-Assisted-Implementation.pdf` | Describe / Plan / Execute / Review loop and review gates |
| 5 | `Deliverables/01_Business_Plan.md` | Product concept, the two team modules, value proposition |
| 6 | `Deliverables/02_Task_List_Sprint_Plan.md` | Backlog task IDs (A-x, B-x, QA-x) for traceability |
| 7 | `Deliverables/03_Requirements.md` | FR-1 to FR-18 and NFR-1 to NFR-12 |
| 8 | `Deliverables/04_UML_Diagrams.md` | Actors, use cases UC-01 to UC-14, activity diagrams |
| 9 | `Deliverables/05_Architecture_Specification.md` | Version 1 architecture |
| 10 | `Deliverables/08_Test_Case_Specification_Traceability_Matrix.pdf` | FE-01 to FE-07, BE-01 to BE-07, use-case IDs |
| 11 | `planning/CampusFix_Final_Scope_Plan.pdf` | Agreed realistic scope: one Node + Express + SQLite server, free local models in Ollama, keyword fallback |
| 12 | `app/README.md`, `app/js/reports.js` | What the working app does today, and its report data model |

## Prompt

```text
You are a senior software architect helping a CS 4800 Software Engineering team
extend their semester project, CampusFix (a campus facilities triage system).

TASK
Propose ONE new feature that uses Agentic AI, as defined in the attached Module 5
slides: a language model runs in a loop, chooses its own next step and tool,
observes the result, and stops on a stop condition. Do not propose a plain
single-call classifier or a fixed pipeline; those already exist in the plan.

CONSTRAINTS
1. Fit the agreed final scope (attached plan): one Node + Express + SQLite server,
   vanilla-JS front end, free local models served by Ollama (gemma3:12b on the
   home GPU PC, gemma3:4b on the laptop). No paid AI APIs, no Docker, no React.
2. Must support, not replace, the instructor's demo: five reports arrive, four
   route automatically, one escalates.
3. Must keep the two team modules (Team A Intelligence, Team B Work-Order Platform).
4. Must include the course's required agent exits: a step limit, a time/cost
   ceiling, a stop condition, and a human gate before anything irreversible.
5. Must degrade safely: if the model is down or misbehaves, the app still works.
6. Treat report text and photos as untrusted data (prompt injection).
7. Must be buildable by a 2-3 person team in the remaining weeks of the term.

SOURCE DOCUMENTS
<<the 12 documents listed above, each wrapped in
  <document path="..."> ... </document> tags>>

OUTPUT FORMAT (Markdown)
1. Feature name and one-sentence premise.
2. Problem it solves, citing the business plan and requirements.
3. Why an agent and not a workflow (use the Module 5 rule: use an agent only
   when the steps cannot be known in advance).
4. How it works: the goal(s), the loop, the tools (name, purpose, risk tier),
   the guardrails and exits, and the fallback.
5. User-visible changes per actor.
6. New functional requirements (continue from FR-19) and new non-functional
   requirements (continue from NFR-13), each with a measurable verification
   criterion, in the same style as 03_Requirements.md.
7. New use cases (continue from UC-15) with actor and traced requirements.
8. Risks and mitigations.
9. Build plan mapped onto the final-scope build order, with task IDs.
10. Alternatives considered and why they were not chosen.
Be concrete. Name real tools, real table names and real numbers.
```

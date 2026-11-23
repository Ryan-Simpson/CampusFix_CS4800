---
geometry: margin=1in
---

# UML Diagrams — Agentic AI Features
### Campus Facilities Triage System — Option 03, Track A
**CS 4800.02 · Software Engineering · Fall 2026**

Source documents: `09_Agentic_AI_Feature_Proposal.md` (FR-19 to FR-27, UC-15 to UC-22) and `04_UML_Diagrams.md` (actors, UC-01 to UC-14). This document adds one Use Case diagram and three Activity diagrams for the Agentic AI features. It extends the original UML rather than replacing it: UC-01 to UC-14 are unchanged, and the ones the agent touches are drawn in grey for context.

---

## 1. Use Case Diagram

![Use Case Diagram — Agentic AI Features](assets/agentic_use_case_diagram.pdf)

### 1.1 Actors

| Actor | Type | Role |
|---|---|---|
| Reporter | Human, primary | Submits a report. Now sometimes answers one clarifying question from the agent |
| Facilities Dispatcher | Human, primary | Approves, edits or rejects agent proposals (the human gate). Reads agent traces |
| Facilities Manager | Human, primary | Sets the agent autonomy level and confidence threshold. Reads agent traces |
| Triage Agent | System («agent»), secondary | Investigates each new report in a bounded loop and routes it or hands it off (FR-19 to FR-21) |
| SLA Watch Agent | System («agent»), secondary | Investigates work orders at 75% of their SLA and recommends an action (FR-24) |
| Work-Order Platform | System, secondary | Runs the rules fallback when the model fails (FR-26) |

The two agents are drawn as system actors, the same convention `04_UML_Diagrams.md` used for the Intelligence Module: they act on behalf of the system and the rest of the system depends on them as black boxes. They are one agent runtime with two goals, but they have different triggers and different tools, so they are shown separately. The Maintenance Technician has no new use case (they only see a one-line agent summary in the existing queue), so the actor is left out of this diagram.

### 1.2 Use Cases and Requirement Traceability

| ID | Use Case | Primary Actor | Traces to | Brief description |
|---|---|---|---|---|
| UC-15 | Run Agentic Triage | Triage Agent | FR-19, FR-21 | Loop of up to 8 tool calls in 90 s: look at the photo, check duplicates and room history, classify, route or hand off |
| UC-16 | Ask Clarifying Question | Triage Agent | FR-20 | At most one plain-language question per report when information is missing |
| UC-17 | Answer Clarifying Question | Reporter | FR-20 | Reporter answers on the report page. No answer in 30 minutes means the agent continues without it |
| UC-18 | Review Agent Proposal | Facilities Dispatcher | FR-22, FR-23 | Approve, edit or reject a gated action. A rejection needs a reason |
| UC-19 | Watch SLA Risk and Recommend Action | SLA Watch Agent | FR-24 | At 75% of the SLA target, investigate activity and team load. End "on track" or with a proposal |
| UC-20 | View Agent Trace | Dispatcher, Facilities Manager | FR-25 | Step-by-step record of a run: tool calls, results, model, prompt version, outcome |
| UC-21 | Fall Back to Rule-Based Triage | Work-Order Platform | FR-26 | Keyword rules triage the report when the model is down or misbehaves |
| UC-22 | Configure Agent Autonomy | Facilities Manager | FR-27 | Off / Suggest only / Auto-apply, and the confidence threshold |

### 1.3 Relationship Notes

- **UC-01 «include» UC-15.** Every submitted report starts an agent run. This takes the place of the fixed chain in the original diagram (Classify, then Detect Duplicate, then Route).
- **UC-15 «include» UC-04 and UC-07.** Every run classifies and routes, whether the agent does it or hands it to a dispatcher. The agent does this through its `set_triage` and `route_to_team` tools.
- **UC-05, UC-16 and UC-21 «extend» UC-15.** These happen only under a condition: a possible duplicate in the same building, missing information, or a model failure. Which ones happen is the agent's choice at run time, which is why the feature is an agent and not a workflow.
- **UC-17 «answers» UC-16.** A stereotyped dependency: the reporter's answer resumes the paused agent run.
- **UC-18 «extend» UC-15 and UC-19.** Review only happens when an agent proposes a gated action (merge, reassignment of in-progress work, early escalation, lowering severity) or a low-risk action below the confidence threshold. Approving a merge proposal carries out the existing UC-12 (Confirm & Merge Duplicate).
- **UC-19 «extend» UC-11.** SLA tracking triggers the watch at 75% of the target. UC-11 still escalates at the deadline whatever the agent concluded.

---

## 2. Activity Diagram AD-1 — Agentic Triage Loop

This diagram shows one Triage Agent run from submission to the team queue. The lanes separate what the **LLM decides** (Triage Agent lane) from what **code enforces** (Policy Engine & Tools lane). This split is the main safety property of the design: the model proposes the next step, and code decides whether that step is allowed.

![Activity Diagram — Agentic Triage Loop](assets/agentic_activity_triage_loop.pdf)

**Walkthrough:**

1. The Reporter submits a report. The Work-Order Platform saves it and returns 201 straight away, so submission speed is not affected by the agent (NFR-13). It then starts an agent run with a budget of 8 tool calls and 90 seconds.
2. **If the model is unreachable**, the rules fallback triages the report and labels it "Triaged by rules" (UC-21). The run is still saved.
3. Otherwise the agent builds its context: the goal, the work order without reporter PII, the tool list and the policy.
4. **The loop.** Each pass first checks the budget (connector A returns here). **If the budget is used up**, the run stops and is handed off (connector B). If not, the LLM returns its next action as JSON. Invalid JSON is retried once, and a second failure falls back to rules.
5. The action is one of three kinds:
   - **`ask_reporter`**: the question appears on the reporter's page. The run resumes on the answer or after 30 minutes (UC-16, UC-17).
   - **A tool call**: the policy engine checks the allow-list and argument schema, then routes by risk tier. Read-only tools run and return a result. Gated tools only create a pending proposal. Low-risk writes are applied, and written to history as "by Triage Agent", only if autonomy is *Auto-apply* and confidence is at least 0.80. Otherwise they become suggestions. Every result is fed back to the agent (observe, then connector A).
   - **`finish`**: the platform saves the trace and finalizes the work order.
6. **If a proposal or hand-off is pending**, the dispatcher reviews it (AD-2). Either way the work order ends in the team queue with its SLA clock running, and the reporter sees the team and status.

---

## 3. Activity Diagram AD-2 — Review Agent Proposal (the Human Gate)

The course's agent guidance requires "a human gate before anything irreversible." This diagram is that gate.

![Activity Diagram — Review Agent Proposal](assets/agentic_activity_proposal_review.pdf)

**Walkthrough:**

1. The Dispatcher opens the Agent proposals inbox. The platform lists pending proposals with emergencies first, then oldest first.
2. The Dispatcher opens one proposal: the suggested action, the agent's written reason, the evidence (for example both photos and the similarity score), and a link to the full trace (UC-20).
3. **Approve** or **edit** (change the category, severity or team first). Both paths meet at a merge node.
4. The platform checks that the work order **has not changed since the proposal was made**. This stops a stale proposal from overwriting newer human work. If it has changed, the proposal is marked stale and the dispatcher re-checks the work order.
5. If it is unchanged, the platform carries out the action (a merge uses the existing UC-12 logic), writes history recording both the agent as proposer and the dispatcher as approver or editor, and the reporter and technician see the result.
6. **Reject** requires a reason. The work order is left unchanged, and the reason is saved to the evaluation set so the team can see where the agent goes wrong (NFR-17).

---

## 4. Activity Diagram AD-3 — SLA Watch Agent

This diagram shows the second agent goal and how it runs alongside the existing SLA escalation (UC-11) without replacing it.

![Activity Diagram — SLA Watch Agent](assets/agentic_activity_sla_watch.pdf)

**Walkthrough:**

1. Every 30 seconds the SLA scheduler checks each open work order.
2. **If the deadline has passed**, it escalates exactly as before (UC-11, FR-12): status Escalated, priority raised, supervisor notified. This path does not depend on the agent.
3. **If the work order is at 75% of its target and has not been watched yet**, the platform starts an SLA Watch run with the same budget as triage. Otherwise the scheduler waits for the next tick.
4. The agent loops over read-only tools: `get_activity` (status changes and notes), `get_team_load` (open count, technicians on shift) and `get_location_history`.
5. When it finishes:
   - **On track** (for example, a technician acknowledged it and left a note 10 minutes ago): it adds an internal note and the run ends.
   - **At risk**: it calls `propose_reassign` or `propose_escalation`. Both are gated, so a dispatcher or supervisor reviews them through AD-2.
6. Every run is saved as a trace (UC-20).

**Demo fit.** In the five-report demo, the report left unacknowledged gets an SLA Watch warning at 75% of its (demo-mode) target, then escalates at the deadline. The audience sees the agent's early warning and the deterministic escalation one after the other.

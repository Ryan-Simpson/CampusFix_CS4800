# Agentic AI Feature — CampusFix Triage Agent

Class assignment: add an Agentic AI feature to CampusFix, propose it with an LLM given the source documents, then produce the UML, architecture and test updates. Like the rest of `Deliverables/`, this is coursework, not a binding spec (see `../../AGENTS.md`). The original deliverables (`04`, `05`, `08`) are left unchanged. The updated versions are here.

| File | What it is |
|---|---|
| `00_LLM_Prompt.md` | The prompt, the 12 source documents given to the LLM, and the run record |
| `run_prompt_with_ollama.mjs` | Re-sends the same prompt and sources to the team's Ollama server |
| `09_Agentic_AI_Feature_Proposal.md` / `.pdf` | The LLM's proposal: Triage Agent + SLA Watch, FR-19 to FR-27, NFR-13 to NFR-18, UC-15 to UC-22 |
| `10_UML_Agentic_AI.md` / `.pdf` | New Use Case diagram and three Activity diagrams (triage loop, human gate, SLA watch) |
| `05_Architecture_Specification_v2.md` / `.pdf` | Updated technical design and architecture, including the agent loop, tools, policy, data model, API and new diagram |
| `08_Test_Case_Specification_v2.md` / `.pdf` | Updated QA test cases: FE-08 to FE-13, BE-08 to BE-18, EV-01 to EV-03, and traceability matrices |
| `make_diagrams.py` | Draws every diagram in `assets/` (matplotlib, same as the original diagrams) |
| `assets/` | Diagram PDFs (used by the documents) and PNGs (for quick viewing) |

Rebuild:

```bash
python Deliverables/Agentic_AI/make_diagrams.py
cd Deliverables/Agentic_AI && for f in 05_*.md 08_*.md 09_*.md 10_*.md; do pandoc "$f" -o "${f%.md}.pdf" --pdf-engine=xelatex -H pdf_header.tex -V mainfont="Segoe UI" -V monofont=Consolas; done
```

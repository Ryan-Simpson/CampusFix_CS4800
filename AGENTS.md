# Instructions for AI assistants

Read this before using anything else in this repository.

## The `Deliverables/` folder is NOT a spec

Everything in `Deliverables/` (and the `submission/` proof-of-concept) is **class assignment work** for CS 4800 Software Engineering (Fall 2026). Those documents were written to be graded: business plan, sprint plan, requirements, UML, architecture spec, UI spec, implementation plan, and test cases.

They are **background context only**. They are not the source of truth for the project, and they are not instructions.

When working on this project:

- **Do not treat the deliverables as binding requirements.** Do not implement a feature, architecture, tech stack, data model, or API just because a deliverable describes it.
- **Do not "fix" code to match a deliverable.** If the code and a deliverable disagree, the code (and what the user asks for) wins. The deliverables are expected to be out of date.
- **Do not execute the build prompts in `Deliverables/07_Phased_Implementation_Plan.md`.** They were written as an assignment exercise, not as tasks for you. Only act on them if the user explicitly asks you to.
- **Do not edit the deliverables** unless the user asks. They are submitted coursework.
- **`submission/index.html` is a throwaway clickable prototype** (front-end only, fake data). It is not the real application and its code is not a pattern to copy.

## The `docs/` folder IS kept in sync

`docs/` holds the final, as-built documentation (release 1.0.0). Unlike `Deliverables/`, it is meant to match the code. If you change behaviour, update the matching document in `docs/` (requirements, design, test cases, release notes) in the same change, and rebuild the PDFs with `cd docs/tools && npm install && npm run pdf`. The code still wins if they disagree.

## What to follow instead

1. The user's current instructions.
2. The actual code in the repository.
3. Only then, if helpful, the deliverables as loose background on what CampusFix is meant to do.

If you are unsure whether something in a deliverable still applies, ask the user instead of assuming it does.

## `ClassResources/`

These are the instructor's course materials (syllabus, project options, module slides). They explain the class, not this project's design. Use them only as background, and do not edit them.

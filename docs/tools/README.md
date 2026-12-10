# Documentation tools

Not part of the app. Two jobs:

| Command (run in this folder) | What it does | Needs |
|---|---|---|
| `npm install` | Installs mermaid and axe-core here only | Node 22.13+ |
| `npm run pdf` | Rebuilds `../pdf/*.pdf` from `../0*.md`, drawing every Mermaid diagram; fails if any diagram has an error | pandoc, Microsoft Edge |
| `npm run system-test` | Browser system test (TC-29, TC-34 to TC-36, TC-38): drives the real UI in headless Edge as reporter, manager, technician and dispatcher; runs axe-core; saves screenshots to `../screenshots/` | Microsoft Edge; CampusFix running on port 3000 with fresh demo data (`npm run demo-reset`, then `npm start`) |

The system test changes the data (it adds and updates reports), so run `npm run demo-reset` again afterwards.

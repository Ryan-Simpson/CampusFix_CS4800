# Build & Deployment Instructions: CampusFix

CS 4800.02 Software Engineering, Fall 2026 · Release 1.0.0 · 9 December 2026
Owner: Developer

CampusFix has **no build step**. The browser app is plain HTML, CSS and JavaScript served as-is, and the server runs straight from source with Node.js. "Building" means installing one dependency and running the tests.

**Contents**

1. [What you need](#1-what-you-need)
2. [Get the code and install](#2-get-the-code-and-install)
3. [Run the tests](#3-run-the-tests)
4. [Start CampusFix](#4-start-campusfix)
5. [Load the demo data](#5-load-the-demo-data)
6. [Connect the AI](#6-connect-the-ai)
7. [Set up the AI host (GPU PC)](#7-set-up-the-ai-host-gpu-pc)
8. [Configuration reference](#8-configuration-reference)
9. [Continuous integration](#9-continuous-integration)
10. [Demo-day checklist](#10-demo-day-checklist)
11. [Troubleshooting](#11-troubleshooting)
12. [Going beyond a demo](#12-going-beyond-a-demo)

---

## 1. What you need

| For | Requirement |
|---|---|
| The app (required) | [Node.js](https://nodejs.org/) **22.13 or newer** (it includes the SQLite database). Tested on Node 22 and Node 26. Windows, macOS or Linux. [Git](https://git-scm.com/). |
| The AI (optional) | A machine running [Ollama](https://ollama.com/) with `gemma3:12b` (about 8 GB of GPU memory) or `gemma3:4b` (CPU is fine, slower). Without it, CampusFix uses keyword rules. |
| Reaching the team's AI PC | [NetBird](https://netbird.io/) installed and connected to the team network. |

Check your Node version:

```bash
node --version    # must print v22.13.0 or higher
```

## 2. Get the code and install

```bash
git clone https://github.com/Ryan-Simpson/CampusFix_CS4800.git
cd CampusFix_CS4800
npm ci            # installs exactly the versions in package-lock.json (Express only)
```

`npm install` also works. Nothing else is installed: no database server, no framework, no compiler.

## 3. Run the tests

```bash
npm test
```

Expected result (about 5 seconds):

```
ℹ tests 75
ℹ pass 75
ℹ fail 0
```

Each test run uses a fresh in-memory database and a fake AI, so it needs no setup and does not touch your data.

## 4. Start CampusFix

```bash
npm start
```

Open <http://localhost:3000>. The first start creates `data/campusfix.db` and the demo accounts. On the sign-in page, one click on a demo account signs you in.

| Username | Demo Bronco ID | Role |
|---|---|---|
| `alex`, `jordan` | `000000101`, `000000102` | Reporter |
| `sam` (Plumbing), `eli` (Electrical), `casey` (HVAC), `taylor` (Building & Grounds), `jamie` (Custodial), `quinn` (Safety) | `000000103` to `000000108` | Technician |
| `dana` | `000000109` | Dispatcher |
| `morgan` | `000000110` | Facilities manager |

The password for every account is `campusfix`. The Bronco IDs are fake.

Other ways to start:

| Command | What it does |
|---|---|
| `npm run dev` | Restarts the server when a server file changes (for development) |
| `PORT=8080 npm start` | Use another port (PowerShell: `$env:PORT="8080"; npm start`) |

**Phones and other computers** on the same Wi-Fi can open `http://<this computer's IP>:3000`. On Windows, allow Node.js through the firewall when asked.

## 5. Load the demo data

Stop the server first (Ctrl+C), then:

```bash
npm run demo-reset
```

This deletes every report, loads 25 demo reports with real photos (`server/demo/reports.json`), triages them all (with the AI if `OLLAMA_URL` is set) and prints how often the AI and the rules matched the team's expected labels:

```
Loaded 25 demo reports.
  Triaged by the AI:     25
  Triaged by the rules:  0
  Sent to Needs review:  …
Matches with the team's expected labels:
  Final answer:  category …, severity 21/25 (84%), both 18/25 (72%)
  Rules alone:   category 19/25 (76%), severity 13/25 (52%), both 10/25 (40%)
Time per report: first …, average …, slowest …
```

| Command | What it does |
|---|---|
| `npm run reset-db` | Deletes all reports and sessions; keeps nothing but the demo accounts |
| `npm run demo-reset` | As above, plus the 25 demo reports, triaged fresh |
| `npm run ai-score` | Scores the AI on `server/demo/calibration.json` (needs `OLLAMA_URL`). Use it when changing the prompt. Never tune against `reports.json`, which is the test set. |

## 6. Connect the AI

1. Connect NetBird.
2. Start CampusFix with the AI's address:

   macOS / Linux / Git Bash:

   ```bash
   OLLAMA_URL=http://100.81.171.199:11434 npm start
   ```

   Windows PowerShell:

   ```powershell
   $env:OLLAMA_URL="http://100.81.171.199:11434"; npm start
   ```

3. Wait for `AI ready: gemma3:12b at http://100.81.171.199:11434 (warm-up took …)` in the terminal. The first load takes up to about a minute.
4. Signed in as staff, the header badge shows **✦ AI online**.

**Backup on the laptop (no GPU PC):** install Ollama locally, run `ollama pull gemma3:4b`, then start with

```powershell
$env:OLLAMA_URL="http://localhost:11434"; $env:OLLAMA_MODEL="gemma3:4b"; npm start
```

Expect slower answers on a CPU. If the AI still takes more than 20 s, raise `AI_TIMEOUT_MS` (for example to `60000`).

**No AI at all:** just `npm start`. Every report is triaged by keyword rules, and the app says so.

## 7. Set up the AI host (GPU PC)

On the Ubuntu PC with the NVIDIA GPU (driver 570 or newer for an RTX 50-series card), with NetBird connected:

```bash
git clone https://github.com/Ryan-Simpson/CampusFix_CS4800.git
cd CampusFix_CS4800
sudo NB_IP=<this PC's NetBird IP> bash scripts/ollama-host-setup.sh
ollama pull gemma3:12b
```

The script:

1. Installs Ollama (official installer, systemd service).
2. Makes Ollama listen **only** on the NetBird address, start after NetBird, restart on failure, and keep the model loaded for 30 minutes.
3. Adds firewall rules: port 11434 allowed on the NetBird interface, blocked everywhere else.

Ollama has no password, so it must never listen on a public or campus network address.

Check it from the laptop:

```bash
bash scripts/ollama-test.sh     # lists the models and classifies one sample report
```

## 8. Configuration reference

All settings are environment variables read when the server starts.

| Setting | Default | What it does |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `DB_PATH` | `data/campusfix.db` | SQLite database file (created if missing; `:memory:` for a throwaway one) |
| `OLLAMA_URL` | not set | Address of the Ollama server. Not set = keyword rules only |
| `OLLAMA_MODEL` | `gemma3:12b` | Model name in Ollama |
| `AI_TIMEOUT_MS` | `20000` | How long to wait for one AI answer before using the rules |

Runtime setting: a facilities manager can switch the AI off and on from the header badge. It is saved in the database (`settings` table) and survives restarts.

**Database upgrades** happen automatically: on start, any missing migrations in `server/db.js` run in order. To start over, stop the server and run `npm run reset-db` (or delete the `data/` folder).

## 9. Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request to `main`:

1. Check out the code.
2. Set up Node.js (22 and 24, as two parallel jobs).
3. `npm ci`.
4. `npm test`.

A red build means a test failed; do not merge until it is green. Results are on the repository's **Actions** tab.

## 10. Demo-day checklist

1. GPU PC on; NetBird connected on both machines; `bash scripts/ollama-test.sh` answers.
2. Stop any running server, then `npm run demo-reset` with `OLLAMA_URL` set.
3. Start with `OLLAMA_URL` set; wait for **AI ready**.
4. Open the two windows described in `server/demo/LIVE_DEMO.md` (manager on Fix First, reporter in a private window on New report).
5. Have the stage descriptions and photos (`server/demo/photos/live-*.jpg`) ready to paste.
6. If the AI badge says **Rules only**, present in keyword mode: the board still works, and that is the backup story.

## 11. Troubleshooting

| Problem | Fix |
|---|---|
| `Error: Cannot find module 'node:sqlite'` or `DatabaseSync is not a constructor` | Node is too old. Install Node 22.13 or newer. |
| `EADDRINUSE: address already in use :::3000` | Another server is running. Stop it, or start with another `PORT`. |
| `demo-reset` says "CampusFix is running on port 3000" | Stop the server first (Ctrl+C in its terminal). |
| Badge says **Rules only: AI unreachable** | NetBird not connected, wrong `OLLAMA_URL`, or the GPU PC is off. Run `bash scripts/ollama-test.sh`. |
| Badge says **Rules only: AI not set up** | `OLLAMA_URL` was not set in the terminal that ran `npm start`. |
| `model gemma3:12b is not installed` | On the AI host: `ollama pull gemma3:12b`. |
| First report takes a long time | The model was loading. Wait for **AI ready** before presenting. |
| "That upload is too large" | The photo is over about 1.5 MB after resizing. Use a smaller photo. |
| Phone cannot connect | Same Wi-Fi? Use the laptop's IP, not `localhost`; allow Node.js through the firewall. |
| Page says "CampusFix server not reachable" | You opened `app/index.html` as a file. Start the server and open <http://localhost:3000>. |

## 12. Going beyond a demo

The release is built for a classroom demo. For real campus use you would add:

- **HTTPS** through a reverse proxy (for example Caddy or nginx) in front of Node.
- **Campus SSO** instead of demo accounts, and no shared password.
- **A process manager** (systemd, pm2 or a Windows service) so the server restarts on failure, and regular backups of `data/campusfix.db`.
- **Rate limiting** on sign-in.
- The AI server on a campus GPU machine on a private network, with the same "listen only on the private address" rule.

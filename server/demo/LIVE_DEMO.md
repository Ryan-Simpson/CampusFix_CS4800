# Live demo

## The 2-minute stage script

This is the version we present. It shows three things: a report appearing
live on the manager's board, the AI understanding something the keyword
rules miss, and the keyword-rules backup.

### Before you go on stage

1. Run `npm run demo-reset` (with the server stopped), then `npm start`, and
   wait for "AI ready". Do this shortly before presenting, so the board is full
   and the AI model is already loaded.
2. Open **two browser windows side by side**:
   - **Left:** a normal window, signed in as **Morgan Chen** (facilities
     manager), on the **Fix First** board.
   - **Right:** a private/incognito window (Ctrl+Shift+N), signed in as
     **Alex Kim** (student), on the **New report** form.
   Do not sign out and in during the demo: the point is to watch the report
   land on the left while it is sent on the right.
3. Have both descriptions below in a notepad, ready to paste, and both photos
   saved somewhere easy to find. Type nothing on stage. The photos are in
   `server/demo/photos/`: `live-escalator.jpg` and `live-hallway.jpg`
   (credits in `server/demo/photos/CREDITS.md`).
4. Use these **real photos**, not a placeholder. With a placeholder, the AI
   says "the photo is a placeholder" on screen.
5. Rehearse twice with a timer.

### Report A: the broken escalator (an ordinary problem)

- Building: `Building 15: Library`
- Room: `Main entrance`
- Description (paste exactly):

```
The escalator is broken and not moving.
```

- Photo: `server/demo/photos/live-escalator.jpg` (an escalator).
- Expected: **Structural · Urgent**, lands in the middle of the board, not at
  the top. The keyword rules alone say Other · Routine (they do not know the
  word "escalator").

### Report B: rotten eggs (the AI catches what the rules miss)

- Building: `Building 8: College of Science`
- Room: `2nd floor hallway`
- Description (paste exactly):

```
The whole hallway smells like rotten eggs.
```

- Photo: `server/demo/photos/live-hallway.jpg` (a school hallway).
- Expected: **Safety · Emergency**, jumps to **#1**. The keyword rules alone
  say Custodial · Routine.

### The script

| Time | Do | Say |
|---|---|---|
| 0:00–0:15 | Both windows already open. | "Left is the facilities manager's board. Right is a student reporting a problem." |
| 0:15–0:45 | As Alex, submit **Report A**. | "Watch the left side." (✦ AI is reading… then it lands mid-list as Urgent.) "Broken, so fix it today, but not an emergency. It doesn't panic about everything." |
| 0:45–1:15 | Submit **Report B**. | (It jumps to #1, Emergency.) "There is no keyword like 'gas' in that. The AI knew a rotten-egg smell means a gas leak." (Point at the briefing at the top rewriting itself.) |
| 1:15–1:40 | In Morgan's window, click the #1 card and scroll to "AI said vs keyword rules said". | "The old keyword system called this Custodial, Routine. The AI called it Safety, Emergency. Here are its steps, about 2 seconds in total." |
| 1:40–2:00 | Click the green **✦ AI online** badge to switch the AI off. | "If the AI server goes down, keyword rules take over automatically, and every report says which one decided." |

Afterwards, click the badge again to turn the AI back on.

### If something goes wrong

- **The AI badge says "Rules only: AI unreachable":** check NetBird is
  connected and `OLLAMA_URL` is set to `http://100.81.171.199:11434`. If there
  is no time to fix it, present in keyword mode: the board still works, and
  that is the backup story.
- **A report takes more than a few seconds:** the AI model was not loaded yet.
  Keep talking; it finishes on its own. Running `demo-reset` just before the
  talk avoids this.

## Extra reports (for practice or questions)

These are **not** in `reports.json`, so they arrive live. Each one should take
about 2 seconds to triage once the AI is warm.

## 1. Gas leak the keyword rules miss

- Building: `Building 8: College of Science`
- Room: `2nd floor hallway`
- Description (paste exactly):

```
The whole hallway smells like rotten eggs.
```

- Photo: `server/demo/photos/live-hallway.jpg`.
- What to point out: the rules see "smell" and say Custodial · Routine. The AI
  says Safety · Emergency because a rotten-egg smell means a possible gas leak.
  Open the report and show the "AI said vs keyword rules said" table.

## 2. Photo only, vague description

- Building: `Building 15: Library`
- Room: `Near the back stairs`
- Description (paste exactly):

```
Not sure what this is, see the photo.
```

- Photo: `server/demo/photos/live-photo-only.jpg` (light switches hanging out
  of the wall on exposed wires).
- What to point out: the text says nothing useful, so the AI has to use the
  photo. Show "AI saw in the photo". With this photo the AI answered
  Electrical · Urgent at 90% confidence ("exposed wiring and a damaged
  electrical box"), so it routes straight to Electrical. (With the old grey
  placeholder it said it could not tell and the report went to **Needs
  review**. To show the "one escalates" case now, send this description with
  a photo that shows nothing useful.)

## 3. Water on outlets (the safety floor)

- Building: `Building 8: College of Science`
- Room: `Room 210`
- Description (paste exactly):

```
Water is leaking from the ceiling onto the electrical outlets.
```

- Photo: any ceiling or outlet photo.
- What to point out: Emergency. Open "Steps" and show the safety check. If the
  AI ever says less than Emergency, the code-enforced safety floor raises it and
  the steps say so. The AI cannot talk its way out of it.

## Optional: show the fallback

Sign in as `morgan` and click the green "✦ AI online" badge to turn the AI off.
Submit any report: it is triaged by the keyword rules, and the triage panel says
"Keyword rules used: AI switched off by a manager". Click the badge again to
turn the AI back on.

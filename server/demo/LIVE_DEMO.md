# Live demo: the three reports typed on stage

These three are **not** in `reports.json`, so they arrive live in front of the audience.
Before the talk: run `npm run demo-reset`, then `npm start`, and wait for
"AI ready" in the terminal. Sign in as `alex` on one screen (to submit) and
`dana` or `morgan` on another (to watch the queue).

Each one should take about 2 seconds to triage once the AI is warm.

## 1. Gas leak the keyword rules miss

- Building: `Building 8: College of Science`
- Room: `2nd floor hallway`
- Description (paste exactly):

```
The whole hallway smells like rotten eggs.
```

- Photo: any hallway photo.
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

- Photo: `server/demo/photos/live-photo-only.jpg` (**replace it** with a clear
  photo of a real problem, such as exposed wires or a water stain on a ceiling).
- What to point out: the text says nothing useful, so the AI has to use the
  photo. Show "AI saw in the photo". With the current grey placeholder, the AI
  correctly says it cannot tell (confidence 70%), and the report goes to
  **Needs review**: that is the "one escalates" case.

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

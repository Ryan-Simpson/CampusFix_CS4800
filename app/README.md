# CampusFix: Initial Version (Assignment 2)

> **This describes the Assignment 2 version**, which stored reports in the
> browser. The app now runs on a server with real sign-in; see the
> [main README](../README.md) for how to run it. The `localStorage`, demo role
> selector, and "Clear demo data" sections below no longer apply.

A first working version of CampusFix. A reporter submits a campus maintenance
issue with a location, description, and photo. Maintenance staff update its
status and add a resolution note, and the reporter sees the update on their
report page.

It is plain HTML, CSS, and JavaScript with **no dependencies and no build step**.

## Setup

You only need a modern browser (Chrome, Edge, Firefox, or Safari).

**Option A: open the file directly**

1. Open the `app/` folder.
2. Double-click `index.html`.

**Option B: run a local web server (recommended for demos)**

From the repository root:

```bash
cd app
python -m http.server 8000
```

Then open <http://localhost:8000> in a browser. (Any static server works,
e.g. `npx serve app`.)

## Demo walkthrough (about 3 minutes)

1. **Empty state.** On first load, *My reports* says "No reports yet". Click **Report an issue**.
2. **Validation.** Click **Submit report** with the form empty. Each field shows
   what is missing, and focus moves to the first problem.
3. **Submit.** In the *Building or area* search box, type `8`. The dropdown
   narrows and selects *Building 8: College of Science* (or type part of a name,
   like `lib`, or just open the dropdown and pick). Enter *Room 214*,
   describe the problem (e.g. "Water is dripping from a ceiling tile near the
   front row"), and take or choose a photo. A preview appears.
   - *Draft saving:* click **My reports** before submitting, then come back. Everything
     you entered, including the photo, is still there. **Cancel** discards it.

   Click **Submit report**. A confirmation appears on the new report's page, with
   status **Submitted**.
4. **Refresh the page.** The report is still there.
5. **Maintenance view.** Change **Demo role** (top right) to *Maintenance staff*.
   The queue lists open reports, oldest first. Open the report.
6. **Update.** Try setting **Resolved** without a note. It asks for a resolution
   note. Set **In progress** with a note and save, then set **Resolved** with a
   note such as "Replaced the cracked pipe fitting and ceiling tile" and save.
7. **Reporter sees it.** Switch **Demo role** back to *Reporter*. You stay on the
   same report, which now shows the resolution note, the completed progress bar,
   and the full activity history.
8. **Filters.** As maintenance staff, the queue has *Open / Resolved / All* tabs.
9. **Reset.** **Clear demo data** (footer) asks for confirmation, then deletes all saved reports.

Tip: open the app in two tabs, one per role. Updates saved in one tab show up in
the other automatically.

## Code layout

| File | What it does |
|---|---|
| `index.html` | Page shell: header, role selector, main area, footer |
| `styles.css` | All styling, mobile-first with one wider breakpoint (720px) |
| `js/buildings.js` | The 132 buildings from the [Cal Poly Pomona campus map](https://www.cpp.edu/maps/text-map.php?id=28554&list=cat), names exactly as shown there, plus an "Outdoor area" option |
| `js/reports.js` | Report data: validation rules, saving/loading in `localStorage`, photo resizing |
| `js/views.js` | One function per page that returns its HTML (`renderReporterHome`, `renderDetail`, …) |
| `js/app.js` | Hash routing (`#/`, `#/new`, `#/reports/CF-1001`, `#/maintenance/open`), role switching, form handling |

A report looks like this:

```js
{
  id: 'CF-1001',
  building: 'Building 8: College of Science', room: 'Room 214',
  description: 'Water is dripping…',
  photo: 'data:image/jpeg;base64,…',   // resized to max 800px
  status: 'Submitted',                 // Submitted → Acknowledged → In progress → Resolved
  createdAt: '…', updatedAt: '…',
  history: [{ status, note, by, at }]  // every change, oldest first
}
```

## Storage and its limits

Reports are saved in the browser's `localStorage`. That is simple and survives
page refreshes, but:

- **Data stays in one browser on one device.** A report submitted on a phone is
  not visible to maintenance staff on another computer. A real deployment needs a
  server and database.
- Opening the file directly and using the local server keep **separate** data,
  because the browser treats them as different sites.
- **Space is limited to about 5 MB.** Photos are shrunk to 800px JPEGs (roughly
  50–150 KB each) so dozens of reports fit. If storage fills up, the app says so
  and asks you to clear demo data.
- **Clearing browser data deletes all reports**, as do private/incognito windows
  when they close.
- **Anyone using the browser can see and change everything.** There is no login,
  and the role selector is only a demo switch, not security.

## Implemented vs. simplified vs. deferred

| Area | Status |
|---|---|
| Submit report with location, description, photo (FR-1) | **Implemented**, with validation |
| Reporter list and detail page with current status (FR-13) | **Implemented** |
| Maintenance status updates and resolution notes (FR-10) | **Implemented** (note required to resolve) |
| Activity history of every status change (FR-16) | **Implemented**, per report |
| Saved across refreshes | **Implemented** with `localStorage` (see limits above) |
| Responsive and mobile layout, labeled inputs, keyboard focus | **Implemented**, checked at 360px wide |
| Searchable building field (type a number or name) | **Implemented** as a search box that narrows a normal dropdown, so it works in every browser, including Firefox for Android |
| Unfinished report kept if you leave the form | **Implemented** (draft saved in this browser) |
| "Preparing photo…" while large photos shrink, relative times ("2 hours ago") | **Implemented** |
| Authentication and roles (FR-2, FR-17) | **Simplified**: a labeled demo role selector, no real login |
| "My reports" | **Simplified**: shows all reports in this browser, since there are no user accounts |
| Maintenance queue (FR-9) | **Simplified**: one shared queue sorted oldest first. No teams, no severity sorting |
| Campus SSO, notifications/email | **Deferred** |
| Automatic category/severity classification (FR-3, FR-4) | **Deferred** |
| Duplicate detection and merging (FR-5, FR-14) | **Deferred** |
| Routing to teams, dispatcher assignment (FR-6–FR-8) | **Deferred** |
| SLA clocks, escalation, manager dashboard (FR-11, FR-12, FR-15, FR-18) | **Deferred** |
| Backend API, database, services from the architecture spec | **Deferred**. Browser storage stands in for now |

## Testing done

The workflow was checked with an automated browser script (Playwright driving
Microsoft Edge, run outside this repo) covering 59 checks:
- empty states, and validation of required fields, photo type, and building names
- building search, draft restore and cancel, photo status
- submit and confirmation, persistence after refresh
- maintenance updates, including the "note required to resolve" rule
- the reporter seeing the resolution, queue filters, unknown-report handling
- HTML in user text shown safely, no horizontal scrolling at 360px
- the in-page clear confirmation, and no console errors

An **axe-core accessibility scan** (WCAG 2.1 A/AA rules plus best practices)
found no violations on the reporter list, the form with errors, the report
page in both roles, and the maintenance queue. Screenshots from the test run
are in `screenshots/`.

Manual tests by the team:
- **Brave** (desktop): worked as expected.
- **Firefox for Android** (real phone, over local Wi-Fi): the full workflow
  worked. The first building field
  relied on browser suggestions (`<datalist>`), which Firefox for Android did not
  show. It was replaced with a search box plus a normal dropdown, which was then
  confirmed working on both the phone and desktop.

Not verified: iPhone/Safari, a manual screen-reader pass, or iPhone HEIC photos.

## Source documents used

Used as background only (see `AGENTS.md`):

- `Deliverables/01_Business_Plan.md`: product concept and core reporter → technician workflow
- `Deliverables/03_Requirements.md`: FR-1, FR-10, FR-13, FR-16 shaped the scope; NFR-9 (accessibility) shaped the form
- `Deliverables/04_UML_Diagrams.md`: actors (Reporter, Maintenance Technician) and the report lifecycle
- `Deliverables/05_Architecture_Specification.md`: Reporter Portal / Technician App split, the status sequence
- `submission/index.html`: the earlier prototype's look and status steps (no code reused)
- [Cal Poly Pomona campus map](https://www.cpp.edu/maps/), Buildings category: the building list (retrieved 2026-11-09)

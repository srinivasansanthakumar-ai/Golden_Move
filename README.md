# THE GOLDEN MOVE: Jewellery Showroom Puzzle

A sliding-block puzzle set in a jewellery showroom. Teams slide Gold, Silver, Platinum and Diamond counters out of the way so the boy with the jewellery trolley can reach the EXIT. Teams log in, everything they do is saved to a Google Sheet, and an admin watches a live dashboard.

- **15 levels + tutorial.** Every level is verified solvable. PAR is the proven minimum number of moves: 3, 4, 6, 7, 9, 10, 12, 14, 15, 17, 19, 22, 24, 28, 35.
- **A team activity.**
  - **Register:** someone registers the team once, with the team name and every member's name.
  - **Login:** each member then logs in on their own phone or laptop with **their own name** and password `1234`. A team name can't be used to log in.
  - **Team score:** the lowest number of levels any member has completed. If members have completed 14, 12 and 11 levels, the team is at 11.
  - **Team strip:** each player sees teammates' progress, with a nudge to help whoever is behind or to ask for help when stuck.
- **Admin.** Log in with ID `admin` and password `admin@2026`, then choose:
  - **Game:** every level unlocked, with unlimited undo, reset and skip. Admin play is not recorded.
  - **Dashboard:** refreshes every 5 seconds and shows:
    - the teams ranked by team level
    - each team's members (click a member for their full report)
    - a level-by-member grid
    - a teamwork debrief: where the team is stuck, who could have helped whom, and who should have asked for help
    - briefing points and teamwork skills to build
- **Each member** gets 3 undos per level, plus 2 resets and 2 skips for the whole game.
- Works on laptop (mouse or keyboard) and phone (touch).

## Files

| File | Purpose |
|---|---|
| `index.html`, `style.css`, `game.js`, `graphics.js`, `levels.js` | The game, login/register and admin screens |
| `dashboard.html`, `dashboard.css`, `dashboard.js` | Admin live dashboard |
| `config.js` | **Put your Apps Script Web App URL here** |
| `api.js` | Talks to the Apps Script backend |
| `apps-script/Code.gs`, `apps-script/appsscript.json` | Backend that reads and writes the Google Sheet |

## Setup (one time, about 5 minutes)

1. Open the Google Sheet **Admin - Goldenmove**, then click **Extensions → Apps Script**.
2. Delete the sample code and paste in the whole of `apps-script/Code.gs`. Save.
3. Optional: under **Project Settings**, tick *Show "appsscript.json"* and paste in `apps-script/appsscript.json`.
4. Click **Deploy → New deployment → Select type: Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy** and allow the permissions.
5. Copy the **Web app URL**. It ends with `/exec`.
6. Paste that URL into `config.js` as `API_URL: 'https://script.google.com/macros/s/.../exec'`, then commit and push.
7. In GitHub, go to **Settings → Pages → Build and deployment → Source: GitHub Actions**. Every push to `main` then publishes the site through `.github/workflows/jekyll-gh-pages.yml`.

**Updating:** after you change `Code.gs`, use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**, so the same URL keeps working.

To preview the dashboard with sample data before any team plays, open `dashboard.html?demo`.

## What goes into the sheet

- **Teams:** one row per team. Holds the members, registration time, **TeamLevel** (the lowest number of levels completed by any member) and the best member's level.
- **Players:** one row per member. Holds the password (`1234` by default; you can change a member's password here), team, login times, current level, levels completed and skipped, stars, totals, and undo, reset and skip usage.
- **LevelLog:** one row per finished or skipped level, per member. Holds moves, PAR, extra moves, efficiency, time, target time, planning time before the first move, undos, resets, stars, boy moves, pieces touched, reversals, and start and finish times.
- **Live:** one row per member, updated every 10 seconds while they play.
- **Sessions:** register, login and logout history.

To change the admin password or the limits, edit `SETTINGS` at the top of `Code.gs` and deploy a new version.

# THE GOLDEN MOVE: Jewellery Showroom Puzzle

A sliding-block puzzle set in a jewellery showroom. Teams slide Gold, Silver, Platinum and Diamond counters out of the way so the boy with the jewellery trolley can reach the EXIT. Teams log in, everything they do is saved to a Google Sheet, and an admin watches a live dashboard.

- **15 levels + tutorial.** Every level is verified solvable. PAR is the proven minimum number of moves: 3, 4, 6, 7, 9, 10, 12, 14, 15, 17, 19, 22, 24, 28, 35.
- **Login / Register.** A team registers with its team name, number of members and each member's name. After that it logs in with the team name and password `1234`.
- **Admin.** Log in with ID `admin` and password `admin@2026`, then choose:
  - **Game:** every level unlocked, with unlimited undo, reset and skip. Admin play is not recorded.
  - **Dashboard:** live team list, per-team report, team-size comparison, level struggle map, strategy profile, briefing and debrief points, and soft-skill tips. It refreshes every 5 seconds.
- **Teams** get 3 undos per level, plus 2 resets and 2 skips for the whole game.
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

After you change `Code.gs`, use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**, so the same URL keeps working.

To preview the dashboard with sample data before any team plays, open `dashboard.html?demo`.

## What goes into the sheet

- **Teams:** one row per team. Holds the password (`1234` by default; you can change a team's password here), members, registration and last-seen times, current level, levels cleared, stars, totals, and undo, reset and skip usage.
- **LevelLog:** one row per finished or skipped level. Holds moves, PAR, extra moves, efficiency, time, target time, planning time before the first move, undos, resets, stars, boy moves, pieces touched, reversals, and start and finish times.
- **Live:** one row per team, updated every 10 seconds while the team is playing.
- **Sessions:** register, login and logout history.

To change the admin password or the limits, edit `SETTINGS` at the top of `Code.gs` and deploy a new version.

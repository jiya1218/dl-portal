# DL Sheets Portal

A live portal that reads directly from your Google Sheet via your deployed Apps Script Web App.
No API keys. No cost. Unlimited use.

## Files

```
sheets-portal/
├── index.html   ← open this in browser
├── style.css    ← styling
├── app.js       ← all logic + API calls
└── README.md
```

## How to run

### Option 1 — VS Code Live Server (recommended)
1. Open `sheets-portal` folder in VS Code
2. Install **Live Server** extension (by Ritwick Dey)
3. Right-click `index.html` → **Open with Live Server**
4. Opens at `http://127.0.0.1:5500`

### Option 2 — Just open the file
Double-click `index.html` — works directly in Chrome/Edge/Firefox.

> ⚠️ If data doesn't load when opening directly as a file (due to CORS),
> use Live Server (Option 1) instead.

## Adding more sheet tabs

Open `app.js`, find line 8:
```js
const SHEETS = ["Phase1", "Phase2"];
```
Add your new tab name exactly as it appears in Google Sheets:
```js
const SHEETS = ["Phase1", "Phase2", "Phase3"];
```

## How it works

- Calls your deployed Apps Script Web App
- `?phase=Phase1&action=get_all` → fetches all rows as JSON
- Renders them in a searchable, clickable table
- Click any row → full detail popup
- Refresh button → re-fetches live data

## Your Web App URL
```
https://script.google.com/macros/s/AKfycbypND4PQEjXwHEsPvoncnBvx9BAgxqZNRceeYrAL0906Bchjhaku7LCkka9TXiVmMxrWQ/exec
```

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

No frontend code change is needed.

When you add a new sheet tab in Google Sheets:
1. It appears in the phase selection screen when opened.
2. It appears in the portal sidebar list.
3. If the portal is already open, the app refreshes sheet names automatically every 30 seconds.

If your Apps Script does not expose a sheet-name list, the portal also probes common numbered tab names like `Phase3`, `Phase4`, `Sheet3`, and so on, and shows any tabs that return data.
Empty tabs and completely custom tab names still require the Apps Script backend to return sheet names explicitly.

## How it works

- Calls your deployed Apps Script Web App
- Fetches sheet tab names dynamically via Apps Script (`get_sheets`, `list_sheets`, or `sheets` action)
- Falls back to probing common numbered tab names when the backend does not return a sheet list
- `?phase=Phase1&action=get_all` → fetches all rows as JSON
- Renders them in a searchable, clickable table
- Click any row → full detail popup
- Refresh button → re-fetches live data

## Your Web App URL
```
https://script.google.com/macros/s/AKfycbzg81yY4jWdq3-6_g2dB8Oyjc6VFdqV_P_MUZ3ncsIOj7g6T1yeBdDLlQ9CtGtxnAZxew/exec
```

# Fortnite Cup Radar

A static, mobile-friendly starter website for tracking Fortnite skin cups.

## Files
- `index.html` — page structure and content
- `styles.css` — responsive dark/tech styling
- `app.js` — mobile navigation and notification permission UI

## Run locally
Open `index.html` in a browser.

## Deploy on Render
Create a Render Static Site connected to this repository. Use:
- Build command: leave empty (or `echo "Static site"` if the form requires one)
- Publish directory: `.`

## Important current limitations
- No cup dates or rewards are fabricated; the event feed is an intentional empty state until verified data is added.
- Browser notification permission is implemented, but this starter version does not yet provide reliable background push notifications. That requires a service worker plus a push backend and scheduled event data.
- Newsletter signup is a placeholder; no email addresses are collected.

Independent fan project. Not affiliated with or endorsed by Epic Games.

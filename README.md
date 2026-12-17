# Trailer Park Internt

A static browser-style homepage hosted on GitHub Pages, plus a small search-results API deployed on Render.

## Deploy the search service

1. Sign in to [Render](https://render.com/).
2. Choose **New +** → **Blueprint**.
3. Connect the `2023DEMON170/cloudbrowse` GitHub repository.
4. Render detects the root `render.yaml`. Review the service named `trailer-park-internt-search` and deploy it.
5. When deployment finishes, copy the service's public `https://…onrender.com` address.
6. Open Trailer Park Internt → **Settings** → paste that address into **Search service** → **Save**.
7. Search from the address bar. Results appear inside Trailer Park Internt; selecting a result opens that website directly.

## What this service does

The Render service provides DuckDuckGo search results through `/api/search`. It is deliberately **not** an open web proxy: it does not fetch arbitrary pages on a visitor's behalf, relay logins/cookies, or bypass website/network access controls. Some websites also prohibit iframe embedding, so those links open in a normal browser tab.

The free Render tier may sleep when idle, so the first search after a period of inactivity can take a little longer.

## Configuration

The Render blueprint sets `ALLOWED_ORIGIN` to the GitHub Pages origin. If the site is moved to another domain, update that environment variable in Render.

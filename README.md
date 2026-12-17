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


## Domain health and failover

Open **Network** in Trailer Park Internt to check the current app host and configured search API addresses. The app tries the primary search API first and automatically tries backup API addresses when a request fails.

To add a backup search API, deploy another copy of the search service that you own, then add its HTTPS address under **Network → Search API backup addresses**. The backup must expose the same `/api/search` and `/api/health` endpoints. Add every app origin that should be allowed to call the API to the Render environment variable `ALLOWED_ORIGINS`, separated by commas (for example, `https://2023demon170.github.io,https://your-domain.example`), then redeploy the service.

To add app-host redundancy, deploy this static app to another hosting provider/domain that you control (for example, a separate Pages deployment). Add its full HTTPS base address under **Network → Your app domains**. The app checks those configured hosts and can redirect to a responding alternate if its current host repeatedly becomes unreachable. This check runs only while the app is already open; it cannot rescue a site if every entry domain is unavailable before the page loads.

Only add domains you own or are authorised to operate. Hosting the app on multiple domains improves availability; it does not make third-party sites allow iframe embedding or change network access rules.

## Reverse proxy experiments

The current Render service is a search API, not a general-purpose proxy. A reverse proxy should only be added for sites you own or have explicit permission to integrate. To build and test a working integration, configure the exact authorised upstream host(s), authentication method (if any), and content types that the integration needs; do not expose an unrestricted URL-fetch endpoint.


## Backup hosting

Cloudflare Pages setup instructions are in [CLOUDFLARE_PAGES.md](./CLOUDFLARE_PAGES.md). The project is a static site: use production branch `main`, build command `exit 0`, and build output directory `.`. After Cloudflare gives you the real `.pages.dev` hostname, add it in **Network → Your app domains** and add that exact origin to the Render service's `ALLOWED_ORIGINS` setting.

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

## Proxy, routing, and network research lab

The **Proxy Lab** adds four controlled tools:

- **Allowlisted reverse proxy:** `/api/proxy/:route/*` forwards GET/HEAD requests to a fixed HTTPS origin configured by the service operator. It does not accept arbitrary destination URLs, forward browser cookies or credentials, strip upstream security headers, or follow redirects.
- **Domain routing:** named route IDs map to exact upstream origins. Configure them in Render using the `PROXY_ROUTES` environment variable as JSON, for example `{"demo":"https://your-owned-domain.example"}`. The browser then lists the route as `https://YOUR-RENDER-HOST/api/proxy/demo/`.
- **DNS and header diagnostics:** `/api/diagnostics/:route` reports the configured host's DNS answers, HTTP status, and selected headers such as Content-Security-Policy and X-Frame-Options. It measures the Render server's network path, which may differ from a visitor's network.
- **Controlled filter simulator:** the Proxy Lab lets you save a local domain blocklist and evaluate test URLs. This is a simulation only; it does not change DNS, device settings, or real network filtering.

Only configure websites you own or have explicit permission to proxy. Use HTTPS origins. The proxy supports GET/HEAD only; some sites will not work because they rely on redirects, cookies, scripts, absolute asset paths, or other origin-specific behavior. Their Content-Security-Policy and X-Frame-Options headers remain intact. This is not an open proxy and is not designed to evade network access controls.

### Enable an authorised test route

1. Open the Render service **Trayler Prk Internt** → **Environment**.
2. Add `PROXY_ROUTES` with a JSON value such as `{"demo":"https://your-owned-domain.example"}` (replace this with a domain you control).
3. Save and redeploy the service.
4. In Trailer Park Internt, open **Proxy Lab**. The configured route will appear with an Open route action; choose it to test the proxy. Use DNS & HTTP header diagnostics to inspect the same route.

If you later add another authorised test site, add another ID/value pair to the JSON object. Keep route IDs simple (letters, numbers, hyphens). Never place passwords, API keys, or session tokens in this setting.


## Backup hosting

Cloudflare Pages setup instructions are in [CLOUDFLARE_PAGES.md](./CLOUDFLARE_PAGES.md). The project is a static site: use production branch `main`, build command `exit 0`, and build output directory `.`. After Cloudflare gives you the real `.pages.dev` hostname, add it in **Network → Your app domains** and add that exact origin to the Render service's `ALLOWED_ORIGINS` setting.

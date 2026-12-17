# Cloudflare Pages backup deployment

This project is a plain static HTML/CSS/JavaScript app. Cloudflare Pages can host it directly from the repository; no framework or build step is needed.

## Create the backup host

1. Sign in to [Cloudflare](https://dash.cloudflare.com/).
2. Open **Workers & Pages** and choose **Create application**.
3. Choose **Pages** and **Import an existing Git repository**.
4. Authorize the Cloudflare Workers & Pages GitHub App for the `2023DEMON170/cloudbrowse` repository only.
5. Set the project name to `trailer-park-internt-backup` (if that name is unavailable, choose another name and note the resulting `.pages.dev` hostname).
6. Set production branch to `main`.
7. Set build command to `exit 0`.
8. Set build output directory to `.` (the repository root, where `index.html` lives).
9. Save and deploy.

Cloudflare will provide the actual `*.pages.dev` address after the first successful deployment. Do not guess or enter a hostname before Cloudflare creates it.

## Connect it to Trailer Park Internt

1. Open the deployed Cloudflare Pages URL and confirm the home screen, background, icons, and PWA manifest load.
2. In Trailer Park Internt, open **Network**.
3. Under **Your app domains**, add the exact Cloudflare Pages HTTPS origin, such as `https://your-project.pages.dev` (no path needed).
4. Save. The dashboard will check the alternate host. It is then eligible for app-host failover if the current host repeatedly stops responding.

## Keep search working on both hosts

The Render search API has an explicit CORS allowlist. In Render, open the search service's Environment settings and set:

```
ALLOWED_ORIGINS=https://2023demon170.github.io,https://YOUR-ACTUAL-PAGES-HOST.pages.dev
```

Replace the second value with the exact hostname Cloudflare assigned, then save and redeploy the Render service. Keep the existing `ALLOWED_ORIGIN` value only if you are still using an older deployment configuration; `ALLOWED_ORIGINS` takes precedence.

## What this backup does

- GitHub Pages remains the main host.
- Cloudflare Pages automatically deploys updates from the `main` branch after the repository is connected.
- The app can check the configured host and redirect to the backup if the current host repeatedly becomes unreachable.
- Search requests can try the configured backup API addresses after the primary API fails.

This is availability failover for deployments you control. It does not make third-party websites embeddable, and it cannot switch to a backup that has not actually been deployed.

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const cheerio = require("cheerio");

const app = express();
const PORT = process.env.PORT || 3000;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || process.env.ALLOWED_ORIGIN || "https://2023demon170.github.io").split(",").map(origin => origin.trim()).filter(Boolean);

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin(origin, callback) { if (!origin || ALLOWED_ORIGINS.includes(origin)) return callback(null, true); return callback(new Error("Origin is not allowed by CORS")); } }));
app.use("/api/", rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false }));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "Trailer Park Internt Search" }));


const dns = require("node:dns").promises;
const net = require("node:net");
const { Readable } = require("node:stream");

// Fixed, operator-configured HTTPS origins only. Never accept a destination URL
// from a browser request: that would turn this into an open proxy / SSRF risk.
function loadProxyRoutes() {
  try {
    const raw = JSON.parse(process.env.PROXY_ROUTES || "{}");
    const routes = {};
    for (const [id, value] of Object.entries(raw)) {
      if (!/^[a-z0-9-]{1,40}$/i.test(id) || typeof value !== "string") continue;
      const u = new URL(value);
      if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash) continue;
      routes[id] = u;
    }
    return routes;
  } catch (_) { return {}; }
}
function isPublicAddress(ip) {
  if (net.isIPv4(ip)) {
    const n = ip.split(".").reduce((a, x) => (a * 256 + Number(x)) >>> 0, 0);
    const a = n >>> 24, b = (n >>> 16) & 255;
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51) || (a === 203 && b === 0));
  }
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    return !(x === "::" || x === "::1" || x.startsWith("fc") || x.startsWith("fd") ||
      x.startsWith("fe8") || x.startsWith("fe9") || x.startsWith("fea") ||
      x.startsWith("feb") || x.startsWith("ff") || x.startsWith("::ffff:"));
  }
  return false;
}
async function resolvePublicHost(hostname) {
  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some(record => !isPublicAddress(record.address))) {
    throw new Error("The configured host did not resolve exclusively to public IP addresses.");
  }
  return records.map(record => ({ address: record.address, family: record.family }));
}
function getRoute(id) { return loadProxyRoutes()[id] || null; }

app.get("/api/routes", (_req, res) => {
  const routes = loadProxyRoutes();
  res.set("Cache-Control", "no-store");
  res.json({ routes: Object.entries(routes).map(([id, url]) => ({
    id, origin: url.origin, proxyPath: "/api/proxy/" + id + "/"
  })) });
});

// Reverse proxy: route IDs map only to PROXY_ROUTES entries set by the operator.
// GET/HEAD only; no client-supplied destination, cookies, auth, or header spoofing.
app.all("/api/proxy/:route/*", async (req, res) => {
  if (!["GET", "HEAD"].includes(req.method)) return res.status(405).json({ error: "Only GET and HEAD are supported." });
  const base = getRoute(req.params.route);
  if (!base) return res.status(404).json({ error: "Unknown proxy route. Configure an authorised origin in PROXY_ROUTES." });
  try {
    const rawPath = "/" + String(req.params[0] || "").replace(/^\/+/, "");
    const decoded = decodeURIComponent(rawPath);
    if (decoded.includes("\\") || decoded.split("/").some(part => part === "." || part === ".." || part.includes("\0"))) {
      return res.status(400).json({ error: "Invalid path." });
    }
    await resolvePublicHost(base.hostname);
    const target = new URL(base.pathname.replace(/\/$/, "") + decoded, base.origin);
    target.search = req.originalUrl.includes("?") ? req.originalUrl.slice(req.originalUrl.indexOf("?")) : "";
    if (target.origin !== base.origin) return res.status(400).json({ error: "Route escaped its configured origin." });
    const upstream = await fetch(target, {
      method: req.method, redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "User-Agent": "TrailerParkInternt-AuthorisedProxy/1.0", "Accept": req.get("accept") || "*/*" }
    });
    if (upstream.status >= 300 && upstream.status < 400) {
      return res.status(502).json({ error: "The upstream redirected. Add the final authorised origin as its own configured route." });
    }
    res.status(upstream.status);
    for (const name of ["content-type", "content-length", "cache-control", "etag", "last-modified", "content-language"]) {
      const value = upstream.headers.get(name);
      if (value) res.set(name, value);
    }
    res.set("X-TPI-Proxy-Route", req.params.route);
    if (req.method === "HEAD" || !upstream.body) return res.end();
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (error) {
    console.error("Authorised proxy request failed:", error.message);
    res.status(502).json({ error: "Proxy request failed. Check the route, DNS, and upstream availability." });
  }
});

app.get("/api/diagnostics/:route", async (req, res) => {
  const base = getRoute(req.params.route);
  if (!base) return res.status(404).json({ error: "Unknown route. Configure an authorised origin in PROXY_ROUTES." });
  try {
    const addresses = await resolvePublicHost(base.hostname);
    const response = await fetch(base, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": "TrailerParkInternt-Diagnostics/1.0" } });
    const headers = {};
    for (const name of ["content-type", "content-security-policy", "x-frame-options", "strict-transport-security",
      "permissions-policy", "referrer-policy", "server", "location"]) {
      const value = response.headers.get(name);
      if (value) headers[name] = value;
    }
    res.set("Cache-Control", "no-store");
    res.json({ route: req.params.route, origin: base.origin, dns: addresses,
      httpStatus: response.status, headers, note: "Headers are observed from this server's request; they may differ from a browser or filtered network path." });
  } catch (error) {
    res.status(502).json({ error: "Diagnostic failed: " + error.message });
  }
});

app.get("/api/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q || q.length > 200) return res.status(400).json({ error: "Enter a search of 1–200 characters." });

  try {
    const response = await fetch("https://html.duckduckgo.com/html/?q=" + encodeURIComponent(q), {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; TrailerParkInternt/1.0)" },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error("Search provider returned " + response.status);
    const html = await response.text();
    const $ = cheerio.load(html);
    const results = [];

    $(".result").each((_i, el) => {
      if (results.length >= 10) return;
      const item = $(el);
      const link = item.find(".result__a").first();
      const title = link.text().trim();
      let url = link.attr("href") || "";
      if (url.startsWith("//")) url = "https:" + url;
      try {
        const parsed = new URL(url);
        if (parsed.hostname.includes("duckduckgo.com") && parsed.searchParams.has("uddg")) {
          url = decodeURIComponent(parsed.searchParams.get("uddg"));
        }
        const finalUrl = new URL(url);
        if (!["http:", "https:"].includes(finalUrl.protocol)) return;
        const snippet = item.find(".result__snippet").first().text().trim();
        if (title && !results.some(r => r.url === finalUrl.href)) {
          results.push({ title, url: finalUrl.href, snippet });
        }
      } catch (_) {}
    });

    res.set("Cache-Control", "public, max-age=60");
    res.json({ query: q, results });
  } catch (error) {
    console.error("Search failed:", error.message);
    res.status(502).json({ error: "Search is temporarily unavailable. Please try again." });
  }
});

app.listen(PORT, () => console.log("Trailer Park Internt Search listening on " + PORT));

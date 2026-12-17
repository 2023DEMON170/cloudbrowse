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

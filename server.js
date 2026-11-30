const express = require("express");
const helmet = require("helmet");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const SERVER_ID = process.env.SERVER_ID || "local";
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map();

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public"), { maxAge: "1h" }));

function cachedJson(key, fetcher, ttl = CACHE_TTL_MS) {
  const now = Date.now();
  const existing = cache.get(key);
  if (existing && existing.expiresAt > now) {
    return Promise.resolve(existing.value);
  }
  if (existing) cache.delete(key);

  return fetcher().then((value) => {
    cache.set(key, { value, expiresAt: now + ttl });
    return value;
  });
} 

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "HealthInsight/1.0 (+educational project)" },
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) { 
    throw new Error(`External API returned HTTP ${response.status}`);
  } 
  const body = await response.json();
  if (body.error) throw new Error(body.reason || "External API reported an error");
  return body; 
}

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    server: SERVER_ID,
    time: new Date().toISOString()
  });
});

app.get("/api/drug-safety", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (q.length < 2) {
    return res.status(400).json({ error: "Enter a drug name with at least two characters." });
  }
  if (q.length > 100) {
    return res.status(400).json({ error: "Drug name is too long." });
  }

  try {
    const escaped = q.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
    const search = `patient.drug.medicinalproduct:"${escaped}"`;
    const [events, reactions] = await Promise.all([
      cachedJson(`drug-events:${q.toLowerCase()}`, () => fetchJson(
        `https://api.fda.gov/drug/event.json?search=${encodeURIComponent(search)}&limit=100`
      )),
      cachedJson(`drug-reactions:${q.toLowerCase()}`, () => fetchJson(
        `https://api.fda.gov/drug/event.json?search=${encodeURIComponent(search)}&count=patient.reaction.reactionmeddrapt.exact`
      ))
    ]);
    res.json({
      drug: q,
      meta: events.meta || null,
      results: events.results || [],
      reactions: (reactions.results || []).slice(0, 20)
    });
  } catch (error) {
    const message = String(error.message || "");
    if (message.includes("404")) {
      return res.status(404).json({ error: "No reported adverse events were found for that drug." });
    }
    res.status(502).json({ error: "openFDA is unavailable or could not complete the search. Please try again shortly." });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`HealthInsight listening on port ${PORT} (${SERVER_ID})`);
  });
}

module.exports = app;

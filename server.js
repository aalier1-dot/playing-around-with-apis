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
    headers: { "User-Agent": "WeatherReady/1.0 (+educational project)" },
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) {
    throw new Error(`External API returned HTTP ${response.status}`);
  }
  const body = await response.json();
  if (body.error) throw new Error(body.reason || "External API reported an error");
  return body;
}

function validateCoordinates(req, res) {
  const latitude = Number(req.query.latitude);
  const longitude = Number(req.query.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    res.status(400).json({ error: "Valid latitude and longitude values are required." });
    return null;
  }
  return { latitude, longitude };
}

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    server: SERVER_ID,
    time: new Date().toISOString()
  });
});

app.get("/api/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (q.length < 2) {
    return res.status(400).json({ error: "Enter at least two characters." });
  }
  if (q.length > 100) {
    return res.status(400).json({ error: "Search text is too long." });
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`;
    const data = await cachedJson(`search:${q.toLowerCase()}`, () => fetchJson(url));
    res.json(data.results || []);
  } catch (error) {
    res.status(502).json({ error: "Location search is unavailable. Please try again shortly." });
  }
});

app.get("/api/forecast", async (req, res) => {
  const coordinates = validateCoordinates(req, res);
  if (!coordinates) return;

  const params = new URLSearchParams({
    latitude: String(coordinates.latitude),
    longitude: String(coordinates.longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
    hourly: "temperature_2m,apparent_temperature,precipitation_probability,weather_code,relative_humidity_2m,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max",
    timezone: "auto",
    forecast_days: "7"
  });

  try {
    const url = `https://api.open-meteo.com/v1/forecast?${params}`;
    const data = await cachedJson(`forecast:${coordinates.latitude}:${coordinates.longitude}`, () => fetchJson(url));
    res.json(data);
  } catch (error) {
    res.status(502).json({ error: "Weather data is unavailable. Please try again shortly." });
  }
});

app.get("/api/air-quality", async (req, res) => {
  const coordinates = validateCoordinates(req, res);
  if (!coordinates) return;

  const params = new URLSearchParams({
    latitude: String(coordinates.latitude),
    longitude: String(coordinates.longitude),
    hourly: "pm10,pm2_5,us_aqi",
    timezone: "auto",
    forecast_days: "3"
  });

  try {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?${params}`;
    const data = await cachedJson(`aq:${coordinates.latitude}:${coordinates.longitude}`, () => fetchJson(url));
    res.json(data);
  } catch (error) {
    res.status(502).json({ error: "Air-quality data is unavailable. Please try again shortly." });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`WeatherReady listening on port ${PORT} (${SERVER_ID})`);
  });
}

module.exports = app;

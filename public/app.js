const state = { forecast: null, air: null, hourly: [], sortAsc: true };

const $ = (id) => document.getElementById(id);

async function getJson(url) {
  const response = await fetch(url);
  let body = {};
  try { body = await response.json(); } catch (_) {}
  if (!response.ok) throw new Error(body.error || "The request could not be completed.");
  return body;
}

function showNotice(message) {
  $("notice").textContent = message;
  $("notice").classList.add("open");
}

function clearNotice() {
  $("notice").textContent = "";
  $("notice").classList.remove("open");
}

function weatherIcon(code) {
  if (code === 0) return "☀";
  if (code <= 3) return "⛅";
  if (code <= 48) return "≋";
  if (code <= 57) return "☂";
  if (code <= 67) return "🌧";
  if (code <= 77) return "❄";
  if (code <= 82) return "🌦";
  if (code <= 99) return "⛈";
  return "•";
}

function weatherText(code) {
  if (code === 0) return "Clear";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Foggy";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Rain showers";
  if (code <= 99) return "Thunderstorms";
  return "Unknown";
}

function formatTime(iso) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })
    .format(new Date(iso));
}

function formatDay(iso) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" })
    .format(new Date(`${iso}T12:00:00`));
}

function aqiCategory(aqi) {
  if (aqi <= 50) return ["Good", "#16866d"];
  if (aqi <= 100) return ["Moderate", "#b07800"];
  if (aqi <= 150) return ["Sensitive groups", "#c65a24"];
  if (aqi <= 200) return ["Unhealthy", "#b33a3a"];
  if (aqi <= 300) return ["Very unhealthy", "#7a3e82"];
  return ["Hazardous", "#6d1d32"];
}

async function loadWeather(place) {
  clearNotice();
  $("dashboard").hidden = true;
  $("locationName").textContent = place.name;

  try {
    const [forecast, air] = await Promise.all([
      getJson(`/api/forecast?latitude=${encodeURIComponent(place.latitude)}&longitude=${encodeURIComponent(place.longitude)}`),
      getJson(`/api/air-quality?latitude=${encodeURIComponent(place.latitude)}&longitude=${encodeURIComponent(place.longitude)}`)
    ]);
    state.forecast = forecast;
    state.air = air;
    renderDashboard(place);
  } catch (error) {
    showNotice(error.message);
  }
}

function renderDashboard(place) {
  const forecast = state.forecast;
  const current = forecast.current;
  const country = place.country ? `, ${place.country}` : "";
  $("locationName").textContent = `${place.name}${country}`;
  $("updatedAt").textContent = `Updated ${formatTime(current.time)}`;
  $("currentTemp").textContent = `${Math.round(current.temperature_2m)}°C`;
  $("weatherIcon").textContent = weatherIcon(current.weather_code);
  $("weatherText").textContent = weatherText(current.weather_code);
  $("feelsLike").textContent = `${Math.round(current.apparent_temperature)}°C`;
  $("humidity").textContent = `${current.relative_humidity_2m}%`;
  $("wind").textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  $("precipitation").textContent = `${current.precipitation} mm`;

  const now = new Date();
  const hourly = forecast.hourly.time.map((time, i) => ({
    time,
    temperature: forecast.hourly.temperature_2m[i],
    chance: forecast.hourly.precipitation_probability[i],
    code: forecast.hourly.weather_code[i],
    humidity: forecast.hourly.relative_humidity_2m[i],
    wind: forecast.hourly.wind_speed_10m[i]
  })).filter((item) => new Date(item.time) >= new Date(now.getTime() - 60 * 60 * 1000)).slice(0, 24);
  state.hourly = hourly;
  renderHourly();

  const daily = forecast.daily;
  $("dailyForecast").innerHTML = daily.time.map((time, i) => `
    <article class="day-item">
      <strong>${formatDay(time).split(",")[0]}</strong>
      <span>${formatDay(time).split(",").slice(1).join(",").trim()}</span>
      <span class="day-icon">${weatherIcon(daily.weather_code[i])}</span>
      <strong>${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°</strong>
      <span>${daily.precipitation_probability_max[i]}% rain</span>
    </article>
  `).join("");

  const aq = state.air.hourly;
  const aqNowIndex = aq.time.findIndex((time) => new Date(time) >= now);
  const i = aqNowIndex >= 0 ? aqNowIndex : 0;
  const aqi = Math.round(aq.us_aqi[i] ?? 0);
  const [category, color] = aqiCategory(aqi);
  $("aqiValue").textContent = aqi;
  $("aqiValue").style.color = color;
  $("aqiText").textContent = category;
  $("pollutants").textContent = `PM2.5 ${Math.round(aq.pm2_5[i] ?? 0)} µg/m³ · PM10 ${Math.round(aq.pm10[i] ?? 0)} µg/m³`;
  $("dashboard").hidden = false;
}

function renderHourly() {
  const filter = $("hourFilter").value;
  let items = [...state.hourly];
  if (filter === "dry") items = items.filter((item) => item.chance < 20);
  if (filter === "warm") items = items.filter((item) => item.temperature >= 20);
  items.sort((a, b) => state.sortAsc
    ? new Date(a.time) - new Date(b.time)
    : b.temperature - a.temperature);

  $("hourlyForecast").innerHTML = items.length ? items.map((item) => `
    <article class="hour-item">
      <span>${formatTime(item.time)}</span>
      <strong>${weatherIcon(item.code)} ${Math.round(item.temperature)}°C</strong>
      <span>${item.chance}% rain chance</span>
      <span>${item.humidity}% humidity</span>
    </article>
  `).join("") : `<p>No hours match this filter.</p>`;
}

$("searchForm").addEventListener("submit", async (event) => {
  event.preventEvent?.();
  event.preventDefault();
  clearNotice();
  const q = $("searchInput").value.trim();
  if (!q) return;
  try {
    const results = await getJson(`/api/search?q=${encodeURIComponent(q)}`);
    const container = $("searchResults");
    if (!results.length) {
      container.innerHTML = `<button class="result-button" type="button">No matching locations found</button>`;
      container.classList.add("open");
      return;
    }
    container.innerHTML = results.map((place, index) =>
      `<button class="result-button" type="button" role="option" data-index="${index}">
        ${place.name}${place.admin1 ? `, ${place.admin1}` : ""}${place.country ? `, ${place.country}` : ""}
      </button>`
    ).join("");
    container.classList.add("open");
    container.dataset.results = JSON.stringify(results);
  } catch (error) {
    showNotice(error.message);
  }
});

$("searchResults").addEventListener("click", (event) => {
  const button = event.target.closest(".result-button");
  if (!button) return;
  const results = JSON.parse($("searchResults").dataset.results || "[]");
  const place = results[Number(button.dataset.index)];
  $("searchResults").classList.remove("open");
  if (place) loadWeather(place);
});

$("locationButton").addEventListener("click", () => {
  if (!navigator.geolocation) {
    showNotice("Geolocation is not supported by this browser.");
    return;
  }
  $("locationButton").disabled = true;
  navigator.geolocation.getCurrentPosition((position) => {
    $("locationButton").disabled = false;
    loadWeather({
      name: "My location",
      country: "",
      latitude: position.coords.latitude,
      longitude: position.coords.longitude
    });
  }, () => {
    $("locationButton").disabled = false;
    showNotice("Location access was denied or unavailable.");
  }, { timeout: 10_000 });
});

$("hourFilter").addEventListener("change", renderHourly);
$("sortButton").addEventListener("click", () => {
  state.sortAsc = !state.sortAsc;
  $("sortButton").textContent = state.sortAsc ? "Sort: earliest" : "Sort: hottest";
  renderHourly();
});

fetch("/api/health").then((r) => r.json()).then((health) => {
  $("serverBadge").textContent = `Server: ${health.server}`;
}).catch(() => {
  $("serverBadge").textContent = "Server unavailable";
});

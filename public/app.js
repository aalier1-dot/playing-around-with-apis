const state = { reactions: [], events: [], sortDesc: true };
const $ = (id) => document.getElementById(id);

async function getJson(url) {
  const response = await fetch(url);
  let body = {};
  try { body = await response.json(); } catch (_) { }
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

function formatDate(value) {
  if (!value || value.length !== 8) return "Not provided";
  const date = new Date(`${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T12:00:00`);
  return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderReactions() {
  const filter = $("reactionFilter").value;
  let reactions = [...state.reactions];
  if (filter === "common") reactions = reactions.filter((item) => item.count >= 100);
  reactions.sort((a, b) => state.sortDesc ? b.count - a.count : a.count - b.count);

  $("reactionList").innerHTML = reactions.length ? reactions.map((item) =>
    `<article class="hour-item">
      <strong>${escapeHtml(item.term)}</strong>
      <span>${item.count.toLocaleString()} reports</span>
    </article>`
  ).join("") : "<p>No reactions match this filter.</p>";
}

function renderEvents() {
  $("eventList").innerHTML = state.events.slice(0, 20).map((event) => {
    const patient = event.patient || {};
    const reactions = (patient.reaction || []).map((item) => item.reactionmeddrapt).filter(Boolean);
    const drugs = (patient.drug || []).map((item) => item.medicinalproduct).filter(Boolean);
    const serious = event.serious === "1";
    return `<article class="event-item">
      <div>
        <span class="severity ${serious ? "serious" : ""}">${serious ? "Serious report" : "Non-serious report"}</span>
        <h4>${escapeHtml(reactions.slice(0, 3).join(", ") || "Reaction not listed")}</h4>
      </div>
      <dl>
        <div><dt>Received</dt><dd>${formatDate(event.receivedate)}</dd></div>
        <div><dt>Patient</dt><dd>${escapeHtml(patient.patientonsetage || "Age unknown")} / ${escapeHtml(patient.patientsex === "2" ? "Female" : patient.patientsex === "1" ? "Male" : "Unknown")}</dd></div>
        <div><dt>Drug(s)</dt><dd>${escapeHtml(drugs.slice(0, 4).join(", ") || "Not listed")}</dd></div>
        <div><dt>Outcome</dt><dd>${escapeHtml(event.transmissiondate ? "Data transmitted" : "Not reported")}</dd></div>
      </dl>
    </article>`;
  }).join("") || "<p>No individual records were returned.</p>";
}

async function searchDrug(drug) {
  clearNotice();
  $("dashboard").hidden = true;
  $("drugName").textContent = drug;
  $("searchText").textContent = "Loading reported events";

  try {
    const data = await getJson(`/api/drug-safety?q=${encodeURIComponent(drug)}`);
    state.reactions = data.reactions || [];
    state.events = data.results || [];

    const seriousCount = state.events.filter((item) => item.serious === "1").length;
    const dates = state.events.map((item) => item.receivedate).filter((value) => /^\d{8}$/.test(value || "")).sort();
    $("recordCount").textContent = (data.meta?.results?.total || state.events.length).toLocaleString();
    $("seriousCount").textContent = seriousCount.toLocaleString();
    $("reactionCount").textContent = state.reactions.length.toLocaleString();
    $("latestDate").textContent = formatDate(dates.at(-1));
    $("oldestDate").textContent = formatDate(dates[0]);
    $("topReaction").textContent = state.reactions[0]?.term || "No data";
    $("topReactionCount").textContent = state.reactions[0] ? `${state.reactions[0].count.toLocaleString()} reports` : "";
    $("searchText").textContent = `${state.events.length} recent records shown`;
    renderReactions();
    renderEvents();
    $("dashboard").hidden = false;
  } catch (error) {
    showNotice(error.message);
  }
}

$("searchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const drug = $("searchInput").value.trim();
  if (drug) searchDrug(drug);
});
$("exampleButton").addEventListener("click", () => {
  $("searchInput").value = "aspirin";
  searchDrug("aspirin");
});

$("reactionFilter").addEventListener("change", renderReactions);
$("sortButton").addEventListener("click", () => {
  state.sortDesc = !state.sortDesc;
  $("sortButton").textContent = state.sortDesc ? "Sort: most frequent" : "Sort: least frequent";
  renderReactions();
});

fetch("/api/health").then((r) => r.json()).then((health) => {
  $("serverBadge").textContent = `Server: ${health.server}`;
}).catch(() => {
  $("serverBadge").textContent = "Server unavailable";
}); 
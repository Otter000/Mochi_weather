import "./style.css";

const $city = document.querySelector("#city");
const $btn = document.querySelector("#btn");
const $status = document.querySelector("#status");
const $out = document.querySelector("#out");
const $mascot = document.querySelector("#mascot");
const $summary = document.querySelector("#summary");

function pickTempBand(t) {
  if (t <= -5) return "freezing";
  if (t < 5) return "cold";
  if (t < 18) return "mild";
  if (t < 28) return "warm";
  return "hot";
}

function pickSky(cur) {
  const code = Number(cur.weather_code);
  const cloud = Number(cur.cloud_cover_pct ?? 0);
  const snow = Number(cur.precipitation?.snowfall_cm ?? 0);
  const rain = Number(cur.precipitation?.rain_mm ?? 0) + Number(cur.precipitation?.showers_mm ?? 0);
  const precip = Number(cur.precipitation?.precipitation_mm ?? 0);

  if ([95, 96, 99].includes(code)) return "storm";
  if ([45, 48].includes(code)) return "fog";
  if (snow > 0.05) return "snow";
  if (rain > 0.1 || precip > 0.2) return "rain";
  if (cloud >= 70) return "cloudy";
  return "clear";
}

function mascotFile(sky, temp) {
  if (sky === "storm") return "/mascots/storm_any.png";
  if (sky === "fog") return "/mascots/fog_any.png";
  if (sky === "snow") return "/mascots/snow_cold.png";
  if (sky === "rain") return "/mascots/rain_mild.png";
  if (sky === "cloudy") return "/mascots/cloudy_mild.png";
  if (sky === "clear") return "/mascots/clear_hot.png";
  return `/mascots/${sky}_${temp}.png`;
}

async function run() {
  const city = $city.value.trim();
  if (!city) return;

  $status.textContent = "⏳ Calling the contract...";
  $summary.textContent = "";
  $out.textContent = "";
  $mascot.src = "";
  $mascot.classList.remove("show");

  const r = await fetch("weather", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ city }),
  });

  const raw = await r.text();

let data;
try {
  data = raw ? JSON.parse(raw) : null;
} catch {
  data = null;
}

if (!r.ok) {
  $status.textContent = `❌ Помилка сервера (${r.status}): ${raw || "empty response"}`;
  return;
}

if (!data) {
  $status.textContent = `❌ Сервер повернув не-JSON: ${raw || "empty response"}`;
  return;
}


  const w = data.weather;
  $status.textContent = `✅ FINALIZED: ${data.hash}`;

  $out.textContent = JSON.stringify(w, null, 2);

  const cur = w.current ?? {};
  const apparent = Number(cur.apparent_temperature_c ?? cur.temperature_c ?? 0);
  const tempBand = pickTempBand(apparent);
  const sky = pickSky(cur);

  $mascot.src = mascotFile(sky, tempBand);
  requestAnimationFrame(() => $mascot.classList.add("show"));

  $summary.textContent =
    `${w.resolved?.name ?? w.query_city}: now ${cur.temperature_c}°C (feeling ${cur.apparent_temperature_c}°C)\n` +
    `Type: ${sky}, regime: ${tempBand}`;
}

$btn.addEventListener("click", () =>
  run().catch((e) => {
    console.error(e);
    $status.textContent = `❌ ${e?.message ?? String(e)}`;
  })
);

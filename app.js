"use strict";

const category = document.querySelector("#category");
const search = document.querySelector("#search");
const chooser = document.querySelector("#listing");
const status = document.querySelector("#status");
const rows = document.querySelector("#rows");
const detail = document.querySelector("#detail");
const labels = { team: "Team seeking players", coach: "Lesson coach", player: "Player seeking team" };
let listings = [];
let markers = new Map();
let map;
let markerLayer;

if (window.L) {
  map = L.map("map").setView([33.749, -84.388], 9);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);
} else {
  document.querySelector("#map").textContent = "Map unavailable. Check your internet connection.";
}

function title(item) {
  return item.kind === "player" ? "Anonymous player request" : item.name;
}

function addDetail(list, label, value, url) {
  if (!value) return;
  const dt = document.createElement("dt");
  dt.textContent = label;
  const dd = document.createElement("dd");
  if (url) {
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) return;
      const link = document.createElement("a");
      link.href = parsed.href;
      link.textContent = value;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      dd.append(link);
    } catch { return; }
  } else {
    dd.textContent = value;
  }
  list.append(dt, dd);
}

function selectListing(item) {
  chooser.value = item.id;
  detail.replaceChildren();
  const heading = document.createElement("h2");
  heading.textContent = title(item);
  const list = document.createElement("dl");
  addDetail(list, "Type", labels[item.kind]);
  for (const [label, key] of [
    ["Age group", "age_group"], ["Level", "level"], ["Positions", "positions"],
    ["Location", "location"], ["Posted", "post_date"], ["Event date", "event_date"],
    ["Event time", "event_time"], ["Phone", "phone"], ["Email", "email"]
  ]) addDetail(list, label, item[key]);
  addDetail(list, "Website", item.website, item.website);
  addDetail(list, "Original source", item.source_url, item.source_url);
  detail.append(heading, list);
  const marker = markers.get(item.id);
  if (marker && map) {
    map.setView(marker.getLatLng(), 12);
    marker.openPopup();
  }
}

function render() {
  const query = search.value.trim().toLowerCase();
  const filtered = listings.filter(item =>
    (category.value === "all" || item.kind === category.value) &&
    [item.name, item.age_group, item.level, item.positions, item.location].some(
      value => (value || "").toLowerCase().includes(query)
    )
  );
  chooser.replaceChildren(new Option("Select a listing", ""));
  rows.replaceChildren();
  detail.replaceChildren();
  const heading = document.createElement("h2");
  heading.textContent = "Listing details";
  const prompt = document.createElement("p");
  prompt.textContent = "Select a listing or map marker to see details.";
  detail.append(heading, prompt);
  if (markerLayer) {
    map.closePopup();
    markerLayer.clearLayers();
  }
  markers = new Map();
  for (const item of filtered) {
    chooser.add(new Option(`${title(item)} — ${item.location}`, item.id));
    const row = document.createElement("tr");
    const typeCell = document.createElement("td");
    typeCell.textContent = labels[item.kind];
    row.append(typeCell);
    const nameCell = document.createElement("td");
    const button = document.createElement("button");
    button.className = "link";
    button.textContent = title(item);
    button.addEventListener("click", () => selectListing(item));
    nameCell.append(button);
    row.append(nameCell);
    for (const key of ["age_group", "level", "positions", "location", "post_date"]) {
      const cell = document.createElement("td");
      cell.textContent = item[key] || "—";
      row.append(cell);
    }
    rows.append(row);
    if (markerLayer && item.kind !== "player" &&
        Number.isFinite(item.latitude) && Number.isFinite(item.longitude)) {
      const marker = L.marker([item.latitude, item.longitude]).addTo(markerLayer);
      const popup = document.createElement("span");
      popup.textContent = title(item);
      marker.bindPopup(popup);
      marker.on("click", () => selectListing(item));
      markers.set(item.id, marker);
    }
  }
  status.textContent = `${filtered.length} listing${filtered.length === 1 ? "" : "s"} shown.`;
}

category.addEventListener("change", render);
search.addEventListener("input", render);
chooser.addEventListener("change", () => {
  const item = listings.find(entry => entry.id === chooser.value);
  if (item) selectListing(item);
});

fetch("listings.json").then(response => {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}).then(data => {
  const today = new Date();
  const currentDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  listings = data.listings.filter(item => {
    const posted = Date.parse(`${item.post_date}T00:00:00Z`);
    return Number.isFinite(posted) && posted <= currentDay && currentDay - posted <= 90 * 86400000;
  });
  render();
}).catch(error => {
  status.textContent = `Unable to load listings: ${error.message}. Serve this folder over HTTP.`;
});

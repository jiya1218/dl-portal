// ─────────────────────────────────────────────
//  CONFIG — your deployed Apps Script Web App
// ─────────────────────────────────────────────
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzg81yY4jWdq3-6_g2dB8Oyjc6VFdqV_P_MUZ3ncsIOj7g6T1yeBdDLlQ9CtGtxnAZxew/exec";

// Sheet tab names exactly as in your Google Sheet
const FALLBACK_SHEETS = ["Phase1", "Phase2"];
const DISCOVERY_PREFIXES = ["Phase", "Sheet"];
const DISCOVERY_MAX_INDEX = 25;

// ─────────────────────────────────────────────
//  STATE
// ─────────────────────────────────────────────
let state = {
  activeSheet: null,
  sheetNames: [...FALLBACK_SHEETS],
  rows: [],          // raw data from API
  filtered: [],      // after search
  headers: [],
  search: "",
  loading: false
};

// ─────────────────────────────────────────────
//  INIT
// ─────────────────────────────────────────────
window.addEventListener("DOMContentLoaded", () => {
  initEntryScreen();
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") hideModal();
});

let appInitialized = false;
let autoRefreshTimer = null;

function initEntryScreen() {
  const enterBtn = document.getElementById("enter-btn");
  const entry = document.getElementById("entry-screen");

  if (!enterBtn || !entry) {
    // Fallback: if entry elements are missing, load app directly.
    showSheetSelector();
    openSheet(getSheetNames()[0]);
    return;
  }

  const openPortal = () => {
    if (entry.classList.contains("is-entering")) return;

    entry.classList.add("is-entering");

    setTimeout(() => {
      entry.style.display = "none";
      showSheetSelector();
    }, 650);
  };

  enterBtn.addEventListener("click", openPortal);
  enterBtn.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") openPortal();
  });
}

async function showSheetSelector() {
  const screen = document.getElementById("sheet-screen");
  if (!screen) return;

  await refreshSheetNames();
  buildSheetOptions();
  screen.classList.remove("is-hidden");
  requestAnimationFrame(() => screen.classList.add("is-visible"));
}

function hideSheetSelector() {
  const screen = document.getElementById("sheet-screen");
  if (!screen) return;

  screen.classList.remove("is-visible");
  setTimeout(() => screen.classList.add("is-hidden"), 320);
}

function buildSheetOptions() {
  const wrap = document.getElementById("sheet-options");
  if (!wrap) return;

  wrap.innerHTML = "";
  getSheetNames().forEach((name, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sheet-option-btn";
    btn.innerHTML = `<span class="sheet-option-index">${i + 1}</span><span>${escHtml(name)}</span>`;
    btn.onclick = () => openSheet(name);
    wrap.appendChild(btn);
  });
}

function getSheetNames() {
  return state.sheetNames.length ? state.sheetNames : [...FALLBACK_SHEETS];
}

async function refreshSheetNames() {
  const names = await fetchSheetNames();
  if (!names.length) return;

  const wasChanged = JSON.stringify(names) !== JSON.stringify(state.sheetNames);
  state.sheetNames = names;

  if (!state.activeSheet || !names.includes(state.activeSheet)) {
    state.activeSheet = names[0];
  }

  if (wasChanged) {
    buildSheetOptions();
    buildNav();
  }
}

async function fetchSheetNames() {
  const actions = [
    "get_sheets",
    "list_sheets",
    "sheets",
    "get_sheet_names",
    "sheet_names",
    "get_phases",
    "list_phases"
  ];

  for (const action of actions) {
    try {
      const url = `${WEB_APP_URL}?action=${encodeURIComponent(action)}`;
      const res = await fetch(url);
      if (!res.ok) continue;

      const payload = await res.json();
      const parsed = normalizeSheetList(payload);
      if (parsed.length) return parsed;
    } catch (_err) {
      // Try the next supported action shape.
    }
  }

  return discoverSheetNames();
}

async function discoverSheetNames() {
  const candidateNames = new Set(FALLBACK_SHEETS);

  DISCOVERY_PREFIXES.forEach(prefix => {
    for (let i = 1; i <= DISCOVERY_MAX_INDEX; i += 1) {
      candidateNames.add(`${prefix}${i}`);
    }
  });

  const discovered = await Promise.all(
    [...candidateNames].map(async name => {
      try {
        const url = `${WEB_APP_URL}?phase=${encodeURIComponent(name)}&action=get_all`;
        const res = await fetch(url);
        if (!res.ok) return null;

        const payload = await res.json();
        if (Array.isArray(payload) && payload.length > 0) return name;
      } catch (_err) {
        // Ignore invalid or unreachable candidates.
      }

      return null;
    })
  );

  const names = [...new Set(discovered.filter(Boolean))];
  return names.length ? names : [...FALLBACK_SHEETS];
}

function normalizeSheetList(payload) {
  if (Array.isArray(payload) && payload.every(x => typeof x === "string")) {
    return payload.filter(Boolean);
  }

  if (!payload || typeof payload !== "object") return [];

  const list =
    (Array.isArray(payload.sheets) && payload.sheets) ||
    (Array.isArray(payload.sheetNames) && payload.sheetNames) ||
    [];

  const names = list
    .map(item => {
      if (typeof item === "string") return item;
      if (item && typeof item.name === "string") return item.name;
      if (item && typeof item.sheet === "string") return item.sheet;
      return "";
    })
    .filter(Boolean);

  return [...new Set(names)];
}

function openSheet(name) {
  const appRoot = document.getElementById("app-root");
  if (!appRoot || !name) return;

  hideSheetSelector();
  appRoot.classList.remove("is-hidden");
  requestAnimationFrame(() => appRoot.classList.add("is-ready"));
  startPortal(name);
}

function backToPhases() {
  const appRoot = document.getElementById("app-root");
  if (appRoot) {
    appRoot.classList.remove("is-ready");
    setTimeout(() => appRoot.classList.add("is-hidden"), 280);
  }

  stopAutoRefresh();
  showSheetSelector();
}

function startPortal(initialSheet) {
  if (initialSheet) state.activeSheet = initialSheet;
  if (!state.activeSheet) state.activeSheet = getSheetNames()[0];

  if (!appInitialized) appInitialized = true;
  refreshSheetNames();
  buildNav();
  loadSheet();
  startAutoRefresh();
}

function goToAdjacentSheet(step) {
  const names = getSheetNames();
  if (!names.length) return;

  const idx = names.indexOf(state.activeSheet);
  const current = idx < 0 ? 0 : idx;
  const next = (current + step + names.length) % names.length;
  state.activeSheet = names[next];
  buildNav();
  loadSheet();
}

function startAutoRefresh() {
  if (autoRefreshTimer) clearInterval(autoRefreshTimer);

  autoRefreshTimer = setInterval(async () => {
    await refreshSheetNames();

    // Avoid overlapping requests if a fetch is already running.
    if (!state.loading) {
      loadSheet({ silent: true, preserveScroll: true, keepSearch: true });
    }
  }, 30000);
}

function stopAutoRefresh() {
  if (!autoRefreshTimer) return;
  clearInterval(autoRefreshTimer);
  autoRefreshTimer = null;
}

// ─────────────────────────────────────────────
//  SIDEBAR
// ─────────────────────────────────────────────
function buildNav() {
  const nav = document.getElementById("sheet-nav");
  nav.innerHTML = "";
  const names = getSheetNames();
  if (!names.length) return;

  names.forEach(name => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = `nav-item ${name === state.activeSheet ? "active" : ""}`;
    el.innerHTML = `<div class="nav-dot"></div><span>${escHtml(name)}</span>`;
    el.onclick = () => {
      if (name === state.activeSheet) return;
      state.activeSheet = name;
      buildNav();
      loadSheet({ preserveScroll: false, keepSearch: false });
    };
    nav.appendChild(el);
  });
}

// ─────────────────────────────────────────────
//  FETCH DATA FROM APPS SCRIPT
// ─────────────────────────────────────────────
async function loadSheet(options = {}) {
  if (!state.activeSheet) return;

  const {
    silent = false,
    preserveScroll = false,
    keepSearch = false
  } = options;

  const tableWrap = document.getElementById("table-wrap");
  const searchInput = document.getElementById("search-input");
  const savedWindowX = window.scrollX;
  const savedWindowY = window.scrollY;
  const savedTableLeft = tableWrap ? tableWrap.scrollLeft : 0;
  const savedTableTop = tableWrap ? tableWrap.scrollTop : 0;

  if (!silent) setLoading(true);
  const btn = document.getElementById("btn-refresh");
  btn.classList.add("spinning");

  try {
    const url = `${WEB_APP_URL}?phase=${encodeURIComponent(state.activeSheet)}&action=get_all`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();

    if (!Array.isArray(json)) throw new Error("Server returned: " + JSON.stringify(json));

    state.rows = json;
    state.headers = json.length > 0 ? Object.keys(json[0]) : [];

    if (!keepSearch) {
      state.search = "";
      if (searchInput) searchInput.value = "";
    }

    applySearch();
    renderAll();
    if (!silent) setLoading(false);
    showError(null);

    if (preserveScroll) {
      requestAnimationFrame(() => {
        if (tableWrap) {
          tableWrap.scrollLeft = savedTableLeft;
          tableWrap.scrollTop = savedTableTop;
        }
        window.scrollTo(savedWindowX, savedWindowY);
      });
    }

  } catch (err) {
    if (!silent) setLoading(false);
    showError("Failed to load data: " + err.message);
  }

  btn.classList.remove("spinning");
  updateHeaderSub();
}

// ─────────────────────────────────────────────
//  SEARCH
// ─────────────────────────────────────────────
function doSearch(val) {
  state.search = val.toLowerCase();
  applySearch();
  renderTable();
  buildStats();
}

function applySearch() {
  if (!state.search) {
    state.filtered = state.rows;
    return;
  }
  state.filtered = state.rows.filter(row =>
    Object.values(row).some(v => String(v).toLowerCase().includes(state.search))
  );
}

// ─────────────────────────────────────────────
//  RENDER ALL
// ─────────────────────────────────────────────
function renderAll() {
  document.getElementById("sheet-title").textContent = state.activeSheet;
  buildStats();
  renderTable();
}

// ─────────────────────────────────────────────
//  STATS BAR
// ─────────────────────────────────────────────
function buildStats() {
  const total = state.filtered.length;

  document.getElementById("stats-bar").innerHTML = `
    <div class="stat-card"><div class="stat-dot gray"></div><span class="stat-label">Total rows</span><span class="stat-val">${total}</span></div>
    <div class="stat-card"><div class="stat-dot blue"></div><span class="stat-label">Total columns</span><span class="stat-val">${state.headers.length}</span></div>
  `;
}

// ─────────────────────────────────────────────
//  TABLE
// ─────────────────────────────────────────────
function renderTable() {
  const wrap = document.getElementById("table-wrap");
  const empty = document.getElementById("empty-state");

  if (state.filtered.length === 0) {
    empty.style.display = "block";
    document.getElementById("data-table").style.display = "none";
  } else {
    empty.style.display = "none";
    document.getElementById("data-table").style.display = "";
  }

  // Header
  document.getElementById("thead").innerHTML = `
    <tr>
      <th>#</th>
      ${state.headers.map(h => `<th>${h}</th>`).join("")}
    </tr>
  `;

  // Body
  document.getElementById("tbody").innerHTML = state.filtered.map((row, i) => `
    <tr onclick="showModal(${i})">
      <td class="row-num">${i + 1}</td>
      ${state.headers.map(h => {
        const val = row[h] == null ? "" : String(row[h]);

        // Photo URL column
        if (h.toLowerCase().includes("photo") && val.startsWith("http")) {
          return `<td><img class="photo-thumb" src="${val}" alt="photo" onerror="this.style.display='none'"/></td>`;
        }

        // Status column — badge
        if (h === "Status") {
          const cls = statusClass(val);
          return `<td><span class="badge ${cls}">${val || "—"}</span></td>`;
        }

        // Timestamp — format nicely
        if (h === "Timestamp" && val) {
          const d = new Date(val);
          const nice = isNaN(d) ? val : d.toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" });
          return `<td>${nice}</td>`;
        }

        return `<td title="${escHtml(val)}">${escHtml(val) || "—"}</td>`;
      }).join("")}
    </tr>
  `).join("");
}

function statusClass(val) {
  const v = (val || "").toLowerCase();
  if (v.includes("active") && !v.includes("inactive")) return "badge-active";
  if (v.includes("inactive")) return "badge-inactive";
  if (v.includes("pending") || v.includes("process")) return "badge-pending";
  return "badge-default";
}

function escHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ─────────────────────────────────────────────
//  ROW DETAIL MODAL
// ─────────────────────────────────────────────
function showModal(i) {
  const row = state.filtered[i];
  if (!row) return;

  document.getElementById("modal-title").textContent =
    row["Name"] || row["DL Number"] || `Row ${i + 1}`;

  const photoKey = Object.keys(row).find(k => k.toLowerCase().includes("photo"));
  const photoUrl = photoKey ? row[photoKey] : null;

  let bodyHtml = "";

  if (photoUrl && photoUrl.startsWith("http")) {
    bodyHtml += `<div class="modal-field full" style="align-items:flex-start">
      <span class="modal-field-label">Photo</span>
      <img class="modal-photo" src="${photoUrl}" alt="Photo" onerror="this.style.display='none'"/>
    </div>`;
  }

  state.headers.forEach(h => {
    if (h.toLowerCase().includes("photo")) return;
    const val = row[h] == null ? "" : String(row[h]);
    let displayVal = val || "—";

    if (h === "Timestamp" && val) {
      const d = new Date(val);
      displayVal = isNaN(d) ? val : d.toLocaleString("en-IN");
    }

    if (h === "Status") {
      const cls = statusClass(val);
      displayVal = `<span class="badge ${cls}">${escHtml(val) || "—"}</span>`;
    } else {
      displayVal = `<span>${escHtml(displayVal)}</span>`;
    }

    const isLong = val.length > 40;
    bodyHtml += `<div class="modal-field ${isLong ? "full" : ""}">
      <span class="modal-field-label">${escHtml(h)}</span>
      <div class="modal-field-val">${displayVal}</div>
    </div>`;
  });

  document.getElementById("modal-body").innerHTML = bodyHtml;
  document.getElementById("modal-overlay").style.display = "flex";
}

function hideModal() {
  document.getElementById("modal-overlay").style.display = "none";
}

function closeModalOut(e) {
  if (e.target === document.getElementById("modal-overlay")) hideModal();
}

// ─────────────────────────────────────────────
//  UI HELPERS
// ─────────────────────────────────────────────
function setLoading(on) {
  document.getElementById("loading").style.display = on ? "flex" : "none";
  document.getElementById("table-wrap").style.display = on ? "none" : "";
  state.loading = on;
}

function showError(msg) {
  const box = document.getElementById("error-box");
  if (msg) {
    document.getElementById("error-msg").textContent = msg;
    box.style.display = "flex";
    document.getElementById("table-wrap").style.display = "none";
  } else {
    box.style.display = "none";
  }
}

function updateHeaderSub() {
  const now = new Date();
  document.getElementById("header-sub").textContent =
    "Last refreshed: " + now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

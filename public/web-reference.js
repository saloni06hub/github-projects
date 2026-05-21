/*
  Web References page
  - Fetches similar, license-friendly images from Wikimedia Commons
  - No API key required

  URL format:
    /web-reference.html?q=portrait&back=/product.html?... 
*/

const $ = (sel) => document.querySelector(sel);

const grid = $("#webGrid");
const statusEl = $("#webStatus");
const emptyEl = $("#webEmpty");
const queryLabel = $("#queryLabel");
const qInput = $("#q");

function safeText(value) {
  return String(value ?? "").trim();
}

function setStatus(message) {
  statusEl.textContent = message || "";
}

function getParam(name) {
  const url = new URL(window.location.href);
  return url.searchParams.get(name);
}

function setParam(name, value) {
  const url = new URL(window.location.href);
  if (!value) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  window.history.replaceState({}, "", url);
}

function renderResults(items) {
  grid.innerHTML = "";

  if (!Array.isArray(items) || items.length === 0) {
    emptyEl.hidden = false;
    return;
  }

  emptyEl.hidden = true;

  for (const item of items) {
    const card = document.createElement("a");
    card.className = "card";
    card.href = item.pageUrl;
    card.setAttribute("aria-label", `Open source page for ${item.title}`);

    const wrap = document.createElement("div");
    wrap.className = "card__imageWrap";

    const img = document.createElement("img");
    img.className = "card__image";
    img.src = item.thumbUrl;
    img.alt = item.title;
    img.loading = "lazy";

    wrap.appendChild(img);

    const body = document.createElement("div");
    body.className = "card__body";

    const title = document.createElement("h3");
    title.className = "card__title";
    title.textContent = item.title;

    const sub = document.createElement("p");
    sub.className = "card__sub";

    const left = document.createElement("span");
    left.textContent = "Web reference";

    const right = document.createElement("span");
    right.className = "card__price";
    right.textContent = "Open";

    sub.appendChild(left);
    sub.appendChild(right);

    body.appendChild(title);
    body.appendChild(sub);

    card.appendChild(wrap);
    card.appendChild(body);

    grid.appendChild(card);
  }
}

async function searchCommons(query) {
  const q = safeText(query);
  queryLabel.textContent = q || "—";

  if (!q) {
    setStatus("Type a search term to find similar web references.");
    renderResults([]);
    return;
  }

  setStatus("Searching Wikimedia Commons…");

  // Use the Commons API with origin=* for CORS.
  async function runSearch(searchText) {
    const endpoint = new URL("https://commons.wikimedia.org/w/api.php");
    endpoint.searchParams.set("action", "query");
    endpoint.searchParams.set("format", "json");
    endpoint.searchParams.set("origin", "*");

    // Restrict results to File namespace (6) so we actually get images.
    endpoint.searchParams.set("generator", "search");
    endpoint.searchParams.set("gsrnamespace", "6");
    endpoint.searchParams.set("gsrsearch", searchText);
    endpoint.searchParams.set("gsrlimit", "24");

    endpoint.searchParams.set("prop", "imageinfo");
    endpoint.searchParams.set("iiprop", "url");
    endpoint.searchParams.set("iiurlwidth", "720");

    const res = await fetch(endpoint.toString(), { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("Search failed");
    const data = await res.json();
    const pages = data?.query?.pages ? Object.values(data.query.pages) : [];

    return pages
      .map((p) => {
        const title = safeText(p.title).replace(/^File:/i, "");
        const info = Array.isArray(p.imageinfo) ? p.imageinfo[0] : null;
        const thumbUrl = info?.thumburl;
        const descriptionUrl = info?.descriptionurl;
        if (!thumbUrl || !descriptionUrl) return null;

        return {
          title,
          thumbUrl,
          pageUrl: descriptionUrl
        };
      })
      .filter(Boolean);
  }

  try {
    // First pass: try the exact user query.
    let items = await runSearch(q);

    // Second pass fallback: add “drawing” to get better matches for art.
    if (items.length === 0) {
      items = await runSearch(`drawing ${q}`);
    }

    renderResults(items);
    setStatus(items.length ? "" : "No results found. Try another keyword (portrait, flower, sketch, eye)." );
  } catch {
    setStatus("Could not fetch web references. Check your internet connection and try again.");
    renderResults([]);
  }
}

function init() {
  const back = getParam("back");
  if (back) {
    $("#backLink").href = back;
  } else {
    $("#backLink").href = "/";
  }

  const initialQ = safeText(getParam("q"));
  qInput.value = initialQ;

  $("#searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const nextQ = safeText(qInput.value);
    setParam("q", nextQ);
    searchCommons(nextQ);
  });

  searchCommons(initialQ);
}

init();

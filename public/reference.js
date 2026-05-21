/*
  Reference Gallery page
  - Shows all files from your local `art gallery/` folder
  - Lets you import them into the main gallery (as $0.00 placeholders)
*/

const $ = (sel) => document.querySelector(sel);

const refGrid = $("#refGrid");
const refStatus = $("#refStatus");
const refCount = $("#refCount");
const refEmpty = $("#refEmpty");

function safeText(value) {
  return String(value ?? "").trim();
}

function pluralize(count, singular, plural) {
  return count === 1 ? singular : plural;
}

function setStatus(message) {
  refStatus.textContent = message || "";
}

function renderReferences(items) {
  refGrid.innerHTML = "";

  if (!Array.isArray(items) || items.length === 0) {
    refEmpty.hidden = false;
    refCount.textContent = "0 images";
    return;
  }

  refEmpty.hidden = true;
  refCount.textContent = `${items.length} ${pluralize(items.length, "image", "images")}`;

  for (const img of items) {
    const href = `/product.html?img=${encodeURIComponent(img.url)}&title=${encodeURIComponent(img.filename)}`;

    const card = document.createElement("a");
    card.className = "card";
    card.href = href;
    card.setAttribute("aria-label", `Preview ${safeText(img.filename)}`);

    const wrap = document.createElement("div");
    wrap.className = "card__imageWrap";

    const el = document.createElement("img");
    el.className = "card__image";
    el.src = img.url;
    el.alt = img.filename;
    el.loading = "lazy";

    wrap.appendChild(el);

    const body = document.createElement("div");
    body.className = "card__body";

    const title = document.createElement("h3");
    title.className = "card__title";
    title.textContent = safeText(img.filename);

    const sub = document.createElement("p");
    sub.className = "card__sub";

    const left = document.createElement("span");
    left.textContent = "Reference";

    const right = document.createElement("span");
    right.className = "card__price";
    right.textContent = "Preview";

    sub.appendChild(left);
    sub.appendChild(right);

    body.appendChild(title);
    body.appendChild(sub);

    card.appendChild(wrap);
    card.appendChild(body);

    refGrid.appendChild(card);
  }
}

async function fetchReferences() {
  setStatus("Loading reference images…");

  try {
    const res = await fetch("/api/references", { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("Failed to load references.");

    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items : [];

    renderReferences(items);
    setStatus(items.length ? "" : "No images found in the art gallery folder.");
  } catch {
    // Keep the static HTML fallback grid visible if the API is unavailable.
    setStatus("Could not load references from the server (showing embedded list). Is the server running?");
  }
}

async function importAllReferences() {
  const btn = $("#importAll");
  btn.disabled = true;
  const oldText = btn.textContent;
  btn.textContent = "Importing…";

  try {
    const res = await fetch("/api/artworks/import-references", {
      method: "POST",
      headers: { Accept: "application/json" }
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || "Import failed.");
    }

    setStatus(`Imported ${data.imported || 0} reference images into the main gallery.`);
  } catch (err) {
    setStatus(err.message || "Import failed.");
  } finally {
    btn.disabled = false;
    btn.textContent = oldText;
  }
}

$("#refRefresh").addEventListener("click", fetchReferences);
$("#importAll").addEventListener("click", importAllReferences);

fetchReferences();

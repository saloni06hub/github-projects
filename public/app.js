/*
  Frontend logic (vanilla JS)
  - Loads artworks from GET /api/artworks
  - Uploads new artwork to POST /api/artworks (multipart/form-data)
  - Renders a card-based gallery, and opens details in a dialog
*/

const $ = (sel) => document.querySelector(sel);

const gallerySection = $("#gallerySection");

const grid = $("#grid");
const statusEl = $("#status");
const countEl = $("#count");
const emptyEl = $("#empty");

const uploadDialog = $("#uploadDialog");
const uploadForm = $("#uploadForm");
const uploadError = $("#uploadError");

const detailDialog = $("#detailDialog");
const detailTitle = $("#detailTitle");
const detailMeta = $("#detailMeta");
const detailImage = $("#detailImage");
const detailArtist = $("#detailArtist");
const detailPrice = $("#detailPrice");

const detailRatingStars = $("#detailRatingStars");
const detailRating = $("#detailRating");
const detailAddress = $("#detailAddress");
const detailOpenProduct = $("#detailOpenProduct");
const detailCheckoutBtn = $("#detailCheckout");
const detailCheckoutNote = $("#detailCheckoutNote");

let activeDetailArtwork = null;

const statArtworks = $("#statArtworks");
const statReferences = $("#statReferences");
const statStatus = $("#statStatus");

const prefersReducedMotion =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function setStatus(message) {
  if (!statusEl) return;
  statusEl.textContent = message || "";
}

function formatPriceUSD(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return `$${value}`;
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(num);
}

function pluralize(count, singular, plural) {
  if (count === 1) return singular;
  return plural;
}

function openDialog(dialogEl) {
  if (typeof dialogEl.showModal === "function") {
    dialogEl.showModal();
  } else {
    // Very old browsers: degrade gracefully
    dialogEl.setAttribute("open", "");
  }
}

function closeDialog(dialogEl) {
  if (typeof dialogEl.close === "function") {
    dialogEl.close();
  } else {
    dialogEl.removeAttribute("open");
  }
}

function safeText(value) {
  return String(value ?? "").trim();
}

function hashStringToUnit(value) {
  // Deterministic 0..1 from a string (stable across reloads)
  const s = safeText(value);
  let hash = 2166136261;
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const u32 = hash >>> 0;
  return u32 / 4294967295;
}

function ratingForArtwork(art) {
  const base = hashStringToUnit(`${safeText(art?.imageUrl)}|${safeText(art?.title)}`);
  // 3.8 .. 5.0
  const rating = 3.8 + base * 1.2;
  return Math.max(3.8, Math.min(5.0, rating));
}

function starsForRating(rating) {
  const r = Number(rating);
  if (!Number.isFinite(r)) return "★★★★★";
  const filled = Math.max(0, Math.min(5, Math.round(r)));
  return "★★★★★".slice(0, filled) + "☆☆☆☆☆".slice(0, 5 - filled);
}

function setStat(el, value) {
  if (!el) return;
  el.textContent = value;
}

function animateNumber(el, targetNumber) {
  if (!el) return;
  if (prefersReducedMotion) {
    el.textContent = String(targetNumber);
    return;
  }

  const start = Number.parseInt(el.textContent, 10);
  const from = Number.isFinite(start) ? start : 0;
  const to = Math.max(0, Number(targetNumber) || 0);
  const durationMs = 520;
  const startTs = performance.now();

  const tick = (now) => {
    const t = Math.min(1, (now - startTs) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = Math.round(from + (to - from) * eased);
    el.textContent = String(current);
    if (t < 1) requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

function renderCards(items) {
  if (!grid || !emptyEl || !countEl) return;

  grid.innerHTML = "";

  if (!Array.isArray(items) || items.length === 0) {
    emptyEl.hidden = false;
    countEl.textContent = `0 artworks`;
    return;
  }

  emptyEl.hidden = true;
  countEl.textContent = `${items.length} ${pluralize(items.length, "artwork", "artworks")}`;

  for (const art of items) {
    const card = document.createElement("article");
    card.className = "card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Open details for ${safeText(art.title)}`);

    const imgWrap = document.createElement("div");
    imgWrap.className = "card__imageWrap";

    const img = document.createElement("img");
    img.className = "card__image";
    img.src = art.imageUrl;
    img.alt = safeText(art.title) || "Artwork";
    img.loading = "lazy";

    imgWrap.appendChild(img);

    const body = document.createElement("div");
    body.className = "card__body";

    const title = document.createElement("h3");
    title.className = "card__title";
    title.textContent = safeText(art.title);

    const sub = document.createElement("p");
    sub.className = "card__sub";

    const artist = document.createElement("span");
    artist.textContent = safeText(art.artist);

    const price = document.createElement("span");
    price.className = "card__price";
    price.textContent = formatPriceUSD(art.price);

    sub.appendChild(artist);
    sub.appendChild(price);

    body.appendChild(title);
    body.appendChild(sub);

    card.appendChild(imgWrap);
    card.appendChild(body);

    const open = () => openDetail(art);
    card.addEventListener("click", open);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });

    grid.appendChild(card);
  }
}

function openDetail(art) {
  activeDetailArtwork = art;

  detailTitle.textContent = safeText(art.title) || "Artwork";
  detailMeta.textContent = `${safeText(art.artist)} • ${formatPriceUSD(art.price)}`;

  detailArtist.textContent = safeText(art.artist);
  detailPrice.textContent = formatPriceUSD(art.price);

  detailImage.src = art.imageUrl;
  detailImage.alt = safeText(art.title) || "Artwork";

  // Rating + stars
  const rating = ratingForArtwork(art);
  if (detailRating) detailRating.textContent = `${rating.toFixed(1)} / 5.0`;
  if (detailRatingStars) detailRatingStars.textContent = starsForRating(rating);

  // Product page deep link
  if (detailOpenProduct) {
    const params = new URLSearchParams();
    params.set("img", safeText(art.imageUrl));
    params.set("title", safeText(art.title) || "Artwork");
    detailOpenProduct.href = `/product.html?${params.toString()}`;
  }

  // Reset checkout note
  if (detailCheckoutNote) detailCheckoutNote.textContent = "";

  openDialog(detailDialog);
}

function getSelectedPaymentMode() {
  const el = document.querySelector('input[name="payMode"]:checked');
  return safeText(el?.value) || "UPI";
}

function handleDetailCheckout() {
  if (!detailCheckoutNote) return;

  const address = safeText(detailAddress?.value);
  if (!address) {
    detailCheckoutNote.textContent = "Please enter an address to continue.";
    return;
  }

  const payMode = getSelectedPaymentMode();
  const title = safeText(activeDetailArtwork?.title) || "Artwork";

  detailCheckoutNote.textContent = `Checkout saved (demo): ${title} • ${payMode} • Address received.`;
}

async function fetchArtworks() {
  if (!grid || !emptyEl || !countEl) return;

  setStatus("Loading artworks…");

  try {
    const res = await fetch("/api/artworks", { headers: { "Accept": "application/json" } });
    if (!res.ok) throw new Error("Failed to load artworks.");

    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items : [];

    renderCards(items);
    setStatus(items.length ? "" : "Your gallery is ready for the first upload.");
  } catch (err) {
    setStatus("Could not load artworks. Is the server running?");
    emptyEl.hidden = false;
  }
}

async function refreshHomeStats() {
  if (!statArtworks && !statReferences && !statStatus) return;

  setStat(statStatus, "Checking…");

  try {
    const [artRes, refRes] = await Promise.all([
      fetch("/api/artworks", { headers: { "Accept": "application/json" } }),
      fetch("/api/references", { headers: { "Accept": "application/json" } })
    ]);

    const artJson = artRes.ok ? await artRes.json().catch(() => ({})) : {};
    const refJson = refRes.ok ? await refRes.json().catch(() => ({})) : {};

    const artworkCount = Array.isArray(artJson.items) ? artJson.items.length : 0;
    const referenceCount = Array.isArray(refJson.items) ? refJson.items.length : 0;

    if (statArtworks) animateNumber(statArtworks, artworkCount);
    if (statReferences) animateNumber(statReferences, referenceCount);
    setStat(statStatus, "Online");
  } catch {
    setStat(statArtworks, "—");
    setStat(statReferences, "—");
    setStat(statStatus, "Offline");
  }
}

function setUploadError(message) {
  const msg = safeText(message);
  uploadError.hidden = !msg;
  uploadError.textContent = msg;
}

async function uploadArtwork(formEl) {
  setUploadError("");

  const submitBtn = $("#submitUpload");
  submitBtn.disabled = true;
  submitBtn.textContent = "Uploading…";

  try {
    const formData = new FormData(formEl);

    const res = await fetch("/api/artworks", {
      method: "POST",
      body: formData
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || "Upload failed. Please try again.");
    }

    formEl.reset();
    closeDialog(uploadDialog);
    await fetchArtworks();
  } catch (err) {
    setUploadError(err.message || "Upload failed.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Upload";
  }
}

function initCollage() {
  // Use your existing reference images as a subtle collage backdrop.
  // We pick a few known filenames from your folder.
  const candidates = [
    "/reference/Image1.jpeg",
    "/reference/Image2.jpeg",
    "/reference/Image3.jpeg",
    "/reference/image4.jpeg",
    "/reference/image5.jpeg",
    "/reference/image6.jpeg",
    "/reference/image7.jpeg",
    "/reference/image8.jpeg",
    "/reference/image9.jpeg",
    "/reference/image10.jpeg",
    "/reference/image11.jpeg",
    "/reference/image12.jpeg",
    "/reference/image13.jpeg",
    "/reference/image14.jpeg",
    "/reference/image15.jpeg",
    "/reference/image16.jpeg",
    "/reference/image17.jpeg",
    "/reference/image18.jpeg"
  ];

  // Always include the requested reference images (image7 / image8)
  // so the site consistently reflects your preferred style.
  const mustHave = ["/reference/image7.jpeg", "/reference/image8.jpeg"];

  const stage = $("#collageStage");
  const front = $("#collageFront");
  const back = $("#collageBack");
  if (!stage || !front || !back) return;

  const setFace = (el, src) => {
    el.style.backgroundImage = `linear-gradient(135deg, rgba(0,32,64,.62), rgba(0,32,64,.10)), url('${src}')`;
  };

  // Start with image7 and image8 (both present in the 3D flip)
  setFace(front, mustHave[0]);
  setFace(back, mustHave[1]);

  // Preload
  mustHave.forEach((src) => {
    const img = new Image();
    img.src = src;
  });

  if (prefersReducedMotion) return;

  let flipped = false;
  const intervalMs = 5200;

  setInterval(() => {
    flipped = !flipped;
    stage.classList.toggle("is-flipped", flipped);
  }, intervalMs);
}

// --- Wiring
$("#openUpload")?.addEventListener("click", () => openDialog(uploadDialog));
$("#openUpload2")?.addEventListener("click", () => openDialog(uploadDialog));
$("#openUpload3")?.addEventListener("click", () => openDialog(uploadDialog));

$("#closeUpload")?.addEventListener("click", () => closeDialog(uploadDialog));
$("#cancelUpload")?.addEventListener("click", () => closeDialog(uploadDialog));

$("#closeDetail")?.addEventListener("click", () => closeDialog(detailDialog));

$("#scrollGallery")?.addEventListener("click", async () => {
  // Show images ONLY after clicking Browse gallery
  if (gallerySection) {
    gallerySection.hidden = false;
    await fetchArtworks();
    try {
      gallerySection.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch {
      // ignore
    }
  } else {
    // Fallback (shouldn't happen): keep existing navigation behavior
    window.location.href = "/reference.html";
  }
});

$("#refresh")?.addEventListener("click", fetchArtworks);

detailCheckoutBtn?.addEventListener("click", handleDetailCheckout);

uploadForm.addEventListener("submit", (e) => {
  e.preventDefault();
  uploadArtwork(uploadForm);
});

// Close dialogs on outside click (nice UX for non-technical users)
[uploadDialog, detailDialog].forEach((dlg) => {
  dlg.addEventListener("click", (e) => {
    const rect = dlg.getBoundingClientRect();
    const clickedInDialog =
      e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;

    // If the click is on the backdrop area, close.
    if (!clickedInDialog) closeDialog(dlg);
  });
});

initCollage();
refreshHomeStats();

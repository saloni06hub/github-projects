/*
  Product/details page (for reference images)

  Requirements implemented:
  - Opens in a separate page from Reference Gallery
  - Shows pricing details, painter details, checkout options, rating, and a brief description
  - Generates a deterministic "random" price/rating/artist per image (stable per image)

  URL format:
    /product.html?img=/reference/image7.jpeg&title=Paint1
*/

const $ = (sel) => document.querySelector(sel);

function safeText(value) {
  return String(value ?? "").trim();
}

function getParam(name) {
  const url = new URL(window.location.href);
  return url.searchParams.get(name);
}

// Deterministic pseudo-random number generator from a string seed.
function hashStringToInt(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededFloat01(seedStr) {
  // xorshift-ish
  let x = hashStringToInt(seedStr) || 1;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  // Convert to [0,1)
  return (x >>> 0) / 4294967296;
}

function formatPriceUSD(num) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(num);
}

function buildRandomProfile(seedBase) {
  const artists = [
    "Aanya Sharma",
    "Ravi Mehta",
    "Mira Sen",
    "Kiran Patel",
    "Noor Ali",
    "Isha Verma",
    "Arjun Das",
    "Sana Kapoor",
    "Vihaan Roy",
    "Zoya Khan"
  ];

  const mediums = [
    "Graphite on paper",
    "Ink on paper",
    "Charcoal on paper",
    "Digital illustration",
    "Mixed media",
    "Watercolor study"
  ];

  const moods = [
    "quiet and reflective",
    "bold and energetic",
    "soft and intimate",
    "minimal and modern",
    "warm and nostalgic",
    "graphic and striking"
  ];

  const r1 = seededFloat01(seedBase + "|a");
  const r2 = seededFloat01(seedBase + "|b");
  const r3 = seededFloat01(seedBase + "|c");

  const artist = artists[Math.floor(r1 * artists.length)];
  const medium = mediums[Math.floor(r2 * mediums.length)];
  const mood = moods[Math.floor(r3 * moods.length)];

  // Price range: $90–$490, rounded to nearest $10
  const rawPrice = 90 + Math.floor(seededFloat01(seedBase + "|p") * 400);
  const price = Math.round(rawPrice / 10) * 10;

  // Rating range: 3.8–5.0 (1 decimal)
  const rating = Math.round((3.8 + seededFloat01(seedBase + "|r") * 1.2) * 10) / 10;

  const description =
    `A ${mood} piece that works beautifully as a statement print or original.` +
    ` Medium: ${medium}. Each line and texture is preserved for a gallery-ready presentation.`;

  return { artist, medium, mood, price, rating, description };
}

function starsFromRating(rating) {
  // Simple star string: ★★★★☆
  const full = Math.floor(rating);
  const half = rating - full >= 0.5 ? 1 : 0;
  const empty = 5 - full - half;

  return "★".repeat(full) + (half ? "⯨" : "") + "☆".repeat(empty);
}

function getSelectedCheckoutOption() {
  const el = document.querySelector('input[name="checkout"]:checked');
  return el ? el.value : "Checkout";
}

function guessSearchQuery(title) {
  const t = safeText(title).toLowerCase();

  // If the title is too generic (e.g., "paint1"), use a broader art query.
  if (!t || /^paint\d+$/.test(t) || /^image\d+$/.test(t)) return "sketch drawing";

  // Small keyword boosts to help web results.
  if (t.includes("krishna")) return "Krishna drawing";
  if (t.includes("eye")) return "eye drawing";
  if (t.includes("flower")) return "flower sketch";
  if (t.includes("girl")) return "portrait drawing";
  if (t.includes("couple")) return "couple sketch";

  return `${title} drawing`;
}

function init() {
  const img = safeText(getParam("img"));
  const title = safeText(getParam("title")) || "Artwork";

  const note = $("#checkoutNote");

  if (!img) {
    $("#artTitle").textContent = "Missing image";
    note.textContent = "Open this page from the Reference Gallery (Preview).";
    return;
  }

  const seedBase = img.toLowerCase();
  const profile = buildRandomProfile(seedBase);

  const imageEl = $("#artImage");
  imageEl.src = img;
  imageEl.alt = title;

  $("#artTitle").textContent = title;
  $("#artArtist").textContent = profile.artist;
  $("#artPrice").textContent = formatPriceUSD(profile.price);
  $("#artRating").textContent = `${starsFromRating(profile.rating)}  (${profile.rating}/5)`;
  $("#artDescription").textContent = profile.description;

  $("#checkoutBtn").addEventListener("click", () => {
    const option = getSelectedCheckoutOption();
    note.textContent = `Checkout selected: ${option}. (Demo) Please contact the painter to complete purchase.`;
  });

  $("#copyBtn").addEventListener("click", async () => {
    const text =
      `Artwork: ${title}\n` +
      `Painter: ${profile.artist}\n` +
      `Price: ${formatPriceUSD(profile.price)}\n` +
      `Rating: ${profile.rating}/5\n` +
      `Image: ${img}`;

    try {
      await navigator.clipboard.writeText(text);
      note.textContent = "Details copied to clipboard.";
    } catch {
      note.textContent = "Could not copy automatically. (Browser blocked clipboard permission.)";
    }
  });

  const referenceBtn = $("#referenceBtn");
  if (referenceBtn) {
    referenceBtn.addEventListener("click", () => {
      // Send the buyer to a web page with similar images from Wikimedia Commons.
      // Use title as query; include a back link to return here.
      try {
        const current = new URL(window.location.href);

        // Use a relative URL so this works both on http://localhost and file://.
        const target = new URL("web-reference.html", current);
        target.searchParams.set("q", guessSearchQuery(title));

        // Prefer a relative back link when on a server, otherwise fall back to full URL.
        const backValue = current.protocol.startsWith("http") ? current.pathname + current.search : current.href;
        target.searchParams.set("back", backValue);

        window.location.href = target.toString();
      } catch {
        note.textContent = "Could not open web references. Please make sure you opened this site from http://localhost:3000.";
      }
    });
  }
}

init();

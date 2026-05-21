/*
  ART GALLERY WEBSITE (Express + Multer)
  - Serves the frontend from /public
  - Stores uploaded images in /uploads
  - Stores metadata in memory and persists to /data/artworks.json

  Run:
    npm install
    npm start

  Then open:
    http://localhost:3000
*/

const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

// --- Paths
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const UPLOADS_DIR = path.join(ROOT_DIR, "uploads");
const DATA_DIR = path.join(ROOT_DIR, "data");
const DATA_FILE = path.join(DATA_DIR, "artworks.json");
const REFERENCE_DIR = path.join(ROOT_DIR, "art gallery");

// Ensure required folders exist
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

// --- Simple persistence helpers
function readJsonSafe(filePath, fallbackValue) {
  try {
    if (!fs.existsSync(filePath)) return fallbackValue;
    const raw = fs.readFileSync(filePath, "utf8");
    if (!raw.trim()) return fallbackValue;
    return JSON.parse(raw);
  } catch {
    return fallbackValue;
  }
}

function writeJsonSafe(filePath, value) {
  // Atomic write to reduce risk of corruption
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), "utf8");
  fs.renameSync(tmp, filePath);
}

// --- In-memory store (loaded from disk on startup)
let artworks = readJsonSafe(DATA_FILE, []);

function listReferenceImages() {
  // Returns items like: { filename, url }
  try {
    if (!fs.existsSync(REFERENCE_DIR)) return [];
    const files = fs.readdirSync(REFERENCE_DIR);
    const allowed = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);

    return files
      .filter((f) => allowed.has(path.extname(f).toLowerCase()))
      .sort((a, b) => a.localeCompare(b))
      .map((filename) => ({ filename, url: `/reference/${filename}` }));
  } catch {
    return [];
  }
}

function importReferencesIntoArtworks() {
  const refs = listReferenceImages();
  if (refs.length === 0) return { imported: 0, totalReferences: 0 };

  const existing = new Set(artworks.map((a) => a.imageUrl));
  let imported = 0;

  for (const ref of refs) {
    if (existing.has(ref.url)) continue;

    const baseTitle = ref.filename.replace(/\.[^/.]+$/, "");
    artworks.push({
      id: `ref_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      title: baseTitle || "Reference",
      artist: "Reference Collection",
      price: "0.00",
      imageUrl: ref.url,
      createdAt: Date.now() + imported
    });

    imported++;
    existing.add(ref.url);
  }

  if (imported > 0) writeJsonSafe(DATA_FILE, artworks);
  return { imported, totalReferences: refs.length };
}

// Auto-import references on startup so the website always includes all images
// from your `art gallery/` folder without requiring a manual click.
importReferencesIntoArtworks();

// Basic validation & normalization
function normalizeArtworkInput({ title, artist, price }) {
  const cleanedTitle = String(title ?? "").trim();
  const cleanedArtist = String(artist ?? "").trim();
  const cleanedPrice = String(price ?? "").trim();

  // Allow prices like 250, 250.00
  const asNumber = Number(cleanedPrice);
  const validPrice = Number.isFinite(asNumber) && asNumber >= 0;

  return {
    title: cleanedTitle,
    artist: cleanedArtist,
    price: cleanedPrice,
    priceNumber: validPrice ? asNumber : null
  };
}

// --- Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    // Keep extension; prevent collisions
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = ext && ext.length <= 10 ? ext : ".jpg";
    const unique = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    cb(null, `artwork-${unique}${safeExt}`);
  }
});

function imageOnlyFileFilter(req, file, cb) {
  const mime = (file.mimetype || "").toLowerCase();
  if (mime.startsWith("image/")) return cb(null, true);
  cb(new Error("Only image uploads are allowed."));
}

const upload = multer({
  storage,
  fileFilter: imageOnlyFileFilter,
  limits: {
    fileSize: 8 * 1024 * 1024 // 8MB
  }
});

// --- Middleware
app.use(express.json());

// Serve the frontend
app.use(express.static(PUBLIC_DIR));

// Serve uploaded images
app.use("/uploads", express.static(UPLOADS_DIR));

// Serve your reference images folder (read-only)
// Note: folder name contains a space, so we map it to a clean URL.
app.use("/reference", express.static(path.join(ROOT_DIR, "art gallery")));

// --- REST API
app.get("/api/artworks", (req, res) => {
  // Newest first for a marketplace feel
  const sorted = [...artworks].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  res.json({ items: sorted });
});

app.get("/api/references", (req, res) => {
  res.json({ items: listReferenceImages() });
});

app.post("/api/artworks/import-references", (req, res) => {
  // Imports every image from `art gallery/` into the artworks list.
  // We set price to 0.00 so it still matches the required schema.
  const result = importReferencesIntoArtworks();
  if (result.totalReferences === 0) {
    return res.status(400).json({ error: "No reference images found to import." });
  }

  res.status(201).json(result);
});

app.post("/api/artworks", upload.single("image"), (req, res) => {
  try {
    const { title, artist, price, priceNumber } = normalizeArtworkInput(req.body);

    if (!req.file) {
      return res.status(400).json({ error: "Please choose an image to upload." });
    }

    if (!title) {
      return res.status(400).json({ error: "Please enter an artwork title." });
    }

    if (!artist) {
      return res.status(400).json({ error: "Please enter the artist name." });
    }

    if (!price || priceNumber === null) {
      return res.status(400).json({ error: "Please enter a valid price (e.g., 250 or 250.00)." });
    }

    const item = {
      id: `aw_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      title,
      artist,
      price: Number(priceNumber).toFixed(2),
      imageUrl: `/uploads/${req.file.filename}`,
      createdAt: Date.now()
    };

    artworks.push(item);
    writeJsonSafe(DATA_FILE, artworks);

    res.status(201).json({ item });
  } catch (err) {
    res.status(500).json({ error: "Upload failed. Please try again." });
  }
});

// Multer errors (file too large, wrong type, etc.)
app.use((err, req, res, next) => {
  if (!err) return next();

  const message = typeof err.message === "string" ? err.message : "Something went wrong.";
  const isMulterSize = message.toLowerCase().includes("file too large");

  res.status(400).json({
    error: isMulterSize ? "That file is too large. Please upload an image under 8MB." : message
  });
});

// SPA-ish fallback: serve the main page for any non-API route
app.get("*", (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Art Gallery running at http://localhost:${PORT}`);
});

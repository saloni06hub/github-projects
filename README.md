# Studio Gallery (Express + Multer)

A minimal, modern art gallery website where artists can upload artwork and visitors can browse a clean gallery layout.

## What you can do

- Upload artwork (image + title + artist + price)
- Browse all uploaded artworks in a card-based gallery
- Click a card to view artwork details

## Requirements

- **Node.js** (recommended: current LTS)

## Run locally (step-by-step)

1. Open this folder in VS Code.
2. Open a terminal in this folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the server:

   ```bash
   npm start
   ```

5. Open your browser:

   - http://localhost:3000

## Where files are stored

- Uploaded images are saved to: `uploads/`
- Artwork metadata is saved to: `data/artworks.json`

## REST API

### Get all artworks

- `GET /api/artworks`

Response:

```json
{ "items": [ { "id": "...", "title": "...", "artist": "...", "price": "...", "imageUrl": "/uploads/..." } ] }
```

### Upload artwork

- `POST /api/artworks`
- Content type: `multipart/form-data`
- Fields:
  - `image` (file)
  - `title` (text)
  - `artist` (text)
  - `price` (number)

## Using your reference images

Your provided reference images in the `art gallery/` folder are served read-only at:

- `/reference/...`

Example:

- http://localhost:3000/reference/Image1.jpeg

They’re used as a subtle hero collage inspiration in the UI.

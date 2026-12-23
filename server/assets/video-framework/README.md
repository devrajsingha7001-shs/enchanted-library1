# Backend Video Framework & Asset Registry

Drop your custom `docs` assets into the subfolders below and the backend will automatically discover and expose them via `GET /api/assets/video-framework` (without overwriting existing files):

- `backgrounds/` — Custom subject background illustrations (`.png`, `.jpg`, `.jpeg`, `.svg`, `.webp`)
- `characters/` — Custom 2D cartoon character sprites (`.png`, `.svg`, `.webp`)
- `props/` — Reusable diagrams, badges, icons, and academic props (`.png`, `.svg`, `.webp`)
- `frameworks/` — Prompt templates, storyboard guides, or framework specs (`.json`, `.md`, `.txt`)

Edit `manifest.json` to customize default subject palettes, character roles, duration limits (`45–90s`), or Indian-English narrator voice defaults.

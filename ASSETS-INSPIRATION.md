# Asset Inspiration — Free SVGs & Blender Models for Forest Village

Created on branch `feature/assets-inspiration`. **Not merged into main** and will not be merged into main.

## Project style contract (from `assets/lowpoly/README.md` and `js/art-kit.js`)

- Flat faces only — one plane, one value. No gradients.
- One sun from the lower-left: lit / base / shade per material.
- No outlines; dark timber is structure, not a stroke.
- Grid first: silhouette may change, footprint may not.
- Dimetric 2:1 projection (`CELL = 80`, screen step ≈ 56.6 × 28.3).
- Palette anchors: thatch `#D3A348`, plaster `#E4D4B3`, timber `#6B4424`, grass `#73994A`, stone `#9C9380`.

Already in repo: `assets/lowpoly/{cabin,manor,farm,hut}.svg`, `assets/farm.glb`, `assets/home-manor.png` (CC0 via OpenGameArt). Icons in `js/art-kit.js` come from game-icons.net (Lorc, CC BY 3.0).

---

## Best free SVG sources that fit this project

### 1. OpenGameArt — https://opengameart.org
The project already uses an asset from here (`home-manor.png`, CC0 by feu). Best bet for SVG/isometric village art:
- Search tags: `isometric`, `village`, `building`, `medieval`, `rpg`, `svg`
- Filter by license: `CC0` (safest, no attribution) or `CC BY 3.0` (attribution required)
- Example: Western-European Medieval Houses (Isometric 2.5D) — already embedded as base64 in `js/10-home-upgrade.js`

### 2. Game-Icons.net — https://game-icons.net
Already used in `js/art-kit.js` (Lorc, CC BY 3.0). ~3,000+ SVG game icons:
- Relevant sets: wheat, coin, house, hut, axe, tree, villager, shield, sword, catapult
- All icons are SVG, stroke-based, easy to recolour to the project palette
- Attribution: required (CC BY 3.0) — keep a `CREDITS.md` or comment in `art-kit.js`

### 3. OpenClipArt — https://openclipart.org
- 100% public domain (CC0-equivalent), no attribution required
- Good for: trees, wheat sheaves, carts, medieval cottages, villagers
- Download raw SVG, then simplify paths to match the flat low-poly style

### 4. Wikimedia Commons — https://commons.wikimedia.org
- Search: "SVG medieval house", "SVG windmill", "SVG watermill", "SVG thatched cottage"
- Filter by license: PD, CC0, CC BY, CC BY-SA
- Beware: many are detailed illustrations — simplify before using in-game

### 5. Kenney.nl — https://kenney.nl/assets
Massive free game-asset library (CC0 / public domain). Not SVG-first, but many PNG/sprite sheets that can be traced to SVG or used as-is:
- "Rural Pack", "Medieval Pack", "Isometric Pack", "Nature Pack Extended", "Village Pack"
- Source: https://kenney.nl/assets/isometric-pack (already matches the dimetric look)

### 6. Itch.io — https://itch.io/game-assets/free
- Filter: `free`, tag `svg`, `isometric`, `low poly`, `village`
- Look for CC0 or CC BY licensed sprite packs; many pixel/low-poly village packs are free

---

## Downloaded assets (on this branch)

### SVGs → `assets/lowpoly/`

| File | Source | License | Attribution |
|------|--------|---------|-------------|
| `axe.svg` | game-icons.net (Lorc) | CC BY 3.0 | Lorc / game-icons.net |
| `shield.svg` | game-icons.net (sbed) | CC BY 3.0 | sbed / game-icons.net |
| `tree.svg` | OpenClipArt | Public domain | None required |
| `arrow.svg` | game-icons.net (Lorc) | CC BY 3.0 | Lorc / game-icons.net |

Downloaded from:
- game-icons.net SVG archives: `https://game-icons.net/archives/ffffff/000000/{name}.svg.zip`
- OpenClipArt: `https://openclipart.org/download/{id}/{name}.svg`

**Note:** These SVGs are from external sources and do not match the project's low-poly style contract (flat faces, dimetric 2:1, specific palette). They are reference assets. To use them in-game, either simplify/recolour them to match the style, or convert them to base64 PNG atlases like the existing tree art in `js/components/trees-and-world.js`.

### Blender/GLB models → `assets/`

| File | Source | License | Notes |
|------|--------|---------|-------|
| `box.glb` | KhronosGroup glTF Sample Models | CC0 | Generic test cube (1.6 KB) |
| `avocado.glb` | KhronosGroup glTF Sample Models | CC0 | Generic test model (8.3 MB) |

Downloaded from: `https://raw.githubusercontent.com/KhronosGroupArchives/glTF-Sample-Models/main/2.0/{model}/glTF-Binary/{model}.glb`

**Note:** These are generic glTF sample models, not village-specific assets. The game already has a GLB pipeline for `assets/farm.glb` in `js/16-farm-model.js` (loaded via `GLTFLoader().loadAsync()`). To use `box.glb` or `avocado.glb` in-game, follow the same pattern in `16-farm-model.js`.

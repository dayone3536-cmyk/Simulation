# Grass ground

## Old floor

`buildGround()` in `js/06-render-home.js` created one `PX.Sprite` per map tile from the
grass atlas (`BLK`). Tiles were selected with a hash, so dark and light grass sprites
alternated across the whole map, including under the forest. They were grouped into 8x8
chunks so `cullGround()` could hide whole off-screen groups.

That was later replaced twice: first by a painted flat slab per chunk with a faint
checker, then by large soft green ellipses. Both read as a tiled floor rather than a lawn.

## Current floor

The lawn is Clash-of-Clans grass, baked once into a canvas and repeated:

- `grassTexture()` paints a seamless 1024x1024 canvas: a muted green base, very broad
  tonal washes, small clumped tuft patches / shaded hollows, and roughly 40k short
  curved blade strokes (clustered into tufts, with a few taller blades for silhouette).
  One texel is one world unit, so the texture repeats every 1024 units.
- Everything is drawn with a wrap helper, so shapes that cross an edge reappear on the
  opposite side and the repeat has no seam.
- `buildGround()` puts that texture on a single `PX.TilingSprite` covering the map's
  projected bounding box, masked by a `PX.Graphics` polygon of the world diamond. One
  quad replaces the old chunk Graphics, and the GPU only rasterises the visible part.
- The palette is sampled from a Clash of Clans village screenshot: base `#4e8c60`,
  sunlit tufts around `#5e8a44`, shaded clumps around `#32583a`, blade strokes in a
  lighter and a darker green.
- `structureDarkG` in `updateHome()` paints a soft worn-lawn diamond under every
  structure (no outline), so footprints read without a cartoon border.

The generation is deterministic (a small LCG), so the lawn is identical on every visit.
World size, projection, `groundChunks` and `cullGround()` are unchanged — the chunk list
is simply empty now, and the single tiling sprite is always on screen.

The grass atlas assets and their loader entries in `js/03-atlases-world.js` /
`js/09-farm-loop-bootstrap.js` were intentionally left alone. They are still loaded for
any other code that uses them; the floor no longer draws them.

`js/components/buildings-home.js` is a non-loaded navigation copy of this file and is
already stale; it was not updated.

## Revert

```sh
git checkout <previous-commit> -- js/06-render-home.js
```

## Notes

- Baking costs roughly 0.4 s of canvas work on a desktop once per page load; it is the
  only expensive part of the lawn.
- At the default zoom the blades average into a fine grain; zooming in reveals the tufts.

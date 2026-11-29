
  // ---------- render ----------
  let started = false;

﻿  // The lawn is Clash of Clans grass: a muted green-teal field covered in thousands of tiny
  // blade strokes, drifting tonal clouds and soft sunlit tuft patches. That density is
  // hopeless as vector strokes (millions of vertices, rebuilt every load), so it is painted
  // once into a seamless canvas and repeated by a single TilingSprite clipped to the
  // diamond of the map. Deterministic, so the lawn never changes between visits.
  let grassTex = null;
  function grassTexture() {
    if (grassTex) return grassTex;
    if (location.search.indexOf('flat') >= 0) { const c0 = document.createElement('canvas'); c0.width = c0.height = 64; const q = c0.getContext('2d'); q.fillStyle = '#4e8c60'; q.fillRect(0, 0, 64, 64); grassTex = PX.Texture.from(c0); grassTex.baseTexture.wrapMode = 1; return grassTex; }
    const S = 1024;                                  // texels; one texel = one world unit, so 1024 units per repeat
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d');
    let seed = 20261128;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) | 0; return (seed >>> 8) / 16777216; };
    const rr = (a, b) => a + (b - a) * rnd();
    // draw a shape nine times, but only the copies that actually reach past this tile
    const wrap = (x, y, m, draw) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx < 0 && x > m) || (dx > 0 && x < S - m)) continue;
        if ((dy < 0 && y > m) || (dy > 0 && y < S - m)) continue;
        draw(dx * S, dy * S);
      }
    };
    const blob = (cx, cy, R, col, a, squash) => {    // one irregular soft-edged clump, wrapped
      const a1 = rnd() * 6.3, a2 = rnd() * 6.3, a3 = rnd() * 6.3;
      wrap(cx, cy, R * 2, (ox, oy) => {
        g.beginPath();
        for (let k = 0; k <= 28; k++) {
          const ang = k / 28 * Math.PI * 2;
          const rad = R * (1 + .26 * Math.sin(ang * 2 + a1) + .16 * Math.sin(ang * 3 + a2) + .1 * Math.sin(ang * 5 + a3));
          const px = cx + ox + Math.cos(ang) * rad, py = cy + oy + Math.sin(ang) * rad * squash;
          k ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.closePath(); g.fillStyle = 'rgba(' + col + ',' + a + ')'; g.fill();
      });
    };
    g.fillStyle = '#4e8c60'; g.fillRect(0, 0, S, S);     // base: the muted green of the CoC lawn
    // 1. very broad tonal drift: soft radial washes, so the field never looks machine-flat
    for (let i = 0; i < 12; i++) {
      const x = rnd() * S, y = rnd() * S, r = rr(180, 340), light = rnd() < .5;
      const col = light ? '112,160,116' : '60,108,78';
      wrap(x, y, r + 2, (ox, oy) => {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, 'rgba(' + col + ',' + (light ? .07 : .08) + ')');
        gr.addColorStop(1, 'rgba(' + col + ',0)');
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      });
    }
    // 2. tuft patches and shaded hollows: clusters of small clumps rather than a few big
    //    blobs, so the edges stay tuft-sized and dissolve into the blade grain
    for (let t = 0; t < 95; t++) {
      const cx = rnd() * S, cy = rnd() * S, R = rr(40, 105), n = 4 + Math.floor(rnd() * 6);
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * R;
        blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .8, rr(14, 40), '94,140,62', rr(.10, .17), .85);
      }
    }
    for (let t = 0; t < 70; t++) {
      const cx = rnd() * S, cy = rnd() * S, R = rr(30, 85), n = 3 + Math.floor(rnd() * 5);
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * R;
        blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .8, rr(12, 34), '50,88,54', rr(.09, .15), .85);
      }
    }
    // 3. the blades: short curved strokes gathered into tufts, so the lawn has CoC's clumped
    //    hand-painted grain instead of an even noise field
    g.lineCap = 'round';
    const blade = (x, y, len, ang, col, a, w) => {
      const bend = rr(-.5, .5);
      const ex = x + Math.sin(ang) * len, ey = y - Math.cos(ang) * len;
      const mx = x + Math.sin(ang + bend) * len * .55, my = y - Math.cos(ang + bend) * len * .55;
      g.strokeStyle = 'rgba(' + col + ',' + a.toFixed(2) + ')'; g.lineWidth = w;
      wrap(x, y, len + 5, (ox, oy) => {
        g.beginPath(); g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(mx + ox, my + oy, ex + ox, ey + oy); g.stroke();
      });
    };
    for (let t = 0; t < 900; t++) {                  // tufts
      const tx = rnd() * S, ty = rnd() * S, R = rr(8, 28), n = 14 + Math.floor(rnd() * 26);
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * R;
        const x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d * .8;
        const light = rnd() < .58;
        blade(x, y, rr(6, 14), rr(-.6, .6),
          light ? '124,172,104' : '40,74,50',
          light ? rr(.26, .50) : rr(.20, .38), rr(.9, 1.6));
      }
    }
    for (let i = 0; i < 20000; i++) {                // loose blades between the tufts
      const light = rnd() < .5;
      blade(rnd() * S, rnd() * S, rr(4, 9), rr(-.7, .7),
        light ? '116,164,98' : '44,78,54',
        light ? rr(.20, .36) : rr(.16, .30), rr(.9, 1.5));
    }
    grassTex = PX.Texture.from(cv);
    grassTex.baseTexture.wrapMode = (PX.WRAP_MODE && PX.WRAP_MODE.REPEAT) || 1;
    return grassTex;
  }
  function buildGround() {
    const x0 = -WORLD_H * IX, y0 = 0;                       // bounding box of the projected map diamond
    const w = (WORLD_W + WORLD_H) * IX, h = (WORLD_W + WORLD_H) * IY;
    const lawn = new PX.TilingSprite(grassTexture(), w, h);
    lawn.position.set(x0, y0);
    const mask = new PX.Graphics();
    mask.beginFill(0xffffff);
    mask.drawPolygon([
      projX(0, 0), projY(0, 0), projX(WORLD_W, 0), projY(WORLD_W, 0),
      projX(WORLD_W, WORLD_H), projY(WORLD_W, WORLD_H), projX(0, WORLD_H), projY(0, WORLD_H)
    ]);
    mask.endFill();
    groundL.addChild(lawn); groundL.addChild(mask);
    lawn.mask = mask;                                       // keeps the grass inside the diamond, as the chunks did
  }
  const groundChunks = [];
  function cullGround() {
    const vl = cpx - cw / 2 / zoom, vr = cpx + cw / 2 / zoom, vt = cpy - ch / 2 / zoom, vb = cpy + ch / 2 / zoom;
    for (const g of groundChunks) g.box.visible = !(g.x1 < vl || g.x0 > vr || g.y1 < vt || g.y0 > vb);
  }
  // one tree's map sprite, shared by the initial forest build and any regrowth.
  function buildTreeSprite(t) {
    const tr = TRE[t.v];
    if (!tr || t.spr) return;
    const tex = tr.tex;
    if (!tex) return;
    t.px = projX(t.x, t.y); t.py = projY(t.x, t.y);
    t.sx0 = t.flip * tr.w * t.s * .9 / tex.width; t.sy0 = tr.h * t.s * .9 / tex.height;
    const s = new PX.Sprite(tex); s.anchor.set(.5, 1); s.position.set(t.px, t.py + 4 * t.s); s.scale.set(t.sx0, t.sy0); s.visible = false;
    t.spr = s; treeL.addChild(s);   // no fake blob under the canopy: the tree art is shadow-free
  }
  function buildTrees() {
    for (const t of trees) buildTreeSprite(t);
    buildLeaves();
  }
  let glowSpr = null, glowTree = null;
  function updateTrees(time, now) {
    const vl = cpx - cw / 2 / zoom - 120, vr = cpx + cw / 2 / zoom + 120, vt = cpy - ch / 2 / zoom - 40, vb = cpy + ch / 2 / zoom + 160;
    const swayNow = (fc & 1) === 0;           // gentle wind sway only needs 30 updates a second
    let selTree = null;
    for (const t of trees) {
      const spr = t.spr; if (!spr) continue;
      if (t.px < vl || t.px > vr || t.py < vt || t.py > vb) { if (t.vis) { spr.visible = false; t.vis = false; } continue; }
      if (!t.vis) { spr.visible = true; t.vis = true; t.fresh = true; }
      if (t.dying) {                          // a cleared tree shrinks and fades away
        const k = 1 - Math.min(1, (now - t.dying) / 400);
        spr.alpha = k; spr.scale.set(t.sx0 * k, t.sy0 * k); t.mod = true;
        spr.skew.x = Math.sin(time * 1.1 + t.ph) * .02;
      } else if (sel && t.c === sel.c && t.r === sel.r) {   // the tree on the selected slot bounces and glows
        selTree = t; const q = (now - selT) / 1000, sq = 1 + .07 * Math.exp(-q * 4) * Math.sin(q * 22);
        spr.scale.set(t.sx0, t.sy0 * sq); spr.skew.x = Math.sin(time * 1.1 + t.ph) * .02; t.mod = true;
      } else {
        if (t.mod) { spr.scale.set(t.sx0, t.sy0); spr.alpha = 1; t.mod = false; }
        if (swayNow || t.fresh) { spr.skew.x = Math.sin(time * 1.1 + t.ph) * .03; t.fresh = false; }
      }
    }
    updateLeaves(time);
    if (selTree) {
      if (!glowSpr) { glowSpr = new PX.Sprite(glowTex); glowSpr.anchor.set(.5); }
      if (glowTree !== selTree) { glowTree = selTree; treeL.addChildAt(glowSpr, Math.max(0, treeL.getChildIndex(selTree.spr))); }
      const tr = TRE[selTree.v], w = tr.w * selTree.s * .9, h = tr.h * selTree.s * .9;
      glowSpr.visible = true; glowSpr.position.set(selTree.px, selTree.py + 4 * selTree.s - h * .5); glowSpr.width = w * 1.5; glowSpr.height = h * 1.25; glowSpr.alpha = .5 + .2 * Math.sin(time * 5);
    } else if (glowSpr) { glowSpr.visible = false; glowTree = null; }
  }
  // ---- ambient leaves: a handful of drifting sprites keep the forest alive without a per-frame particle sim ----
  const leafSeeds = [];
  let leafTex = null, leafLast = 0;
  function buildLeaves() {
    if (leafSeeds.length || typeof leafL === 'undefined') return;
    const cv = bakeCanvas(22, 14, 3), g = cv.getContext('2d');
    g.setTransform(3, 0, 0, 3, 11, 7);
    g.fillStyle = '#ffffff'; g.beginPath();
    g.moveTo(-6, 0); g.quadraticCurveTo(-1, -5, 5, -1); g.quadraticCurveTo(1, 4, -6, 0); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-5, 0); g.lineTo(4, -1); g.stroke();
    leafTex = PX.Texture.from(cv);
    const tints = [0x8fbf4a, 0xd9b45a, 0x6fae45, 0xe0c477, 0x9acb54];
    for (let i = 0; i < 18; i++) {
      const s = new PX.Sprite(leafTex); s.anchor.set(.5); s.tint = tints[i % tints.length];
      s.alpha = .75; leafL.addChild(s);
      leafSeeds.push({ s, x: 0, y: 0, vy: 0, sway: 0, ph: 0, rot: 0, spin: 0, life: 0 });
    }
    for (const l of leafSeeds) respawnLeaf(l, true);
  }
  function respawnLeaf(l, anywhere) {
    const halfW = cw / 2 / zoom, halfH = ch / 2 / zoom;
    l.x = cpx + rr(-halfW, halfW);
    l.y = cpy + (anywhere ? rr(-halfH, halfH) : -halfH - 40);
    l.vy = rr(18, 42); l.sway = rr(8, 26); l.ph = rr(0, 6.28); l.rot = rr(0, 6.28);
    l.spin = rr(-1.4, 1.4); l.life = rr(5, 12); l.s.scale.set(rr(.35, .7));
  }
  function updateLeaves(time) {
    if (!leafSeeds.length) return;
    const dt = leafLast ? Math.min(.08, Math.max(0, time - leafLast)) : 0; leafLast = time;
    if ((fc & 1) !== 0) return;               // leaves move at 30fps
    const halfW = cw / 2 / zoom + 60, halfH = ch / 2 / zoom + 60;
    for (const l of leafSeeds) {
      l.life -= dt; l.y += l.vy * dt; l.x += Math.sin(time * .9 + l.ph) * l.sway * dt;
      l.rot += l.spin * dt;
      l.s.visible = Math.abs(l.x - cpx) < halfW && Math.abs(l.y - cpy) < halfH;
      l.s.position.set(l.x, l.y); l.s.rotation = l.rot;
      l.s.alpha = .35 + .4 * Math.min(1, l.life);
      if (l.life <= 0 || l.y > cpy + halfH || Math.abs(l.x - cpx) > halfW) respawnLeaf(l, false);
    }
  }
  function leafBurst(x, y, n) {
    if (!leafSeeds.length) return;
    for (let i = 0; i < (n || 5); i++) {
      const l = leafSeeds[(i * 3 + ((fc / 2) | 0)) % leafSeeds.length];
      l.x = x + rr(-14, 14); l.y = y + rr(-18, 4); l.vy = rr(-40, 10); l.sway = rr(10, 30);
      l.life = rr(.8, 1.8); l.spin = rr(-3, 3);
      l.s.visible = true; l.s.position.set(l.x, l.y);
    }
  }
  const selColor = () => (sel && occ.get(slot(sel.c, sel.r))) ? 0xffc846 : 0x78ff8c;   // amber = occupied, green = free to build
  let selOn = false;
  function updateSelection(time, now) {          // hover preview + the flat glow and ripple under the trees
    if (!sel && !hov) { if (selOn) { selG.clear(); selOn = false; } return; }
    selOn = true; selG.clear();
    if (hov && !(sel && hov.c === sel.c && hov.r === sel.r)) {
      selG.lineStyle({ width: 1.6 / zoom, color: 0xffffff, alpha: .6, join: 'round' }); selG.beginFill(0xffffff, .16); selG.drawPolygon(ringPts(hov.c, hov.r, 1)); selG.endFill();
    }
    if (sel) {
      const col = selColor();
      selG.lineStyle(0); selG.beginFill(col, .30 + .12 * Math.sin(time * 5)); selG.drawPolygon(ringPts(sel.c, sel.r, 1)); selG.endFill();
      const rp = (now - selT) / 650;                      // ripple: two rings that spread out and fade
      for (let i = 0; i < 2; i++) { const q = rp - i * .22; if (q > 0 && q < 1) { selG.lineStyle({ width: (3 - q * 2) / zoom, color: col, alpha: .9 * (1 - q), join: 'round' }); selG.drawPolygon(ringPts(sel.c, sel.r, 1 + q * 1.4)); } }
    }
  }



  // valid spot = the whole 3x3 block is inside the clearing and not on a tree (the cabin's own slots don't count)
  // which picture is standing on the home slot right now (cabin or upgraded manor)
  function homeArtNow() {
    if (typeof currentHomeImage === 'function') { const im = currentHomeImage(); if (im && (im.naturalWidth || im.width)) return im; }
    return HOME;
  }
  function homeArtAspect() {
    const a = homeArtNow(), w = a.naturalWidth || a.width || 420, h = a.naturalHeight || a.height || 339;
    return h / w;
  }
  function homeArtScale() {                       // the upgraded manor stands a little taller than the old cabin
    return (typeof homeLevel === 'number' && homeLevel > 0) ? 1.12 : 1;
  }
  function homeOK(c, r, ignoreOcc) {
    const worldC = WORLD_W / CELL, worldR = WORLD_H / CELL;
    if (c < 0 || r < 0 || c + HOME_N > worldC || r + HOME_N > worldR) return false;
    if (!ignoreOcc) for (let j = 0; j < HOME_N; j++) for (let i = 0; i < HOME_N; i++) { const o = occ.get(slot(c + i, r + j)); if (o && o.type !== 'home') return false; }
    return true;
  }
  function homeRect(c, r) {
    const bx = (c + HOME_N) * CELL, by = (r + HOME_N) * CELL;
    const hx = (projX(bx, by) - cpx) * zoom + cw / 2, hy = (projY(bx, by) - cpy) * zoom + ch / 2;
    const w = HOME_N * 2 * CELL * IX * 1.12 * zoom * homeArtScale(), h = w * homeArtAspect();
    return { x: hx - w * .51, y: hy - h * .985, w, h };
  }
  let homeCtx = null;
  function hitHome(sx, sy) {                       // did the finger land on the cabin (painted pixels or its base)?
    const art = homeArtNow(), aw = art.naturalWidth || art.width, ah = art.naturalHeight || art.height;
    if (!aw || !ah) return false;
    const s = slotAt(sx, sy), pos = drag || home;
    if (s && s.c >= pos.c - 1 && s.c < pos.c + HOME_N + 1 && s.r >= pos.r - 1 && s.r < pos.r + HOME_N + 1) return true;   // a generous 1-tile margin around the footprint
    const R = homeRect(pos.c, pos.r); if (drag) R.y -= 10 * zoom;
    if (sx < R.x || sx > R.x + R.w || sy < R.y || sy > R.y + R.h) return false;
    if (!homeCtx || homeCtx.__art !== art) {
      const cv = document.createElement('canvas'); cv.width = aw; cv.height = ah;
      homeCtx = cv.getContext('2d', { willReadFrequently: true }); homeCtx.drawImage(art, 0, 0); homeCtx.__art = art;
    }
    const u = Math.floor((sx - R.x) / R.w * aw), v = Math.floor((sy - R.y) / R.h * ah);
    return homeCtx.getImageData(u, v, 1, 1).data[3] > 40;
  }
  // ---------- moving the cabin ----------
  const clampI = (v, a, b) => Math.max(a, Math.min(b, v));
  const mvBar = document.getElementById('movebar'), mvMsg = document.getElementById('mvMsg'), mvRot = document.getElementById('mvRot');
  function setDragPos(c, r) {
    drag.c = clampI(c, 0, WORLD_W / CELL - HOME_N); drag.r = clampI(r, 0, WORLD_H / CELL - HOME_N);
    drag.ok = homeOK(drag.c, drag.r);
  }
  function dragTo(q) { drag.q = q; const s = slotAt(q.x, q.y); if (s) setDragPos(s.c - drag.oc, s.r - drag.or); }
  function moveHere(sx, sy) { const s = slotAt(sx, sy); if (s) setDragPos(s.c - 1, s.r - 1); }   // centre the cabin on the tapped tile
  // one tile of the map: nothing but the cabin itself standing on it
  function tileFree(c, r) {
    const o = occ.get(slot(c, r)); return !o || o.type === 'home';
  }
  function blockReason(pos) {
    for (let j = 0; j < HOME_N; j++) for (let i = 0; i < HOME_N; i++) {
      const o = occ.get(slot(pos.c + i, pos.r + j)); if (o && o.type !== 'home') return 'tree';
    }
    return '';
  }
  // the big grid: every tile near the moving building is tinted green (free) or red (blocked), drawn on the ground UNDER the trees
  let gridKey = '';
  function updateMoveGrid(time) {
    const carrying = (typeof movingHut !== 'undefined') ? movingHut : null;
    const src = drag || placing || movingFarm || carrying;
    if (!src) { if (gridKey) { gridG.clear(); footG.clear(); gridKey = ''; } return; }
    const isHut = !!carrying, isFarm = !!placing || !!movingFarm, rot = isFarm ? src.rot : 0;
    const cols = isHut ? HUT_N : isFarm ? fCols(rot) : HOME_N, rows = isHut ? HUT_N : isFarm ? fRows(rot) : HOME_N;
    const freeAt = isHut ? hutTileOK : isFarm ? farmTileOK : tileFree;
    const worldCols = WORLD_W / CELL, worldRows = WORLD_H / CELL, pad = 5, pulse = .5 + .5 * Math.sin(time * 4);
    const c0 = Math.max(0, src.c - pad), c1 = Math.min(worldCols - 1, src.c + cols - 1 + pad);
    const r0 = Math.max(0, src.r - pad), r1 = Math.min(worldRows - 1, src.r + rows - 1 + pad);
    const inFoot = (c, r) => c >= src.c && c < src.c + cols && r >= src.r && r < src.r + rows;
    const key = src.c + ',' + src.r + ',' + cols + ',' + rows + ',' + zoom.toFixed(2);
    if (key !== gridKey) {
      gridKey = key; gridG.clear();
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        if (inFoot(c, r)) continue;
        const free = freeAt(c, r);
        gridG.lineStyle({ width: 1.3 / zoom, color: 0xffffff, alpha: free ? .55 : .25, join: 'round' });
        gridG.beginFill(free ? 0x50e664 : 0xf0463c, free ? .20 : .13); gridG.drawPolygon(ringPts(c, r, 1)); gridG.endFill();
      }
    }
    footG.clear();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const c = src.c + i, r = src.r + j, col = freeAt(c, r) ? 0x50e664 : 0xf0463c;
      footG.lineStyle({ width: 2.2 / zoom, color: col, alpha: .95, join: 'round' });
      footG.beginFill(col, .42 + .12 * pulse); footG.drawPolygon(ringPts(c, r, 1)); footG.endFill();
    }
  }
  // on top of the cabin and the trees: red X + red tint on every footprint tile that is blocked, so a tree can never hide it
  function drawFootMarks(pos, cols = HOME_N, rows = HOME_N, freeAt = tileFree) {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const c = pos.c + i, r = pos.r + j; if (freeAt(c, r)) continue;
      overG.lineStyle(0); overG.beginFill(0xf0463c, .38); overG.drawPolygon(ringPts(c, r, 1)); overG.endFill();
      const px = projX((c + .5) * CELL, (r + .5) * CELL), py = projY((c + .5) * CELL, (r + .5) * CELL), d = CELL * IX * .32;
      for (const w of [[5.5, 0x000000, .45], [3.2, 0xff5a4d, 1]]) {
        overG.lineStyle({ width: w[0] / zoom, color: w[1], alpha: w[2], cap: 'round', join: 'round' });
        overG.moveTo(px - d, py - d * .6); overG.lineTo(px + d, py + d * .6); overG.moveTo(px + d, py - d * .6); overG.lineTo(px - d, py + d * .6);
      }
    }
  }
  // on top of the cabin and the trees: red X + red tint on every footprint tile that is blocked, so a tree can never hide it
  
  let barKey = '';
  function moveTick() {                              // runs every frame: edge-scroll while carrying + keep the tick/cross bar up to date
    if (drag && drag.held && drag.q) {
      const m = 70, q = drag.q; let dx = 0, dy = 0;
      if (q.x < m) dx = -(m - q.x) / m; else if (q.x > cw - m) dx = (q.x - (cw - m)) / m;
      if (q.y < m) dy = -(m - q.y) / m; else if (q.y > ch - m) dy = (q.y - (ch - m)) / m;
      if (dx || dy) { cpx += dx * 9 / zoom; cpy += dy * 9 / zoom; clampCam(); dragTo(q); }
    }
    if (placing && placing.held && placing.q) {
      const m = 70, q = placing.q; let dx = 0, dy = 0;
      if (q.x < m) dx = -(m - q.x) / m; else if (q.x > cw - m) dx = (q.x - (cw - m)) / m;
      if (q.y < m) dy = -(m - q.y) / m; else if (q.y > ch - m) dy = (q.y - (ch - m)) / m;
      if (dx || dy) { cpx += dx * 9 / zoom; cpy += dy * 9 / zoom; clampCam(); const s = slotAt(q.x, q.y); if (s) { const cols = fCols(placing.rot), rows = fRows(placing.rot); placing.c = clampI(s.c - (placing.offC || 0), 0, WORLD_W / CELL - cols); placing.r = clampI(s.r - (placing.offR || 0), 0, WORLD_H / CELL - rows); barKey = '#'; rebuildFarm(placing); } }
    }
    if (movingFarm && movingFarm.held && movingFarm.q) {
      const m = 70, q = movingFarm.q; let dx = 0, dy = 0;
      if (q.x < m) dx = -(m - q.x) / m; else if (q.x > cw - m) dx = (q.x - (cw - m)) / m;
      if (q.y < m) dy = -(m - q.y) / m; else if (q.y > ch - m) dy = (q.y - (ch - m)) / m;
      if (dx || dy) { cpx += dx * 9 / zoom; cpy += dy * 9 / zoom; clampCam(); const s = slotAt(q.x, q.y); if (s) { setMovingFarmPos(s.c - movingFarm.offC, s.r - movingFarm.offR); barKey = '#'; rebuildFarm(movingFarm.farm); } }
    }
    if (typeof movingHut !== 'undefined' && movingHut && movingHut.held && movingHut.q) {
      const m = 70, q = movingHut.q; let dx = 0, dy = 0;
      if (q.x < m) dx = -(m - q.x) / m; else if (q.x > cw - m) dx = (q.x - (cw - m)) / m;
      if (q.y < m) dy = -(m - q.y) / m; else if (q.y > ch - m) dy = (q.y - (ch - m)) / m;
      if (dx || dy) { cpx += dx * 9 / zoom; cpy += dy * 9 / zoom; clampCam(); hutMoveTo(q.x, q.y); }
    }
    const hut = (typeof movingHut !== 'undefined') ? movingHut : null;
    const fm = placing || movingFarm, pos = drag || fm || hut;
    const valid = hut ? hutFootOK(hut.c, hut.r) : fm ? farmSpotOK(fm.c, fm.r, fm.rot) : drag ? drag.ok : true;
    const key = !pos ? '' : hut ? (valid ? 'hok' : 'hbad') : fm ? (valid ? 'pok' : 'pbad') : (drag.ok ? 'ok' : blockReason(drag) || 'edge');
    if (key === barKey) return;
    barKey = key;
    mvBar.style.display = pos ? 'flex' : 'none'; mvBar.classList.toggle('bad', !!pos && !valid);
    mvBar.classList.toggle('placing', !!fm);
    mvMsg.innerHTML = !pos ? ''
      : hut ? (valid ? 'Looks good!<small>Drag or tap the map to move \u00B7 \u2713 places</small>' : 'Can\u2019t move here<small>Red tiles are blocked \u00B7 pick a green spot</small>')
      : fm ? (valid ? (placing ? 'Looks good!<small>Drag or tap the map to move \u00B7 \u27F3 rotates \u00B7 \u2713 confirms</small>' : 'Looks good!<small>Drag or tap the map to move \u00B7 \u27F3 rotates \u00B7 \u2713 places</small>')
        : 'Can\u2019t build here<small>Move to a free spot \u00B7 \u27F3 rotates</small>')
      : key === 'ok' ? 'Looks good!<small>Tap \u2713 to place it here</small>'
      : key === 'tree' ? 'A tree is in the way<small>Red tiles are blocked. Drag or tap a green spot</small>'
      : key === 'edge' ? 'Too close to the forest edge<small>Drag or tap a green spot</small>' : '';
  }
  function endDrag(commit) {
    if (!drag) return;
    if (commit) {
      if (!drag.ok) { mvBar.classList.remove('shake'); void mvBar.offsetWidth; mvBar.classList.add('shake'); return; }   // red spot: refuse, stay selected
      if (drag.c !== home.c || drag.r !== home.r) {
        for (let j = 0; j < HOME_N; j++) for (let i = 0; i < HOME_N; i++) occ.delete(slot(home.c + i, home.r + j));
        home = { c: drag.c, r: drag.r };
        for (let j = 0; j < HOME_N; j++) for (let i = 0; i < HOME_N; i++) occ.set(slot(home.c + i, home.r + j), { type: 'home', c: home.c + i, r: home.r + j });
        try { localStorage.setItem('homePos', JSON.stringify(home)); } catch (e) {}
      }
    }
    drag = null; barKey = '#';                      // cross = cabin goes back to where it was
  }
  document.getElementById('mvOk').addEventListener('click', () => {
    if (typeof movingHut !== 'undefined' && movingHut) endMovingHut(true);
    else if (placing) endPlacing(true); else if (movingFarm) endMovingFarm(true); else endDrag(true);
  });
  document.getElementById('mvNo').addEventListener('click', () => {
    if (typeof movingHut !== 'undefined' && movingHut) endMovingHut(false);
    else if (placing) endPlacing(false); else if (movingFarm) endMovingFarm(false); else endDrag(false);
  });
  mvRot.addEventListener('click', () => rotateFarm());
  window.addEventListener('keydown', e => {
    if (typeof movingHut !== 'undefined' && movingHut) {
      if (e.key === 'Enter') endMovingHut(true);
      else if (e.key === 'Escape') endMovingHut(false);
      return;
    }
    if (placing || movingFarm) {
      if (e.key === 'Enter') { if (placing) endPlacing(true); else endMovingFarm(true); }
      else if (e.key === 'Escape') { if (placing) endPlacing(false); else endMovingFarm(false); }
      else if (e.key === 'r' || e.key === 'R') rotateFarm();
      return;
    }
    if (!drag) return;
    if (e.key === 'Enter') endDrag(true); else if (e.key === 'Escape') endDrag(false);
  });
  function homeRectP(c, r) {                       // where the cabin picture goes, in projected space (no camera)
    const bx = (c + HOME_N) * CELL, by = (r + HOME_N) * CELL;
    const w = HOME_N * 2 * CELL * IX * 1.12 * homeArtScale(), h = w * homeArtAspect();
    return { x: projX(bx, by) - w * .51, y: projY(bx, by) - h * .985, w, h };
  }
  let homeSpr = null, homeShadowG = null, structureDarkG = null, homeShadowOn = false, overOn = false;
  function updateHome(time) {
    const art = homeArtNow();
    if (!(art && (art.naturalWidth || art.width))) return;
    const tex = (typeof homeSpriteTexture === 'function' && homeSpriteTexture()) || PX.Texture.from(HOME);
      if (!homeSpr) { homeShadowG = homeL.addChild(new PX.Graphics()); homeSpr = homeL.addChild(new PX.Sprite(tex)); structureDarkG = homeL.addChildAt(new PX.Graphics(), 0); }
      else if (tex && homeSpr.texture !== tex) homeSpr.texture = tex;
    else if (tex && homeSpr.texture !== tex) homeSpr.texture = tex;
    updateVillagers(time);
    moveTick();
    updateVillagerSprites(time);
    const pos = drag || home, R = homeRectP(pos.c, pos.r), lift = drag ? 10 : 0;
    homeSpr.position.set(R.x, R.y - lift); homeSpr.width = R.w; homeSpr.height = R.h; homeSpr.alpha = drag ? .94 : 1;
    // soft worn-lawn patch under every structure: no outline, just grass pressed a shade
    // darker, so the footprint reads without a cartoon border on the painted lawn
    if (structureDarkG) {
      structureDarkG.clear();
      const DARK = 0x466b57, PAD = 1;
      const draw = (c, r, cols, rows) => {
        const c0 = c - PAD, r0 = r - PAD, c1 = c + cols + PAD, r1 = r + rows + PAD;
        const P = [projX(c0 * CELL, r0 * CELL), projY(c0 * CELL, r0 * CELL), projX(c1 * CELL, r0 * CELL), projY(c1 * CELL, r0 * CELL), projX(c1 * CELL, r1 * CELL), projY(c1 * CELL, r1 * CELL), projX(c0 * CELL, r1 * CELL), projY(c0 * CELL, r1 * CELL)];
        structureDarkG.beginFill(DARK, .26); structureDarkG.drawPolygon(P); structureDarkG.endFill();
      };
      const pos = drag || home;
      draw(pos.c, pos.r, HOME_N, HOME_N);
      if (typeof farms !== 'undefined') for (const f of farms) draw(f.c, f.r, fCols(f.rot), fRows(f.rot));
      if (typeof woodHut !== 'undefined' && woodHut && woodHut.owned && typeof HUT_N === 'number') draw(woodHut.c, woodHut.r, HUT_N, HUT_N);
    }
    // the home always sits in a soft contact shadow, so it grows out of the lawn
    homeShadowG.clear(); homeShadowOn = !!drag;
    const sx = R.x + R.w * .5, sy = R.y + R.h * .945;
    homeShadowG.beginFill(0x000000, drag ? .20 : .14);
    homeShadowG.drawEllipse(sx, sy + R.h * .012, R.w * .43, R.h * .074); homeShadowG.endFill();
    homeShadowG.beginFill(0x000000, drag ? .16 : .12);
    homeShadowG.drawEllipse(sx, sy, R.w * .31, R.h * .047); homeShadowG.endFill();
  }
  // everything drawn on top of the trees and the cabin: footprints and selection outline
  function updateOverlay(time) {
    const hut = (typeof movingHut !== 'undefined') ? movingHut : null;
    const fm = placing || movingFarm;
    if (!sel && !drag && !fm && !hut) { if (overOn) { overG.clear(); overOn = false; } return; }
    overOn = true; overG.clear();
    if (drag || fm || hut) {
      const isHut = !!hut, isFarm = !!fm, pos = drag || fm || hut;
      const ok = isHut ? hutFootOK(pos.c, pos.r) : isFarm ? farmSpotOK(pos.c, pos.r, pos.rot) : pos.ok;
      const cols = isHut ? HUT_N : isFarm ? fCols(pos.rot) : HOME_N, rows = isHut ? HUT_N : isFarm ? fRows(pos.rot) : HOME_N;
      const rgb = ok ? 0x50e664 : 0xf0463c, x0 = pos.c * CELL, y0 = pos.r * CELL, x1 = (pos.c + cols) * CELL, y1 = (pos.r + rows) * CELL;
      const P = [projX(x0, y0), projY(x0, y0), projX(x1, y0), projY(x1, y0), projX(x1, y1), projY(x1, y1), projX(x0, y1), projY(x0, y1)];
      overG.lineStyle(0); overG.beginFill(rgb, .10); overG.drawPolygon(P); overG.endFill();
      overG.lineStyle({ width: 5 / zoom, color: 0x000000, alpha: .35, join: 'round' }); overG.drawPolygon(P);
      overG.lineStyle({ width: 3 / zoom, color: rgb, alpha: 1, join: 'round' }); overG.drawPolygon(P);
      drawFootMarks(pos, cols, rows, isHut ? hutTileOK : isFarm ? farmTileOK : tileFree);
    }
    if (sel) {
      const P = ringPts(sel.c, sel.r, 1);
      overG.lineStyle({ width: 9 / zoom, color: selColor(), alpha: .22, join: 'round' }); overG.drawPolygon(P);    // soft glow
      overG.lineStyle({ width: 5 / zoom, color: 0x000000, alpha: .4, join: 'round' }); overG.drawPolygon(P);
      overG.lineStyle({ width: 2.6 / zoom, color: 0xffffff, alpha: 1, cap: 'butt', join: 'round' }); dashedPoly(overG, P, 9 / zoom, 5 / zoom, -time * 14 / zoom);
      const bob = (Math.sin(time * 4) * .5 + .5) * .16 + .06;          // arrows pulse outward from each corner
      const cx = (sel.c + .5) * CELL, cy = (sel.r + .5) * CELL, h = CELL / 2;
      overG.lineStyle({ width: 1.5 / zoom, color: 0x000000, alpha: .55, join: 'round' });
      for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const ox = cx + dx * h * (1 + bob), oy = cy + dy * h * (1 + bob);
        const px = projX(ox, oy), py = projY(ox, oy), ax = projX(dx, dy), ay = projY(dx, dy), L = Math.hypot(ax, ay), nx = ax / L, ny = ay / L, s = 9 / zoom * Math.max(.8, zoom * 1.2);
        overG.beginFill(0xffffff, 1);
        overG.drawPolygon([px, py, px - nx * s * 1.4 - ny * s * .8, py - ny * s * 1.4 + nx * s * .8, px - nx * s * 1.4 + ny * s * .8, py - ny * s * 1.4 - nx * s * .8]);
        overG.endFill();
      }
    }
  }

  // ---------- woodcutter hut: a small owned grove that keeps cutting while the tab is closed ----------
  const HUT_COST = 75;                 // gold
  const HUT_N = 2;                     // footprint in slots
  const HUT_RADIUS = 5;                // tiles around the hut that belong to its grove
  const HUT_TREE_REGROW_MS = 6 * 60 * 1000;
  const HUT_OFFLINE_TREES_PER_HOUR = 10;
  const HUT_OFFLINE_CAP_MS = 12 * 60 * 60 * 1000;
  const HUT_MS_PER_OFFLINE_TREE = 3600000 / HUT_OFFLINE_TREES_PER_HOUR;
  const HUT_SAVE_KEY = 'woodcutterHut';
  const HUT_ICON = '<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="52" rx="24" ry="5" fill="#2a1608" opacity=".26"/><rect x="8" y="45" width="16" height="10" rx="3" fill="#5a3a1c" stroke="#3a220c" stroke-width="1.5"/><rect x="8" y="42" width="16" height="6" rx="2" fill="#7a4a22" stroke="#3a220c" stroke-width="1.2"/><circle cx="22" cy="47" r="2.5" fill="#c79a5e" stroke="#3a220c" stroke-width="1"/><rect x="17" y="30" width="30" height="22" rx="3" fill="#8b5a2b" stroke="#3a220c" stroke-width="2"/><path d="M9 32L32 14L55 32z" fill="#a8742f" stroke="#3a220c" stroke-width="2" stroke-linejoin="round"/><path d="M32 14L9 32M32 14L55 32" stroke="#5a3417" stroke-width="1.5" opacity=".7" fill="none"/><rect x="28" y="40" width="8" height="12" rx="1.5" fill="#3a220c" stroke="#241608" stroke-width="1.5"/><circle cx="32" cy="44" r="1.5" fill="#c79a5e"/><rect x="21" y="34" width="6" height="6" rx="1" fill="#ffd36b" stroke="#4a2c0e" stroke-width="1.2"/><rect x="37" y="34" width="6" height="6" rx="1" fill="#ffd36b" stroke="#4a2c0e" stroke-width="1.2"/></svg>';

  const hutWoodPerTree = () => (typeof WOOD_PER_TREE === 'number' ? WOOD_PER_TREE : 3);
  const hutTreesPerHour = () => HUT_OFFLINE_TREES_PER_HOUR * hutWoodPerTree();

  // ---- saved state: position, grove list and the last moment the game was open ----
  let woodHut = { owned: false, c: 0, r: 0, radius: HUT_RADIUS, trees: [], lastSeen: 0, lastAway: null };
  let movingHut = null;               // { c, r, oc, or, ... } while the hut is being carried
  try {
    const raw = JSON.parse(localStorage.getItem(HUT_SAVE_KEY) || 'null');
    if (raw && raw.owned) {
      const maxC = WORLD_W / CELL - HUT_N, maxR = WORLD_H / CELL - HUT_N;
      const c = Number.isInteger(raw.c) ? Math.max(0, Math.min(maxC, raw.c)) : 0;
      const r = Number.isInteger(raw.r) ? Math.max(0, Math.min(maxR, raw.r)) : 0;
      const radius = Number.isFinite(raw.radius) ? Math.max(2, Math.min(8, raw.radius)) : HUT_RADIUS;
      const list = Array.isArray(raw.trees) ? raw.trees : [];
      const seen = new Set(), treesList = [];
      for (const e of list) {
        if (!e || !Number.isInteger(e.c) || !Number.isInteger(e.r)) continue;
        if (e.c < 0 || e.r < 0 || e.c >= WORLD_W / CELL || e.r >= WORLD_H / CELL) continue;
        const key = slot(e.c, e.r); if (seen.has(key)) continue;
        seen.add(key);
        treesList.push({
          c: e.c, r: e.r,
          v: Number.isInteger(e.v) ? Math.max(0, Math.min(TRE.length - 1, e.v)) : 0,
          s: Number.isFinite(e.s) ? Math.max(.6, Math.min(1.4, e.s)) : 1,
          flip: e.flip < 0 ? -1 : 1,
          ph: Number.isFinite(e.ph) ? e.ph : 0,
          felledAt: Number.isFinite(e.felledAt) && e.felledAt > 0 ? e.felledAt : 0,
          regrowAt: Number.isFinite(e.regrowAt) && e.regrowAt > 0 ? e.regrowAt : 0
        });
      }
      const lastAway = raw.lastAway && typeof raw.lastAway === 'object'
        ? { ms: Math.max(0, raw.lastAway.ms | 0), trees: Math.max(0, raw.lastAway.trees | 0), wood: Math.max(0, raw.lastAway.wood | 0) }
        : null;
      woodHut = { owned: true, c, r, radius, trees: treesList, lastSeen: Number.isFinite(raw.lastSeen) ? raw.lastSeen : 0, lastAway };
    }
  } catch (e) {}

  function saveHut() {
    try {
      const now = Date.now();
      localStorage.setItem(HUT_SAVE_KEY, JSON.stringify({
        owned: woodHut.owned ? 1 : 0,
        c: woodHut.c, r: woodHut.r, radius: woodHut.radius,
        trees: woodHut.trees.map(e => ({ c: e.c, r: e.r, v: e.v, s: e.s, flip: e.flip, ph: e.ph, felledAt: e.felledAt || 0, regrowAt: e.regrowAt || 0 })),
        lastSeen: now,
        lastAway: woodHut.lastAway
      }));
      woodHut.lastSeen = now;
    } catch (e) {}
  }

  function hutDuration(ms) {
    const m = Math.max(0, Math.round(ms / 60000));
    return m >= 120 ? (m / 60).toFixed(1) + ' h' : m >= 1 ? m + ' min' : Math.max(0, Math.round(ms / 1000)) + ' s';
  }

  // The tab may have been shut for a while. The hut banks one tree every six minutes, capped at 12 hours.
  function applyOfflineHutProgress() {
    if (!woodHut.owned) return;
    const now = Date.now();
    if (!woodHut.lastSeen) { woodHut.lastSeen = now; saveHut(); return; }
    if (woodHut.lastSeen > now) { woodHut.lastSeen = now; saveHut(); return; }
    const elapsed = Math.min(HUT_OFFLINE_CAP_MS, now - woodHut.lastSeen);
    const trees = Math.floor(elapsed / HUT_MS_PER_OFFLINE_TREE);
    const wood = trees * hutWoodPerTree();
    if (wood > 0 && typeof addWood === 'function') addWood(wood);
    if (trees > 0) {
      woodHut.lastAway = { ms: elapsed, trees, wood, at: now };
      setTimeout(() => {
        if (typeof toast === 'function') toast('While you were away: +' + wood + ' wood (' + trees + ' trees)');
      }, 1200);
    }
    woodHut.lastSeen = now;
    saveHut();
  }

  // ---- the hut's own small grove ----
  function hutTreeAllowed(t) {
    if (!woodHut.owned) return true;                 // old saves keep their forest-wide cutters until a hut is built
    const dc = t.c - (woodHut.c + HUT_N / 2), dr = t.r - (woodHut.r + HUT_N / 2), R = woodHut.radius + .45;
    return dc * dc + dr * dr <= R * R;
  }
  function hutDropPoint() {
    if (!woodHut.owned) return null;
    return { x: (woodHut.c + HUT_N / 2) * CELL, y: (woodHut.r + HUT_N + .2) * CELL };
  }
  function hutEmptyMessage() {
    return woodHut.owned ? 'The hut\u2019s grove is resting \u2014 its trees are growing back' : 'The woods around your village are clear';
  }
  function hutTreeAt(c, r) {
    for (const e of woodHut.trees) if (e.c === c && e.r === r) return e;
    return null;
  }
  function hutTreesStanding(now) {
    let n = 0;
    now = now || Date.now();
    for (const e of woodHut.trees) if (!e.felledAt || e.regrowAt <= now) n++;
    return n;
  }

  function hutInFoot(c, r) {
    return c >= woodHut.c && c < woodHut.c + HUT_N && r >= woodHut.r && r < woodHut.r + HUT_N;
  }
  function captureHutTrees() {
    woodHut.trees = [];
    for (const t of trees) {
      if (t.claim || t.dying || hutInFoot(t.c, t.r) || !hutTreeAllowed(t)) continue;
      woodHut.trees.push({ c: t.c, r: t.r, v: t.v, s: t.s, flip: t.flip, ph: t.ph, felledAt: 0, regrowAt: 0 });
    }
    woodHut.trees.sort((a, b) => (a.c + a.r) - (b.c + b.r) || a.c - b.c);
  }

  function removeHutWorldTree(t) {
    if (!t) return;
    const k = trees.indexOf(t); if (k >= 0) trees.splice(k, 1);
    if (occ.get(slot(t.c, t.r)) === t) occ.delete(slot(t.c, t.r));
    if (typeof dropTree === 'function') dropTree(t);
  }
  function createHutTree(e) {
    const old = occ.get(slot(e.c, e.r));
    if (old && old.type !== 'tree') return null;
    if (old && old.type === 'tree') return old;
    const t = { type: 'tree', x: (e.c + .5) * CELL, y: (e.r + .5) * CELL, c: e.c, r: e.r, v: e.v, s: e.s, flip: e.flip, ph: e.ph };
    trees.push(t); occ.set(slot(e.c, e.r), t);
    if (typeof buildTreeSprite === 'function') buildTreeSprite(t);
    return t;
  }
  function claimHutSlots() {
    if (!woodHut.owned) return;
    for (let j = 0; j < HUT_N; j++) for (let i = 0; i < HUT_N; i++) {
      const c = woodHut.c + i, r = woodHut.r + j;
      const old = occ.get(slot(c, r));
      if (old && old.type === 'tree') removeHutWorldTree(old);
      occ.set(slot(c, r), { type: 'hut', c, r });
    }
  }

  let hutWorldApplied = false;
  function initWoodHutWorld() {
    if (!woodHut.owned || hutWorldApplied || typeof trees === 'undefined') return;
    hutWorldApplied = true;
    claimHutSlots();
    if (!woodHut.trees.length) captureHutTrees();
    const now = Date.now();
    // The saved grove is the authority: rebuild it even when the random forest changed between visits.
    for (let i = trees.length - 1; i >= 0; i--) if (hutTreeAllowed(trees[i])) removeHutWorldTree(trees[i]);
    for (const e of woodHut.trees) {
      const inFoot = e.c >= woodHut.c && e.c < woodHut.c + HUT_N && e.r >= woodHut.r && e.r < woodHut.r + HUT_N;
      if (inFoot) continue;
      if (e.felledAt && e.regrowAt > now) continue;    // still a stump
      if (e.felledAt) { e.felledAt = 0; e.regrowAt = 0; }
      createHutTree(e);
    }
    drawWoodHut(); drawHutStumps();
    saveHut();
  }

  // called by 11-wood when an actual cutter fells a tree
  function onHutTreeFelled(t) {
    if (!woodHut.owned || !t || !hutTreeAllowed(t)) return;
    let e = hutTreeAt(t.c, t.r);
    if (!e) {
      e = { c: t.c, r: t.r, v: t.v, s: t.s, flip: t.flip, ph: t.ph, felledAt: 0, regrowAt: 0 };
      woodHut.trees.push(e);
    }
    const now = Date.now();
    e.felledAt = now; e.regrowAt = now + HUT_TREE_REGROW_MS;
    saveHut();
    setTimeout(() => { drawHutStumps(); if (hutPanelOpen) renderHutPanel(true); }, 500);
  }

  function tickHutTrees() {
    if (!woodHut.owned) return;
    const now = Date.now();
    let changed = false;
    for (let i = woodHut.trees.length - 1; i >= 0; i--) {
      const e = woodHut.trees[i];
      if (!e.felledAt || e.regrowAt > now) continue;
      const old = occ.get(slot(e.c, e.r));
      if (old && old.type !== 'tree') { woodHut.trees.splice(i, 1); changed = true; continue; }   // a farm/home took the tile
      if (!old) createHutTree(e);
      e.felledAt = 0; e.regrowAt = 0; changed = true;
    }
    if (changed) { drawHutStumps(); saveHut(); }
  }

  // ---- map art: the hut, its stumps and the outline of its grove ----
  let hutArt = null, hutStumpG = null, hutAreaG = null, hutArtBuilt = false;
  function placeHutArt() {
    if (!hutArt) return;
    const x = (woodHut.c + HUT_N / 2) * CELL, y = (woodHut.r + HUT_N) * CELL;
    hutArt.position.set(projX(x, y), projY(x, y)); hutArt.scale.set(1.5);
  }
  function drawWoodHut() {
    if (!woodHut.owned || typeof farmL === 'undefined') return;
    if (!hutArt) hutArt = farmL.addChild(new PX.Container());
    placeHutArt();
    if (hutArtBuilt) return;
    hutArtBuilt = true;
    const g = hutArt.addChild(new PX.Graphics());
    // shadow
    g.beginFill(0x000000, .18); g.drawEllipse(0, 10, 86, 26); g.endFill();
    // stacked firewood beside the hut
    for (let i = 0; i < 3; i++) {
      const yy = 0 - i * 7, w = 46 - i * 6;
      g.beginFill(0x3a220c); g.drawRoundedRect(-68, yy + 3, w, 9, 4.5); g.endFill();
      g.beginFill(i % 2 ? 0x7a4a22 : 0x8b5a2b); g.drawRoundedRect(-68, yy, w, 10, 5); g.endFill();
      g.beginFill(0xc79a5e); g.drawEllipse(-68 + w - 4, yy + 5, 6, 5); g.endFill();
    }
    // log walls
    g.beginFill(0x5a3a1c); g.drawRoundedRect(-34, -40, 68, 48, 8); g.endFill();
    g.beginFill(0x8b5a2b); g.drawRoundedRect(-30, -36, 60, 42, 6); g.endFill();
    for (let yy = -32; yy <= 4; yy += 10) {
      g.lineStyle({ width: 1.4, color: 0x4a2c0e, cap: 'round', join: 'round' });
      g.moveTo(-30, yy); g.lineTo(30, yy);
      g.lineStyle(0);
    }
    // door
    g.beginFill(0x3a220c); g.drawRoundedRect(-10, -20, 20, 32, 4); g.endFill();
    g.beginFill(0x4a2c0e); g.drawRoundedRect(-9, -19, 18, 30, 3); g.endFill();
    g.beginFill(0xffd36b); g.drawCircle(6, -10, 2.5); g.endFill();
    // windows
    g.beginFill(0xffd36b); g.drawRoundedRect(-24, -24, 10, 10, 2); g.endFill();
    g.beginFill(0xffe9c0); g.drawRoundedRect(-23, -23, 8, 8, 1.5); g.endFill();
    g.beginFill(0xffd36b); g.drawRoundedRect(14, -24, 10, 10, 2); g.endFill();
    g.beginFill(0xffe9c0); g.drawRoundedRect(15, -23, 8, 8, 1.5); g.endFill();
    // roof
    g.lineStyle({ width: 2.6, color: 0x5a3417, join: 'round', cap: 'round' });
    g.moveTo(-44, -36); g.lineTo(0, -70); g.lineTo(44, -36);
    g.lineStyle(0);
    g.beginFill(0xa8742f); g.drawPolygon([-44, -36, 0, -70, 44, -36]); g.endFill();
    g.beginFill(0x7a4a22); g.drawPolygon([-38, -38, 0, -65, 38, -38]); g.endFill();
    g.beginFill(0x6b4519); g.drawRect(20, -70, 8, 14); g.endFill();           // chimney
    // chopping block + axe at the front
    g.beginFill(0x4a2c0e); g.drawRoundedRect(42, 4, 20, 16, 4); g.endFill();
    g.beginFill(0x8a5a2f); g.drawRoundedRect(43, 3, 18, 7, 3.5); g.endFill();
    g.lineStyle({ width: 3, color: 0x6b4519, cap: 'round' }); g.moveTo(53, 5); g.lineTo(62, -14);
    g.lineStyle({ width: 1.6, color: 0x2f1d0c }); g.moveTo(57, -11); g.lineTo(67, -11);
  }

  function drawHutStumps() {
    if (typeof treeL === 'undefined') return;
    if (!hutStumpG) hutStumpG = treeL.addChildAt(new PX.Graphics(), 0);
    hutStumpG.clear();
    if (!woodHut.owned) return;
    const now = Date.now();
    for (const e of woodHut.trees) {
      if (!e.felledAt || e.regrowAt <= now) continue;
      const u = projX((e.c + .5) * CELL, (e.r + .5) * CELL), v = projY((e.c + .5) * CELL, (e.r + .5) * CELL);
      hutStumpG.beginFill(0x3a220c); hutStumpG.drawEllipse(u, v + 2, 15, 8); hutStumpG.endFill();
      hutStumpG.beginFill(0x8b5a2b); hutStumpG.drawEllipse(u, v, 13, 7); hutStumpG.endFill();
      hutStumpG.beginFill(0xc79a5e); hutStumpG.drawEllipse(u, v - 1, 9, 4.5); hutStumpG.endFill();
      hutStumpG.lineStyle({ width: 1.2, color: 0x6b4519 }); hutStumpG.drawEllipse(u, v - 1, 6, 3); hutStumpG.lineStyle(0);
    }
  }

  function drawHutArea() {
    if (!hutAreaG || !woodHut.owned) return;
    hutAreaG.clear();
    const cc = woodHut.c + HUT_N / 2, cr = woodHut.r + HUT_N / 2, R = woodHut.radius + .45, P = [];
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2, x = (cc + Math.cos(a) * R) * CELL, y = (cr + Math.sin(a) * R) * CELL;
      P.push(projX(x, y), projY(x, y));
    }
    hutAreaG.lineStyle({ width: 2.2 / zoom, color: 0x8adf6a, alpha: .7, join: 'round' });
    hutAreaG.beginFill(0x5ee664, .06); hutAreaG.drawPolygon(P); hutAreaG.endFill();
  }
  function setHutAreaVisible(on) {
    if (typeof farmFlatL === 'undefined') return;
    if (!hutAreaG) hutAreaG = farmFlatL.addChild(new PX.Graphics());
    hutAreaG.visible = !!on && woodHut.owned;
    if (hutAreaG.visible) drawHutArea();
  }

  // ---- DOM: build card, hovering tooltip and the small status sheet ----
  const hutInfoEl = document.getElementById('hutInfo'), hutBuyEl = document.getElementById('hutBuy');
  function findHutSpot() {
    const minC = Math.ceil(clearing.x0 / CELL), maxC = Math.floor(clearing.x1 / CELL) - HUT_N;
    const minR = Math.ceil(clearing.y0 / CELL), maxR = Math.floor(clearing.y1 / CELL) - HUT_N;
    let best = null, bestScore = Infinity, fallback = null, fallbackD = Infinity;
    for (let dr = -9; dr <= 9; dr++) for (let dc = -12; dc <= 12; dc++) {
      const c = home.c + dc, r = home.r + dr;
      if (c < minC || r < minR || c > maxC || r > maxR) continue;
      let free = true;
      for (let j = 0; j < HUT_N && free; j++) for (let i = 0; i < HUT_N; i++) if (occ.get(slot(c + i, r + j))) { free = false; break; }
      if (!free) continue;
      const d = Math.hypot(c + HUT_N / 2 - (home.c + HOME_N / 2), r + HUT_N / 2 - (home.r + HOME_N / 2));
      if (d < 5.5 || d > 10) continue;
      if (d < fallbackD) { fallbackD = d; fallback = { c, r }; }
      let treesNear = 0;
      const tc = c + HUT_N / 2, tr = r + HUT_N / 2, R = HUT_RADIUS + .45;
      for (const t of trees) { const dx = t.c - tc, dy = t.r - tr; if (dx * dx + dy * dy <= R * R) treesNear++; }
      if (treesNear < 3) continue;
      const score = d - Math.min(3, treesNear * .1) + Math.max(0, 12 - treesNear) * .35;
      if (score < bestScore) { bestScore = score; best = { c, r }; }
    }
    if (best || fallback) return best || fallback;
    for (let r = minR; r <= maxR; r++) for (let c = minC; c <= maxC; c++) {
      let free = true;
      for (let j = 0; j < HUT_N && free; j++) for (let i = 0; i < HUT_N; i++) if (occ.get(slot(c + i, r + j))) { free = false; break; }
      if (!free) continue;
      const d = Math.hypot(c - home.c, r - home.r);
      if (d < fallbackD) { fallbackD = d; fallback = { c, r }; }
    }
    return fallback;
  }

  function buildWoodHut() {
    if (woodHut.owned) return false;
    if (gold < HUT_COST) { if (typeof toast === 'function') toast('You need ' + HUT_COST + ' gold for the woodcutter hut'); renderWoodHutBuild(); return false; }
    const spot = findHutSpot();
    if (!spot) { if (typeof toast === 'function') toast('No room near your home for a woodcutter hut'); return false; }
    if (typeof spendGold !== 'function' || !spendGold(HUT_COST)) return false;
    woodHut.owned = true; woodHut.c = spot.c; woodHut.r = spot.r; woodHut.radius = HUT_RADIUS;
    woodHut.trees = []; woodHut.lastSeen = Date.now(); woodHut.lastAway = null;
    hutWorldApplied = false;
    if (typeof started !== 'undefined' && started) initWoodHutWorld();
    else { drawWoodHut(); saveHut(); }
    if (typeof renderBuild === 'function') renderBuild(); else renderWoodHutBuild();
    if (typeof refreshWoodHud === 'function') refreshWoodHud();
    openHutPanel();
    if (typeof toast === 'function') toast('Woodcutter Hut built! It only cuts trees in its own grove');
    return true;
  }

  function renderWoodHutBuild() {
    if (!hutInfoEl || !hutBuyEl) return;
    if (woodHut.owned) {
      hutInfoEl.textContent = hutTreesStanding() + ' / ' + woodHut.trees.length + ' trees \u00B7 ' + HUT_OFFLINE_TREES_PER_HOUR + ' trees/hour away';
      hutBuyEl.textContent = 'Built'; hutBuyEl.disabled = true; hutBuyEl.title = '';
      return;
    }
    hutInfoEl.textContent = 'Small grove \u00B7 ' + HUT_OFFLINE_TREES_PER_HOUR + ' trees/hour away';
    if (gold < HUT_COST) { hutBuyEl.textContent = 'Need ' + HUT_COST + ' gold'; hutBuyEl.disabled = true; hutBuyEl.title = 'Sell wheat at the market for gold'; }
    else { hutBuyEl.textContent = 'Build \u00B7 ' + HUT_COST + 'g'; hutBuyEl.disabled = false; hutBuyEl.title = ''; }
  }
  if (hutBuyEl) hutBuyEl.addEventListener('click', () => { if (!woodHut.owned) buildWoodHut(); });

  const hutPanel = document.createElement('div');
  hutPanel.id = 'hutpanel'; hutPanel.setAttribute('aria-hidden', 'true');
  hutPanel.innerHTML =
    '<div class="hp-head"><span class="hp-ico">' + HUT_ICON + '</span><div class="hp-tt"><div class="hp-title">Woodcutter Hut</div><div class="hp-sub" id="hutSub">A small grove by your home</div></div>' +
      '<button class="hp-x" id="hutClose" type="button" aria-label="Close">&#10005;</button></div>' +
    '<div class="hp-row"><span>Grove</span><b id="hutTreeCount">0 trees</b></div>' +
    '<div class="hp-row"><span>Woodcutters</span><b id="hutCrew">0</b></div>' +
    '<div id="hutNote"></div><div id="hutAway"></div>' +
    '<button id="hutMove" type="button">Move hut</button>';
  hud.appendChild(hutPanel);
  const hutSubEl = document.getElementById('hutSub'), hutTreeCountEl = document.getElementById('hutTreeCount');
  const hutCrewEl = document.getElementById('hutCrew');
  const hutNoteEl = document.getElementById('hutNote'), hutAwayEl = document.getElementById('hutAway');
  const hutMoveEl = document.getElementById('hutMove');

  let hutPanelOpen = false, hutPanelKey = '', hutHover = false;
  function renderHutPanel(force) {
    if (!hutPanel || !woodHut.owned) return;
    const now = Date.now(), standing = hutTreesStanding(now), total = woodHut.trees.length;
    let next = 0;
    for (const e of woodHut.trees) if (e.felledAt && e.regrowAt > now && (!next || e.regrowAt < next)) next = e.regrowAt;
    const crew = typeof roles !== 'undefined' ? roles.filter(r => r === 'woodcutter').length : 0;
    const away = woodHut.lastAway ? (woodHut.lastAway.wood + '|' + woodHut.lastAway.trees + '|' + woodHut.lastAway.ms) : '';
    const key = [standing, total, next ? Math.ceil((next - now) / 1000) : 0, crew, away].join('|');
    if (!force && key === hutPanelKey) return;
    hutPanelKey = key;
    if (hutSubEl) hutSubEl.textContent = 'Cuts trees in its own small grove';
    if (hutTreeCountEl) hutTreeCountEl.textContent = standing + ' / ' + total + ' standing';
    if (hutCrewEl) hutCrewEl.textContent = String(crew);
    if (hutNoteEl) {
      if (!crew) hutNoteEl.textContent = 'Village woodcutters will tend this grove as soon as hands are free.';
      else if (!standing) hutNoteEl.textContent = 'The grove is resting \u2014 the next tree regrows in ' + hudClock(next - now) + '.';
      else hutNoteEl.textContent = 'Your woodcutters work this grove automatically. Tap a stump to clear it.';
    }
    if (hutAwayEl) {
      const a = woodHut.lastAway;
      hutAwayEl.textContent = a && a.wood > 0 ? 'Last away: +' + a.wood + ' wood from ' + a.trees + ' trees (' + hutDuration(a.ms) + ').' : '';
    }
  }
  function hudClock(ms) {
    if (typeof clockText === 'function') return clockText(ms);
    const s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function openHutPanel() {
    if (!woodHut.owned || !hutPanel) return false;
    hutPanelOpen = true;
    hutPanel.style.display = 'block'; hutPanel.setAttribute('aria-hidden', 'false');
    if (typeof setTradeOpen === 'function') setTradeOpen(false);
    if (typeof closeHomePanel === 'function') closeHomePanel();
    if (typeof setBuildOpen === 'function') setBuildOpen(false);
    else if (typeof buildPanel !== 'undefined' && buildPanel) { buildPanel.style.display = 'none'; buildBtn.classList.remove('open'); }
    renderHutPanel(true); setHutAreaVisible(true);
    return true;
  }
  function closeHutPanel() {
    hutPanelOpen = false;
    if (hutPanel) { hutPanel.style.display = 'none'; hutPanel.setAttribute('aria-hidden', 'true'); }
    setHutAreaVisible(hutHover);
  }
  const hutCloseEl = document.getElementById('hutClose');
  if (hutCloseEl) hutCloseEl.addEventListener('click', closeHutPanel);
  window.addEventListener('pointerdown', e => {
    if (hutPanelOpen && hutPanel && !hutPanel.contains(e.target)) closeHutPanel();
  }, true);

  function hutAt(sx, sy) {
    if (!woodHut.owned || typeof slotAt !== 'function') return false;
    const pos = movingHut || woodHut;
    const s = slotAt(sx, sy);
    return !!s && s.c >= pos.c - .5 && s.c < pos.c + HUT_N + .5 && s.r >= pos.r - .5 && s.r < pos.r + HUT_N + .5;
  }
  function hutTap(sx, sy) {
    if (!hutAt(sx, sy)) return false;
    openHutPanel();
    return true;
  }

  // ---- moving the hut: same friendly feel as farms, but a 2x2 footprint ----
  const hutClamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hutTileOK(c, r) {
    const o = occ.get(slot(c, r));
    return !o || o.type === 'hut';
  }
  function hutFootOK(c, r) {
    if (c < 0 || r < 0 || c + HUT_N > WORLD_W / CELL || r + HUT_N > WORLD_H / CELL) return false;
    for (let j = 0; j < HUT_N; j++) for (let i = 0; i < HUT_N; i++) if (!hutTileOK(c + i, r + j)) return false;
    return true;
  }
  function startMovingHut(sx, sy, armed) {
    if (!woodHut.owned || movingHut) return false;
    if ((typeof placing !== 'undefined' && placing) || (typeof movingFarm !== 'undefined' && movingFarm) || (typeof drag !== 'undefined' && drag)) return false;
    const s = (typeof slotAt === 'function' && slotAt(sx, sy)) || { c: woodHut.c, r: woodHut.r };
    for (let j = 0; j < HUT_N; j++) for (let i = 0; i < HUT_N; i++) {
      const o = occ.get(slot(woodHut.c + i, woodHut.r + j));
      if (o && o.type === 'hut') occ.delete(slot(woodHut.c + i, woodHut.r + j));
    }
    movingHut = {
      c: woodHut.c, r: woodHut.r, oc: woodHut.c, or: woodHut.r,
      offC: hutClamp(s.c - woodHut.c, 0, HUT_N - 1), offR: hutClamp(s.r - woodHut.r, 0, HUT_N - 1),
      id: null, held: !armed, q: { x: sx, y: sy }, ok: true, armed: !!armed, moved: false
    };
    closeHutPanel(); setHutAreaVisible(true); barKey = '#';
    return true;
  }
  function setMovingHutPos(c, r) {
    if (!movingHut) return;
    c = hutClamp(c, 0, WORLD_W / CELL - HUT_N); r = hutClamp(r, 0, WORLD_H / CELL - HUT_N);
    if (c === movingHut.c && r === movingHut.r) return;
    movingHut.c = c; movingHut.r = r; movingHut.ok = hutFootOK(c, r);
    woodHut.c = c; woodHut.r = r;
    drawWoodHut(); drawHutArea(); barKey = '#';
  }
  function hutMoveTo(sx, sy) {
    if (!movingHut || typeof slotAt !== 'function') return;
    const s = slotAt(sx, sy); if (!s) return;
    setMovingHutPos(s.c - movingHut.offC, s.r - movingHut.offR);
    movingHut.moved = true;
  }
  function releaseOldHutTrees() {
    const now = Date.now();
    for (const e of woodHut.trees) {
      if (e.felledAt && e.regrowAt > now) continue;
      if (!occ.get(slot(e.c, e.r))) createHutTree(e);
    }
    woodHut.trees = [];
  }
  function captureHutGrove() {
    for (const t of trees.slice()) {
      if (!hutTreeAllowed(t)) continue;
      if (hutInFoot(t.c, t.r)) continue;          // the hut itself clears its own footprint
      if (t.claim || t.dying) continue;
      woodHut.trees.push({ c: t.c, r: t.r, v: t.v, s: t.s, flip: t.flip, ph: t.ph, felledAt: 0, regrowAt: 0 });
    }
    woodHut.trees.sort((a, b) => (a.c + a.r) - (b.c + b.r) || a.c - b.c);
  }
  function endMovingHut(commit) {
    if (!movingHut) return;
    const m = movingHut;
    if (commit) {
      if (!hutFootOK(m.c, m.r)) { mvBar.classList.remove('shake'); void mvBar.offsetWidth; mvBar.classList.add('shake'); return; }
      const sameSpot = m.c === m.oc && m.r === m.or;
      woodHut.c = m.c; woodHut.r = m.r;
      if (!sameSpot) {
        releaseOldHutTrees();          // old grove becomes ordinary forest again
        captureHutGrove();             // new trees become the hut's grove
      }
      claimHutSlots();
      saveHut(); drawWoodHut(); drawHutStumps();
      if (!sameSpot && typeof toast === 'function') toast('Woodcutter Hut moved');
    } else {
      woodHut.c = m.oc; woodHut.r = m.or;
      claimHutSlots(); drawWoodHut(); drawHutStumps();
    }
    movingHut = null; barKey = '#'; setHutAreaVisible(false);
    if (hutPanelOpen) renderHutPanel(true);
  }
  if (hutMoveEl) hutMoveEl.addEventListener('click', () => {
    if (!hutPanelOpen) return;
    const wx = (woodHut.c + HUT_N / 2) * CELL, wy = (woodHut.r + HUT_N / 2) * CELL;
    startMovingHut((projX(wx, wy) - cpx) * zoom + cw / 2, (projY(wx, wy) - cpy) * zoom + ch / 2, true);
  });

  // tap a stump and it is gone for good
  function tapHutStump(sx, sy) {
    if (!woodHut.owned) return false;
    const now = Date.now();
    for (let i = woodHut.trees.length - 1; i >= 0; i--) {
      const e = woodHut.trees[i];
      if (!e.felledAt || e.regrowAt <= now) continue;
      const u = projX((e.c + .5) * CELL, (e.r + .5) * CELL), v = projY((e.c + .5) * CELL, (e.r + .5) * CELL);
      const bx = (u - cpx) * zoom + cw / 2, by = (v - cpy) * zoom + ch / 2;
      if (Math.hypot(sx - bx, sy - by) > 28 * Math.max(.7, zoom) + 12) continue;
      woodHut.trees.splice(i, 1);
      const w = occ.get(slot(e.c, e.r));
      if (w && w.type === 'tree') removeHutWorldTree(w);
      if (typeof leafBurst === 'function') leafBurst(u, v, 4);
      drawHutStumps(); saveHut(); if (hutPanelOpen) renderHutPanel(true);
      if (typeof toast === 'function') toast('Stump cleared');
      return true;
    }
    return false;
  }

  const hutTip = document.createElement('div');
  hutTip.id = 'huttip'; document.body.appendChild(hutTip);
  function showHutTip(clientX, clientY) {
    const standing = hutTreesStanding();
    hutTip.innerHTML = 'Woodcutter Hut<small>' + standing + ' / ' + woodHut.trees.length + ' trees in the grove \u00B7 tap for details</small>';
    hutTip.style.display = 'block';
    hutTip.style.left = Math.max(8, Math.min(window.innerWidth - 220, clientX + 14)) + 'px';
    hutTip.style.top = Math.max(8, clientY - 54) + 'px';
  }
  function hideHutTip() { hutTip.style.display = 'none'; }
  if (canvas) canvas.addEventListener('pointermove', e => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const q = typeof pt === 'function' ? pt(e) : { x: e.clientX, y: e.clientY };
    hutHover = hutAt(q.x, q.y);
    if (hutHover) { showHutTip(e.clientX, e.clientY); if (!hutPanelOpen) setHutAreaVisible(true); }
    else { hideHutTip(); if (!hutPanelOpen) setHutAreaVisible(false); }
  });
  canvas.addEventListener('pointerleave', () => { hutHover = false; hideHutTip(); if (!hutPanelOpen) setHutAreaVisible(false); });

  // ---- boot: award the away time, show the card, then keep timestamps fresh ----
  applyOfflineHutProgress();
  renderWoodHutBuild();
  if (typeof refreshWoodHud === 'function') refreshWoodHud();
  drawWoodHut(); drawHutStumps();
  if (typeof started !== 'undefined' && started) initWoodHutWorld();
  setInterval(() => {
    if (!woodHut.owned) return;
    tickHutTrees();
    if (hutPanelOpen) renderHutPanel();
    if (hutHover && !hutPanelOpen) drawHutArea();
  }, 1000);
  setInterval(() => { if (woodHut.owned) saveHut(); }, 30000);
  window.addEventListener('pagehide', () => { if (woodHut.owned) saveHut(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && woodHut.owned) saveHut(); });

  window.woodHut = {
    state: () => woodHut, build: buildWoodHut, open: openHutPanel, close: closeHutPanel,
    save: saveHut, offline: applyOfflineHutProgress, allowed: hutTreeAllowed, drop: hutDropPoint,
    cost: HUT_COST, radius: HUT_RADIUS, offlineTreesPerHour: HUT_OFFLINE_TREES_PER_HOUR,
    regrowMs: HUT_TREE_REGROW_MS, offlineCapMs: HUT_OFFLINE_CAP_MS
  };

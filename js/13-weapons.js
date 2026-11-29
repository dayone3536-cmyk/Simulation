// ---------- weapons: swords, bows, arrows, shields and a placeable catapult ----------
// Crafted from the Build panel's Weapons tab. Costs gold + wood.
// The catapult is a siege structure you place on the map (like a farm).
// Everything saves to localStorage so your armory survives a refresh.

const WEAPON_SAVE_KEY = 'weapons';

// weapon definitions: { id, name, kind, wood, gold, desc, placeable }
// kind = 'melee' | 'ranged' | 'ammo' | 'defense' | 'siege'
const WEAPONS = [
  { id: 'sword',   name: 'Sword',   kind: 'melee',   wood: 4,  gold: 20, desc: 'Melee weapon for your villagers', placeable: false },
  { id: 'bow',     name: 'Bow',     kind: 'ranged',  wood: 6,  gold: 35, desc: 'Ranged weapon for your villagers', placeable: false },
  { id: 'arrow',   name: 'Arrows',  kind: 'ammo',    wood: 2,  gold:  5, desc: 'Ammo &middot; 5 arrows',           placeable: false, qty: 5 },
  { id: 'shield',  name: 'Shield',  kind: 'defense', wood: 5,  gold: 25, desc: 'Defense for your villagers',       placeable: false },
  { id: 'catapult',name: 'Catapult',kind: 'siege',   wood: 12, gold: 80, desc: 'Siege engine &middot; place on map', placeable: true },
];

const WEAPON_BY_ID = {};
for (const w of WEAPONS) WEAPON_BY_ID[w.id] = w;

// saved armory: { sword: 0, bow: 0, arrow: 0, shield: 0, catapult: 0 }
let weapons = { sword: 0, bow: 0, arrow: 0, shield: 0, catapult: 0 };
try {
  const raw = JSON.parse(localStorage.getItem(WEAPON_SAVE_KEY) || '{}');
  for (const id of Object.keys(WEAPON_BY_ID)) {
    if (Number.isInteger(raw[id]) && raw[id] >= 0) weapons[id] = raw[id];
  }
} catch (e) {}

const saveWeapons = () => { try { localStorage.setItem(WEAPON_SAVE_KEY, JSON.stringify(weapons)); } catch (e) {} };

// ---- catapult placement state (mirrors farm placing) ----
let placingWeapon = null;   // { id, c, r, rot } while a catapult is being placed
let catapults = [];         // placed catapults on the map: { c, r, rot }
let placingCatapultVisual = null; // Pixi container for the ghost preview

const CATAPULT_W = 4, CATAPULT_H = 2;   // footprint in slots
const catCols = rot => rot ? CATAPULT_H : CATAPULT_W;
const catRows = rot => rot ? CATAPULT_W : CATAPULT_H;

function weaponCost(w) { return { wood: w.wood, gold: w.gold }; }

// ---- craft a weapon from the armory ----
function craftWeapon(id) {
  const w = WEAPON_BY_ID[id];
  if (!w) return false;
  if (typeof spendGold !== 'function' || typeof spendWood !== 'function') return false;
  if (gold < w.gold) { if (typeof toast === 'function') toast('Need ' + w.gold + 'g'); return false; }
  if (woodCount < w.wood) { if (typeof toast === 'function') toast('Need ' + w.wood + ' wood'); return false; }
  if (!spendGold(w.gold)) return false;
  if (!spendWood(w.wood)) { spendGold(-w.gold); return false; } // refund if wood fails (shouldn't happen)

  if (w.placeable) {
    // catapult: enter placement mode instead of instant grant
    const spot = findWeaponSpot(0);
    placingWeapon = { id, c: spot.c, r: spot.r, rot: spot.rot };
    sel = null; hov = null; drag = null;
    buildPanel.style.display = 'none'; buildBtn.classList.remove('open');
    buildWeaponGhost(placingWeapon);
    toast('Tap the map to place your catapult');
    renderWeapons();
    return true;
  }

  weapons[id] = (weapons[id] || 0) + (w.qty || 1);
  saveWeapons();
  renderWeapons();
  if (typeof refreshWoodHud === 'function') refreshWoodHud();
  if (typeof toast === 'function') toast('Crafted ' + w.name + (w.qty ? ' \u00d7 ' + w.qty : ''));
  return true;
}
// ---- tab switching in the build panel ----
const tabBuildings = document.getElementById('tabBuildings');
const tabWeapons   = document.getElementById('tabWeapons');
const sectionBuildings = document.getElementById('sectionBuildings');
const sectionWeapons   = document.getElementById('sectionWeapons');

function setBuildTab(name) {
  if (name === 'weapons') {
    tabBuildings.classList.remove('active'); tabBuildings.setAttribute('aria-pressed', 'false');
    tabWeapons.classList.add('active');      tabWeapons.setAttribute('aria-pressed', 'true');
    if (sectionBuildings) sectionBuildings.classList.add('hidden');
    if (sectionWeapons)   sectionWeapons.classList.remove('hidden');
    renderWeapons();
  } else {
    tabBuildings.classList.add('active');    tabBuildings.setAttribute('aria-pressed', 'true');
    tabWeapons.classList.remove('active');   tabWeapons.setAttribute('aria-pressed', 'false');
    if (sectionBuildings) sectionBuildings.classList.remove('hidden');
    if (sectionWeapons)   sectionWeapons.classList.add('hidden');
  }
}

if (tabBuildings) tabBuildings.addEventListener('click', () => setBuildTab('buildings'));
if (tabWeapons)   tabWeapons.addEventListener('click',   () => setBuildTab('weapons'));

// close build panel also cancels weapon placement
const _setBuildOpen = setBuildOpen;
window.setBuildOpen = function (o) {
  if (!o && placingWeapon) { cancelWeaponPlacement(); }
  if (typeof _setBuildOpen === 'function') _setBuildOpen(o);
};

function cancelWeaponPlacement() {
  if (!placingWeapon) return;
  if (placingCatapultVisual) { placingCatapultVisual.removeFromParent(); placingCatapultVisual.destroy({children:true}); placingCatapultVisual = null; }
  placingWeapon = null; barKey = '#';
  renderWeapons();
}
// ---- catapult placement ghost + input ----
function buildWeaponGhost(w) {
  if (!farmL) return;
  if (placingCatapultVisual) { placingCatapultVisual.removeFromParent(); placingCatapultVisual.destroy({children:true}); }
  placingCatapultVisual = farmL.addChild(new PX.Container());
  const g = placingCatapultVisual.addChild(new PX.Graphics());
  const x0 = w.c * CELL, y0 = w.r * CELL;
  const cols = catCols(w.rot), rows = catRows(w.rot);
  const P = [
    projX(x0, y0), projY(x0, y0),
    projX((x0 + cols * CELL), y0), projY((x0 + cols * CELL), y0),
    projX((x0 + cols * CELL), (y0 + rows * CELL)), projY((x0 + cols * CELL), (y0 + rows * CELL)),
    projX(x0, (y0 + rows * CELL)), projY(x0, (y0 + rows * CELL))
  ];
  const ok = weaponSpotOK(w.c, w.r, w.rot);
  g.lineStyle({ width: 3 / zoom, color: ok ? 0x50e664 : 0xf0463c, alpha: 1, join: 'round' });
  g.beginFill(ok ? 0x50e664 : 0xf0463c, .18); g.drawPolygon(P); g.endFill();
  // catapult hint: simple silhouette
  const cx = projX((x0 + cols * CELL / 2), (y0 + rows * CELL / 2));
  const cy = projY((x0 + cols * CELL / 2), (y0 + rows * CELL / 2));
  g.lineStyle({ width: 4, color: 0x8b5a2b, join: 'round' });
  g.moveTo(cx - 26, cy + 8); g.lineTo(cx + 26, cy + 8);
  g.moveTo(cx, cy + 8); g.lineTo(cx, cy - 40);
  g.moveTo(cx - 18, cy - 40); g.lineTo(cx + 18, cy - 40);
  g.beginFill(0xa8742f); g.drawCircle(cx, cy - 46, 7); g.endFill();
}

function updateWeaponPlacement(sx, sy) {
  if (!placingWeapon) return;
  const s = slotAt(sx, sy); if (!s) return;
  const cols = catCols(placingWeapon.rot), rows = catRows(placingWeapon.rot);
  placingWeapon.c = clampI(s.c - Math.floor(cols / 2), 0, WORLD_W / CELL - cols);
  placingWeapon.r = clampI(s.r - Math.floor(rows / 2), 0, WORLD_H / CELL - rows);
  buildWeaponGhost(placingWeapon);
  barKey = '#';
}

function commitWeaponPlacement() {
  if (!placingWeapon) return;
  const w = placingWeapon;
  if (!weaponSpotOK(w.c, w.r, w.rot)) { mvBar.classList.remove('shake'); void mvBar.offsetWidth; mvBar.classList.add('shake'); return; }
  if (typeof spendGold !== 'function' || typeof spendWood !== 'function') return;
  if (!spendGold(w.id === 'catapult' ? 80 : 0)) return;
  if (!spendWood(w.id === 'catapult' ? 12 : 0)) { spendGold(80); return; }

  const cat = { c: w.c, r: w.r, rot: w.rot };
  catapults.push(cat);
  claimWeaponSlots(cat);
  saveWeapons();
  drawCatapults();

  if (placingCatapultVisual) { placingCatapultVisual.removeFromParent(); placingCatapultVisual.destroy({children:true}); placingCatapultVisual = null; }
  placingWeapon = null; barKey = '#';
  renderWeapons();
  if (typeof toast === 'function') toast('Catapult placed on the ridge');
}

function claimWeaponSlots(cat) {
  const cols = catCols(cat.rot), rows = catRows(cat.rot);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const c = cat.c + i, r = cat.r + j;
    const old = occ.get(slot(c, r));
    if (old && old.type === 'tree') { dropTree(old); const k = trees.indexOf(old); if (k >= 0) trees.splice(k, 1); }
    occ.set(slot(c, r), { type: 'catapult', c, r });
  }
}

function drawCatapults() {
  if (!farmL) return;
  for (const cat of catapults) {
    if (cat.spr) continue;
    const x0 = cat.c * CELL, y0 = cat.r * CELL;
    const cols = catCols(cat.rot), rows = catRows(cat.rot);
    const cont = farmL.addChild(new PX.Container());
    const g = cont.addChild(new PX.Graphics());
    // base
    g.beginFill(0x5a3a1c); g.drawRoundedRect(-cols*CELL/2 + 10, -rows*CELL/2 + 8, cols*CELL - 20, rows*CELL - 16, 10); g.endFill();
    g.beginFill(0x8b5a2b); g.drawRoundedRect(-cols*CELL/2 + 16, -rows*CELL/2 + 14, cols*CELL - 32, rows*CELL - 28, 6); g.endFill();
    // arm
    g.lineStyle({ width: 5, color: 0x6b4520, join: 'round', cap: 'round' });
    g.moveTo(0, 0); g.lineTo(0, -40);
    g.beginFill(0xa8742f); g.drawCircle(0, -46, 6); g.endFill();
    cont.position.set(projX((x0 + cols*CELL/2), (y0 + rows*CELL/2)), projY((x0 + cols*CELL/2), (y0 + rows*CELL/2)));
    cat.spr = cont;
  }
}
// ---- input wiring for placement ----
const canvasEl = document.getElementById('c');
if (canvasEl) {
  canvasEl.addEventListener('pointerdown', (e) => {
    if (placingWeapon && e.target === canvasEl) {
      const q = typeof pt === 'function' ? pt(e) : { x: e.clientX, y: e.clientY };
      updateWeaponPlacement(q.x, q.y);
    }
  }, { passive: false });
}

const _mvOk = document.getElementById('mvOk');
const _mvNo = document.getElementById('mvNo');
if (_mvOk) _mvOk.addEventListener('click', () => { if (placingWeapon) { commitWeaponPlacement(); return; } });
if (_mvNo) _mvNo.addEventListener('click', () => { if (placingWeapon) { cancelWeaponPlacement(); return; } });

const _updateHome = updateHome;
updateHome = function (time) {
  _updateHome(time);
  if (placingWeapon) { moveTickWeapon(); updateWeaponGrid(); }
};
function moveTickWeapon() {
  if (placingWeapon && placingWeapon.q) {
    const m = 70, q = placingWeapon.q; let dx = 0, dy = 0;
    if (q.x < m) dx = -(m - q.x) / m; else if (q.x > cw - m) dx = (q.x - (cw - m)) / m;
    if (q.y < m) dy = -(m - q.y) / m; else if (q.y > ch - m) dy = (q.y - (ch - m)) / m;
    if (dx || dy) { cpx += dx * 9 / zoom; cpy += dy * 9 / zoom; clampCam(); }
  }
}
function updateWeaponGrid() {
  if (!placingWeapon) return;
  const ok = weaponSpotOK(placingWeapon.c, placingWeapon.r, placingWeapon.rot);
  barKey = '#';
  mvBar.style.display = 'flex';
  mvBar.classList.toggle('bad', !ok);
  mvMsg.innerHTML = ok ? 'Looks good!<small>Tap \u2713 to place the catapult</small>' : 'Can\u2019t build here<small>Move to a free spot</small>';
}

// ---- build panel rendering for weapons ----
const wpSword   = document.getElementById('weaponBuySword');
const wpBow     = document.getElementById('weaponBuyBow');
const wpArrow   = document.getElementById('weaponBuyArrow');
const wpShield  = document.getElementById('weaponBuyShield');
const wpCatapult= document.getElementById('weaponBuyCatapult');

function renderWeapons() {
  if (!wpSword) return;
  const canCraft = (w) => gold >= w.gold && woodCount >= w.wood;
  const setBtn = (btn, w) => {
    if (!btn) return;
    btn.disabled = !canCraft(w);
    btn.textContent = 'Craft \u00b7 ' + w.gold + 'g';
    btn.title = w.wood + ' wood \u00b7 ' + w.gold + ' gold';
  };
  setBtn(wpSword,   WEAPON_BY_ID.sword);
  setBtn(wpBow,     WEAPON_BY_ID.bow);
  setBtn(wpArrow,   WEAPON_BY_ID.arrow);
  setBtn(wpShield,  WEAPON_BY_ID.shield);
  setBtn(wpCatapult, WEAPON_BY_ID.catapult);

  // also refresh the building cards so gold/wood state stays in sync
  if (typeof renderBuild === 'function') renderBuild();
}

function bindWeaponCraft() {
  if (wpSword)   wpSword.addEventListener('click',   () => { if (!placingWeapon) craftWeapon('sword'); });
  if (wpBow)     wpBow.addEventListener('click',     () => { if (!placingWeapon) craftWeapon('bow'); });
  if (wpArrow)   wpArrow.addEventListener('click',   () => { if (!placingWeapon) craftWeapon('arrow'); });
  if (wpShield)  wpShield.addEventListener('click',  () => { if (!placingWeapon) craftWeapon('shield'); });
  if (wpCatapult)wpCatapult.addEventListener('click', () => { if (!placingWeapon) craftWeapon('catapult'); });
}

// ---- boot ----
bindWeaponCraft();
renderWeapons();

window.weapons = {
  list: () => weapons,
  count: id => weapons[id] || 0,
  craft: craftWeapon,
  save: saveWeapons,
  catapults: () => catapults,
  WEAPONS: () => WEAPONS,
};
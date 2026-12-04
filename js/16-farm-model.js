// ---------- the wheat-farm model: assets/farm.glb is a small Blender diorama, so it is
// rendered once from the game's isometric angle and used as the farm's field art ----------
// The GLB is loaded in the browser with three.js (from the same CDN family as Pixi).
// The .glb holds several copies of the bed (Blender duplicates). We keep the largest
// cluster — the real model — recolor its base plate to brown soil, center it on the
// 5x2 field, then bake two sprites (rot 0 / rot 1). Scale is uniform, so nothing stretches.
import * as THREE from 'https://esm.sh/three@0.170.0';
import { GLTFLoader } from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';

const IX = Math.SQRT1_2, IY = IX / 2;
const projX = (x, y) => (x - y) * IX;
const projY = (x, y) => (x + y) * IY;
const ELEV = 30 * Math.PI / 180;
const CAM_DIR = new THREE.Vector3(Math.cos(ELEV) * Math.cos(Math.PI / 4), Math.sin(ELEV), Math.cos(ELEV) * Math.sin(Math.PI / 4));
const CAM_UP = new THREE.Vector3(-Math.sin(ELEV) * Math.SQRT1_2, Math.cos(ELEV), -Math.sin(ELEV) * Math.SQRT1_2);

function isGreenGround(mesh) {
  const c = mesh.material && mesh.material.color;
  return !!c && c.r < .15 && c.g > .5 && c.b < .15;
}

// The exported diorama has three flat planting strips lying on the base plate
// (two of them bright blue). We keep only the two primary strips to match the
// 5×2 field footprint, and paint any blue strips as soil brown.
// In-game they read as three separate blocks, so the first two are painted
// the same soil brown as the base and the bed reads as one.
function isBlueStrip(mesh) {
  const c = mesh.material && mesh.material.color;
  return !!c && c.r < .05 && c.g < .05 && c.b > .9;
}

function groupMeshes(root, maxStrips = 2) {          // split the file into its strips
  const meshes = [];
  root.updateMatrixWorld(true);
  root.traverse(o => { if (o.isMesh) { const p = new THREE.Vector3(); o.getWorldPosition(p); meshes.push({ o, p }); } });
  const parent = meshes.map((_, i) => i);
  const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
  // Only join meshes that are close together — limits us to the intended strip count
  for (let i = 0; i < meshes.length; i++) for (let j = i + 1; j < meshes.length; j++)
    if (Math.hypot(meshes[i].p.x - meshes[j].p.x, meshes[i].p.z - meshes[j].p.z) < 25) join(i, j);
  const groups = new Map();
  meshes.forEach((m, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(m); });
  // Keep only the first maxStrips groups (earliest-discovered strips)
  const stripGroups = [];
  let counted = 0;
  for (const g of groups.values()) {
    if (counted >= maxStrips) break;
    stripGroups.push(g);
    counted++;
  }
  // Return the kept strips (prefer larger strips if available)
  if (stripGroups.length === 0) return [];
  if (stripGroups.length === 1) return stripGroups[0];
  // Return both strips combined as separate groups will be handled in bakeBed
  return stripGroups;
}

function bakeBed(root, keep, maxStrips = 2) {         // flatten the chosen copy into one small model
  const model = new THREE.Group();
  // keep may be a single group array or an array of groups; handle both
  const strips = Array.isArray(keep[0]) ? keep : [keep];
  // Take up to maxStrips strips
  const keepStrips = strips.slice(0, maxStrips);
  for (const strip of keepStrips) {
    for (const { o } of strip) {
      o.updateWorldMatrix(true, false);
      const mat = o.material.clone();
      if (isGreenGround(o) || isBlueStrip(o)) mat.color.set(0x6f4a28);   // unite the base plate and its strips into one soil bed
      const m = new THREE.Mesh(o.geometry, mat);
      m.applyMatrix4(o.matrixWorld);
      model.add(m);
    }
  }
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const norm = new THREE.Group();
  model.position.set(-center.x, -box.min.y, -center.z);
  norm.add(model);
  return { norm, size };
}

function bakeBed(root, keep) {         // flatten the chosen copy into one small model
  const model = new THREE.Group();
  for (const { o } of keep) {
    o.updateWorldMatrix(true, false);
    const mat = o.material.clone();
    if (isGreenGround(o) || isBlueStrip(o)) mat.color.set(0x6f4a28);   // unite the base plate and its strips into one soil bed
    const m = new THREE.Mesh(o.geometry, mat);
    m.applyMatrix4(o.matrixWorld);
    model.add(m);
  }
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const norm = new THREE.Group();
  model.position.set(-center.x, -box.min.y, -center.z);
  norm.add(model);
  return { norm, size };
}

function buildAssembly(bed, rot, FW, FH) {
  const g = new THREE.Group();
  const bw = rot ? FH : FW;            // one bed, centered on the field
  const bd = rot ? FW : FH;
  const s = Math.min(bw / bed.size.x, bd / bed.size.z);
  const b = bed.norm.clone(true);
  b.scale.set(s, s, s);
  b.position.set(bw / 2, 0, bd / 2);
  g.add(b);
  return g;
}

function renderView(assembly, rot, FW, FH) {
  const W = 1024;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b8f4a, 1.9));
  const sun = new THREE.DirectionalLight(0xfff1cc, 2.1); sun.position.set(180, 260, 120); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc6dcff, .7); fill.position.set(-160, 140, -140); scene.add(fill);
  scene.add(new THREE.AmbientLight(0xffffff, .35));
  scene.add(assembly);

  const box = new THREE.Box3().setFromObject(assembly);
  const center = box.getCenter(new THREE.Vector3());
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 4000);
  camera.up.copy(CAM_UP);
  camera.position.copy(center).addScaledVector(CAM_DIR, 800);
  camera.lookAt(center);
  camera.updateMatrixWorld(true);

  // fit the orthographic frame to everything the model draws
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    min.min(v); max.max(v);
  }
  const pad = 4;
  camera.left = min.x - pad; camera.right = max.x + pad;
  camera.bottom = min.y - pad; camera.top = max.y + pad;
  camera.updateProjectionMatrix();

  const H = Math.round(W * (camera.top - camera.bottom) / (camera.right - camera.left));
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, camera);

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  cv.getContext('2d').drawImage(renderer.domElement, 0, 0);
  renderer.dispose();
  renderer.forceContextLoss();

  // map the rendered pixels back onto the game's projected footprint
  const fw = rot ? FH : FW, fh = rot ? FW : FH;
  const corners = [[0, 0], [fw, 0], [0, fh], [fw, fh]].map(([x, y]) => {
    const p = new THREE.Vector3(x, 0, y).project(camera);
    return { px: (p.x * .5 + .5) * W, py: (-p.y * .5 + .5) * H, gx: projX(x, y), gy: projY(x, y) };
  });
  const [a, b, c, d] = corners;
  const scaleX = (a.gx - c.gx) / (a.px - c.px);      // (fw,0) vs (0,fh)
  const scaleY = (d.gy - b.gy) / (d.py - b.py);      // (fw,fh) vs (0,0)
  const layout = {
    posX: a.gx - a.px * scaleX,
    posY: b.gy - b.py * scaleY,
    w: W * scaleX,
    h: H * scaleY
  };
  return { canvas: cv, layout };
}

async function main() {
  const art = window.__farmArt;
  if (!art || !window.PIXI) return;
  const gltf = await new GLTFLoader().loadAsync('assets/farm.glb');
  const keep = groupMeshes(gltf.scene, 2);   // keep only 2 strips to match 5×2 field
  if (!keep.length) return;
  const bed = bakeBed(gltf.scene, keep, 2);
  const textures = [], layouts = [];
  for (const rot of [0, 1]) {
    const assembly = buildAssembly(bed, rot, art.FW, art.FH);
    const view = renderView(assembly, rot, art.FW, art.FH);
    textures.push(window.PIXI.Texture.from(view.canvas));
    layouts.push(view.layout);
  }
  window.FARM_MODEL = { ready: true, textures, layouts };
  art.rebuildAll();
}

main().catch(err => console.warn('Farm model could not be loaded; using the drawn farm art.', err));

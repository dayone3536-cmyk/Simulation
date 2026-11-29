// ---------- assets-loader: brings downloaded free assets into the game ----------
// Loads the SVGs and GLB models committed on feature/assets-inspiration and
// exposes them on window.GAME_ASSETS so other modules can use them.
//
// NOTE: These are reference / test assets pulled from free sources. The external
// SVGs (game-icons.net, OpenClipArt) do NOT match the project's low-poly
// isometric style contract (flat faces, dimetric 2:1, timber/plaster/thatch
// palette). The GLBs (box, avocado) are generic glTF sample models, not
// village buildings. Use them as placeholders or icons; replace with proper
// village art before shipping.
(function (root) {
  'use strict';

  const ASSETS = {
    svg: {},
    glb: {},
    loaded: false,
    ready: null,   // Promise that resolves when everything is loaded
  };

  // Load an SVG file and return a data:uri usable as an  src or CSS background.
  function loadSvg(path) {
    return fetch(path).then(async (res) => {
      if (!res.ok) throw new Error(`SVG load failed: ${path} (${res.status})`);
      const text = await res.text();
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
    });
  }

  // Load a GLB via three.js GLTFLoader (same CDN family as the farm.glb pipeline).
  function loadGlb(path) {
    return import('https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js').then(
      ({ GLTFLoader }) => {
        return import('https://esm.sh/three@0.170.0').then(({ THREE }) => {
          return new Promise((resolve, reject) => {
            new GLTFLoader().load(path, resolve, undefined, reject);
          });
        });
      }
    );
  }

  const SVG_LIST = [
    { name: 'axe', path: 'assets/lowpoly/axe.svg' },
    { name: 'shield', path: 'assets/lowpoly/shield.svg' },
    { name: 'arrow', path: 'assets/lowpoly/arrow.svg' },
    { name: 'tree', path: 'assets/lowpoly/tree.svg' },
  ];

  const GLB_LIST = [
    { name: 'box', path: 'assets/box.glb' },
    { name: 'avocado', path: 'assets/avocado.glb' },
  ];

  const tasks = [];

  for (const item of SVG_LIST) {
    tasks.push(
      loadSvg(item.path).then((uri) => {
        ASSETS.svg[item.name] = uri;
        ASSETS.svg[item.name + 'Name'] = item.name;
      })
    );
  }

  for (const item of GLB_LIST) {
    tasks.push(
      loadGlb(item.path).then((gltf) => {
        ASSETS.glb[item.name] = gltf;
      })
    );
  }

  ASSETS.ready = Promise.all(tasks).then(() => {
    ASSETS.loaded = true;
    console.log('[assets-loader] loaded', Object.keys(ASSETS.svg).filter(k => !k.endsWith('Name')).join(', '), 'SVGs and', Object.keys(ASSETS.glb).join(', '), 'GLBs');
    return ASSETS;
  });

  ASSETS.ready.catch((err) => {
    console.warn('[assets-loader] some assets failed to load:', err);
  });

  root.GAME_ASSETS = ASSETS;
})(typeof window !== 'undefined' ? window : globalThis);

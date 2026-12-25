/* Block Quest 3D (Beta) — lean first-person voxel prototype. Separate from 2D Block Quest (own saves). */
(function (global) {
  'use strict';
  var SX = 48, SY = 32, SZ = 48, CS = 16, SEA = 9;
  var AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, WOOD = 4, LEAVES = 5, PLANKS = 6, WATER = 7, SAND = 8, GOLD = 9, DIAMOND = 10, RAINBOW = 11, CLOUD = 12, TNT = 13, VAULT = 14;
  var NAMES = ['', 'Grass', 'Dirt', 'Stone', 'Wood', 'Leaves', 'Planks', 'Water', 'Sand', 'Gold Ore', 'Diamond Ore', 'Rainbow', 'Cloud', 'Mega TNT', 'Brain Vault'];
  var HOTBAR = [GRASS, DIRT, STONE, WOOD, PLANKS, SAND, RAINBOW, TNT];
  var THREE_SRC = ['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js', 'https://unpkg.com/three@0.160.0/build/three.min.js'];
  var opts = {}, G = null, UI = null, renderer = null, scene = null, camera = null, raf = 0, running = false, threeLoading = null;
  var keys = {}, touch = false, stick = { id: null, x: 0, y: 0, cx: 0, cy: 0 }, look = { id: null, x: 0, y: 0 }, drag = null, lastSpace = 0;

  function idx(x, y, z) { return (y * SZ + z) * SX + x; }
  function inW(x, y, z) { return x >= 0 && z >= 0 && x < SX && z < SZ && y >= 0 && y < SY; }
  function getB(x, y, z) { if (!inW(x, y, z)) return y < 0 ? STONE : AIR; return G.world[idx(x, y, z)]; }
  function solid(id) { return id !== AIR && id !== WATER; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function saveKey() { return 'kidsLearningLab_bq3d_v1_' + (opts.saveKey || 'guest_0'); }
  function hash(x, z, s) { var n = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
  function noise(x, z, s) {
    var xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    var a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  /* ---------- audio ---------- */
  var AC = null;
  function snd(kind) {
    try {
      AC = AC || new (global.AudioContext || global.webkitAudioContext)();
      var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
      if (kind === 'boom') {
        o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.6);
        g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      } else if (kind === 'good') {
        o.type = 'triangle'; o.frequency.setValueAtTime(520, t); o.frequency.setValueAtTime(780, t + 0.12); o.frequency.setValueAtTime(1040, t + 0.24);
        g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      } else {
        o.type = 'square'; o.frequency.setValueAtTime(kind === 'place' ? 300 : 180, t);
        g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      }
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.75);
    } catch (e) {}
  }

  /* ---------- texture atlas (16x16 pixel art tiles, 4x4 grid) ---------- */
  var TILE = {};
  function makeAtlas() {
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    var c = cv.getContext('2d');
    function tile(n, base, fn) {
      var tx = (n % 4) * 16, ty = ((n / 4) | 0) * 16;
      TILE[n] = [tx, ty];
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var col = fn ? fn(x, y) : null;
        c.fillStyle = col || shade(base, (hash(x + n * 31, y, n) - 0.5) * 0.18);
        c.fillRect(tx + x, ty + y, 1, 1);
      }
    }
    function shade(hex, amt) {
      var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
      function f(v) { return Math.max(0, Math.min(255, Math.round(v * (1 + amt)))); }
      return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
    }
    tile(0, '#5fbf3a');
    tile(1, '#8a5a32', function (x, y) { return y < 3 + ((x * 7) % 3) ? shade('#5fbf3a', (hash(x, y, 3) - 0.5) * 0.2) : null; });
    tile(2, '#8a5a32');
    tile(3, '#8d8d94', function (x, y) { return hash(x, y, 9) > 0.85 ? '#6f6f78' : null; });
    tile(4, '#6b4423', function (x, y) { return x % 4 === 0 ? '#523318' : null; });
    tile(5, '#6b4423', function (x, y) { var r = Math.hypot(x - 7.5, y - 7.5); return (r | 0) % 3 === 0 ? '#8a5a32' : '#5a3818'; });
    tile(6, '#3f9a2c', function (x, y) { return hash(x, y, 6) > 0.7 ? '#2f7a20' : (hash(x, y, 7) < 0.15 ? '#5fc040' : null); });
    tile(7, '#c08a4a', function (x, y) { return y % 4 === 0 ? '#8a5a2a' : (x === ((y / 4 | 0) % 2) * 8 + 3 ? '#8a5a2a' : null); });
    tile(8, '#3a86e0', function (x, y) { return (y + ((x / 4) | 0)) % 4 === 0 ? '#6fb0f5' : null; });
    tile(9, '#e8d59a', function (x, y) { return hash(x, y, 11) > 0.88 ? '#d8c080' : null; });
    tile(10, '#8d8d94', function (x, y) { return ((x % 5 === 1 || x % 5 === 2) && (y % 5 === 2 || y % 5 === 1)) || ((x + 2) % 6 < 2 && (y + 3) % 6 < 2) ? '#ffd23a' : null; });
    tile(11, '#8d8d94', function (x, y) { return ((x % 5 === 1 || x % 5 === 2) && (y % 5 === 2 || y % 5 === 1)) || ((x + 2) % 6 < 2 && (y + 3) % 6 < 2) ? '#4ff0ff' : null; });
    var rb = ['#ff4f6d', '#ff9f1c', '#ffe14a', '#5fd35f', '#3aa0ff', '#b05cff'];
    tile(12, '#ffffff', function (x, y) { return rb[((x + y) / 3 | 0) % 6]; });
    tile(13, '#f6fbff', function (x, y) { return hash(x, y, 13) > 0.8 ? '#e0ecf8' : null; });
    tile(14, '#d8302a', function (x, y) { return y >= 6 && y <= 9 ? (x % 4 < 2 ? '#ffffff' : '#222222') : null; });
    tile(15, '#f2b521', function (x, y) { return x < 1 || y < 1 || x > 14 || y > 14 ? '#a86f08' : ((x === 7 || x === 8) && y > 3 && y < 12 ? '#fff4b0' : (y === 7 || y === 8) && x > 3 && x < 12 ? '#fff4b0' : null); });
    var tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace || tex.colorSpace;
    return tex;
  }
  function faceTiles(id) { // [top, bottom, side]
    switch (id) {
      case GRASS: return [0, 2, 1];
      case DIRT: return [2, 2, 2];
      case STONE: return [3, 3, 3];
      case WOOD: return [5, 5, 4];
      case LEAVES: return [6, 6, 6];
      case PLANKS: return [7, 7, 7];
      case WATER: return [8, 8, 8];
      case SAND: return [9, 9, 9];
      case GOLD: return [10, 10, 10];
      case DIAMOND: return [11, 11, 11];
      case RAINBOW: return [12, 12, 12];
      case CLOUD: return [13, 13, 13];
      case TNT: return [14, 14, 14];
      case VAULT: return [15, 15, 15];
    }
    return [3, 3, 3];
  }

  /* ---------- world generation ---------- */
  function heightAt(x, z) {
    var h = 11 + noise(x / 14, z / 14, 1) * 7 + noise(x / 5, z / 5, 2) * 2.2;
    var pd = Math.hypot(x - 36, z - 34); if (pd < 8) h = Math.min(h, 7 + pd * 0.25); // pond
    return Math.max(3, Math.min(22, Math.floor(h)));
  }
  function genWorld() {
    var w = new Uint8Array(SX * SY * SZ), x, y, z;
    for (x = 0; x < SX; x++) for (z = 0; z < SZ; z++) {
      var h = heightAt(x, z), pond = Math.hypot(x - 36, z - 34) < 8;
      for (y = 0; y <= h; y++) {
        var id = STONE;
        if (y === h) id = (h <= SEA + 1 || pond) ? SAND : GRASS;
        else if (y > h - 3) id = (h <= SEA + 1 || pond) ? SAND : DIRT;
        else if (y > 2) { var r = hash(x * 3 + y, z * 5 - y, 21); if (r > 0.975) id = DIAMOND; else if (r > 0.94) id = GOLD; }
        w[idx(x, y, z)] = id;
      }
      for (y = h + 1; y <= SEA; y++) w[idx(x, y, z)] = WATER;
    }
    // trees
    for (var t = 0; t < 26; t++) {
      var tx = 3 + ((hash(t, 1, 31) * (SX - 6)) | 0), tz = 3 + ((hash(t, 2, 32) * (SZ - 6)) | 0), th = heightAt(tx, tz);
      if (th <= SEA + 1 || Math.hypot(tx - 24, tz - 24) < 4) continue;
      var top = th + 4 + ((hash(t, 3, 33) * 2) | 0);
      for (y = th + 1; y <= top; y++) w[idx(tx, y, tz)] = WOOD;
      for (var dx = -2; dx <= 2; dx++) for (var dz = -2; dz <= 2; dz++) for (var dy = -2; dy <= 1; dy++) {
        var lx = tx + dx, lz = tz + dz, ly = top + dy;
        if (!inW(lx, ly, lz) || Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 4) continue;
        if (w[idx(lx, ly, lz)] === AIR) w[idx(lx, ly, lz)] = LEAVES;
      }
    }
    // floating sky island above spawn
    var ix = 24, iz = 24, iy = 26;
    for (dx = -6; dx <= 6; dx++) for (dz = -6; dz <= 6; dz++) {
      var d = Math.hypot(dx, dz); if (d > 6) continue;
      var depth = Math.max(1, Math.floor(4 - d * 0.55));
      for (var k = 0; k < depth; k++) { y = iy - k; if (inW(ix + dx, y, iz + dz)) w[idx(ix + dx, y, iz + dz)] = k === 0 ? GRASS : (k < depth - 1 ? DIRT : STONE); }
    }
    w[idx(ix, iy + 1, iz)] = VAULT; w[idx(ix + 3, iy + 1, iz - 2)] = RAINBOW; w[idx(ix - 3, iy + 1, iz + 2)] = TNT;
    for (y = iy + 1; y <= iy + 3; y++) w[idx(ix - 2, y, iz - 3)] = WOOD;
    for (dx = -1; dx <= 1; dx++) for (dz = -1; dz <= 1; dz++) w[idx(ix - 2 + dx, iy + 4, iz - 3 + dz)] = LEAVES;
    // clouds
    for (var cl = 0; cl < 7; cl++) {
      var cx = (hash(cl, 5, 41) * SX) | 0, cz = (hash(cl, 6, 42) * SZ) | 0, cy = 28 + ((hash(cl, 7, 43) * 3) | 0);
      if (Math.hypot(cx - ix, cz - iz) < 10) continue;
      for (dx = -2; dx <= 2; dx++) for (dz = -1; dz <= 1; dz++) if (inW(cx + dx, cy, cz + dz) && Math.abs(dx) + Math.abs(dz) < 3 && w[idx(cx + dx, cy, cz + dz)] === AIR) w[idx(cx + dx, cy, cz + dz)] = CLOUD;
    }
    // brain vaults on the ground
    [[10, 12], [38, 10], [12, 38]].forEach(function (p) { var hh = heightAt(p[0], p[1]); if (hh > SEA) w[idx(p[0], hh + 1, p[1])] = VAULT; });
    return w;
  }
  function spawnPoint() { var h = heightAt(24, 30); return { x: 24.5, y: h + 1, z: 30.5 }; }

  /* ---------- chunk meshing with exposed-face culling ---------- */
  var FACES = [
    { d: [1, 0, 0], n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: 0.82 },
    { d: [-1, 0, 0], n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 0.82 },
    { d: [0, 1, 0], n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1.0 },
    { d: [0, -1, 0], n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 0.55 },
    { d: [0, 0, 1], n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 0.72 },
    { d: [0, 0, -1], n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: 0.72 }
  ];
  function buildChunk(cx, cz) {
    var key = cx + ',' + cz, ch = G.chunks[key];
    if (ch) { scene.remove(ch.solid); scene.remove(ch.water); ch.solid.geometry.dispose(); ch.water.geometry.dispose(); }
    var out = { solid: { p: [], n: [], u: [], c: [], i: [] }, water: { p: [], n: [], u: [], c: [], i: [] } };
    for (var x = cx * CS; x < cx * CS + CS; x++) for (var z = cz * CS; z < cz * CS + CS; z++) for (var y = 0; y < SY; y++) {
      var id = G.world[idx(x, y, z)]; if (id === AIR) continue;
      var tiles = faceTiles(id), isW = id === WATER;
      for (var f = 0; f < 6; f++) {
        var F = FACES[f], nx = x + F.d[0], ny = y + F.d[1], nz = z + F.d[2], nb = getB(nx, ny, nz);
        if (ny < 0) continue;
        if (isW ? (nb !== AIR) : (solid(nb) && !(nb === LEAVES && id !== LEAVES) ? true : nb === id && id === LEAVES)) continue;
        if (!isW && nb === LEAVES && id === LEAVES) continue;
        var o = isW ? out.water : out.solid, base = o.p.length / 3;
        var tile = tiles[f === 2 ? 0 : f === 3 ? 1 : 2], tt = TILE[tile];
        var u0 = tt[0] / 64 + 0.001, v1 = 1 - tt[1] / 64 - 0.001, u1 = (tt[0] + 16) / 64 - 0.001, v0 = 1 - (tt[1] + 16) / 64 + 0.001;
        var uvq = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        for (var k = 0; k < 4; k++) {
          var yy = y + F.c[k][1];
          if (isW && F.c[k][1] === 1 && getB(x, y + 1, z) !== WATER) yy -= 0.15;
          o.p.push(x + F.c[k][0], yy, z + F.c[k][2]); o.n.push(F.n[0], F.n[1], F.n[2]);
          o.u.push(uvq[k][0], uvq[k][1]); o.c.push(F.s, F.s, F.s);
        }
        o.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    function geo(o) {
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3));
      g.setIndex(o.i); return g;
    }
    ch = { solid: new THREE.Mesh(geo(out.solid), G.matSolid), water: new THREE.Mesh(geo(out.water), G.matWater) };
    ch.water.renderOrder = 1;
    scene.add(ch.solid); scene.add(ch.water); G.chunks[key] = ch;
  }
  function rebuildAll() { for (var cx = 0; cx < SX / CS; cx++) for (var cz = 0; cz < SZ / CS; cz++) buildChunk(cx, cz); }
  function rebuildAround(x, z) {
    var cx = (x / CS) | 0, cz = (z / CS) | 0, done = {};
    [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) {
      var ax = cx + d[0], az = cz + d[1], k = ax + ',' + az;
      if (ax < 0 || az < 0 || ax >= SX / CS || az >= SZ / CS || done[k]) return;
      if (d[0] && (d[0] < 0 ? x % CS !== 0 : x % CS !== CS - 1)) return;
      if (d[1] && (d[1] < 0 ? z % CS !== 0 : z % CS !== CS - 1)) return;
      done[k] = 1; buildChunk(ax, az);
    });
  }
  function setB(x, y, z, id, record) {
    if (!inW(x, y, z)) return;
    G.world[idx(x, y, z)] = id;
    if (record !== false) { G.edits[idx(x, y, z)] = id; G.dirty = true; }
    rebuildAround(x, z);
  }

  /* ---------- save ---------- */
  function saveNow() {
    if (!G) return;
    try {
      var e = []; for (var k in G.edits) e.push(+k, G.edits[k]);
      var p = G.player;
      localStorage.setItem(saveKey(), JSON.stringify({ e: e, p: [p.x, p.y, p.z, p.yaw, p.pitch, p.fly ? 1 : 0], inv: G.inv, sel: G.sel }));
      G.dirty = false;
    } catch (err) {}
  }
  function loadSave() {
    try { return JSON.parse(localStorage.getItem(saveKey()) || 'null'); } catch (e) { return null; }
  }

  /* ---------- player physics ---------- */
  var PW = 0.3, PH = 1.75, EYE = 1.6;
  function collides(px, py, pz) {
    for (var x = Math.floor(px - PW); x <= Math.floor(px + PW); x++)
      for (var y = Math.floor(py); y <= Math.floor(py + PH); y++)
        for (var z = Math.floor(pz - PW); z <= Math.floor(pz + PW); z++) {
          if (x < 0 || z < 0 || x >= SX || z >= SZ) return true;
          if (solid(getB(x, y, z))) return true;
        }
    return false;
  }
  function moveAxis(p, ax, d) {
    if (!d) return false;
    var steps = Math.ceil(Math.abs(d) / 0.2), s = d / steps, hit = false;
    for (var i = 0; i < steps; i++) {
      p[ax] += s;
      if (collides(p.x, p.y, p.z)) { p[ax] -= s; hit = true; break; }
    }
    return hit;
  }
  function updatePlayer(dt) {
    var p = G.player;
    var f = 0, s = 0;
    if (keys.w || keys.arrowup) f += 1; if (keys.s || keys.arrowdown) f -= 1;
    if (keys.d || keys.arrowright) s += 1; if (keys.a || keys.arrowleft) s -= 1;
    f -= stick.y; s += stick.x;
    var len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
    var sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    // forward = (-sin yaw, -cos yaw) in three.js camera convention
    var wx = (-sy * f + cy * s), wz = (-cy * f - sy * s);
    var inWater = getB(Math.floor(p.x), Math.floor(p.y + 0.4), Math.floor(p.z)) === WATER;
    if (p.fly) {
      var sp = 7.5, k = Math.min(1, dt * 8);
      p.vx += (wx * sp - p.vx) * k; p.vz += (wz * sp - p.vz) * k;
      var up = (keys[' '] || G.btnUp ? 1 : 0) - (keys.shift || keys.c || G.btnDown ? 1 : 0);
      p.vy += (up * 6 - p.vy) * k;
    } else {
      var sp2 = inWater ? 3 : 4.6, k2 = Math.min(1, dt * (p.onGround ? 14 : 5));
      p.vx += (wx * sp2 - p.vx) * k2; p.vz += (wz * sp2 - p.vz) * k2;
      p.vy -= (inWater ? 8 : 24) * dt; if (p.vy < -30) p.vy = -30;
      if (inWater && p.vy < -3) p.vy = -3;
      if ((keys[' '] || G.btnUp) && (p.onGround || inWater)) p.vy = inWater ? 4.5 : 8.2;
    }
    moveAxis(p, 'x', p.vx * dt); moveAxis(p, 'z', p.vz * dt);
    var wasDown = p.vy < 0;
    var hitY = moveAxis(p, 'y', p.vy * dt);
    p.onGround = hitY && wasDown;
    if (hitY) p.vy = 0;
    if (p.y < -5) { var sp3 = spawnPoint(); p.x = sp3.x; p.y = sp3.y; p.z = sp3.z; p.vy = 0; }
    p.x = Math.max(0.4, Math.min(SX - 0.4, p.x)); p.z = Math.max(0.4, Math.min(SZ - 0.4, p.z));
  }

  /* ---------- targeting ---------- */
  function raycast(maxD) {
    var p = G.player, cp = Math.cos(p.pitch);
    var dx = -Math.sin(p.yaw) * cp, dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * cp;
    var ox = p.x, oy = p.y + EYE, oz = p.z;
    var x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    var sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    var tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
    var tmx = dx ? (sx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity, tmy = dy ? (sy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity, tmz = dz ? (sz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
    var px = x, py = y, pz = z;
    for (var i = 0; i < 64; i++) {
      var id = inW(x, y, z) ? G.world[idx(x, y, z)] : AIR;
      if (id !== AIR && id !== WATER) return { x: x, y: y, z: z, id: id, px: px, py: py, pz: pz };
      px = x; py = y; pz = z;
      if (tmx < tmy && tmx < tmz) { if (tmx > maxD) break; x += sx; tmx += tdx; }
      else if (tmy < tmz) { if (tmy > maxD) break; y += sy; tmy += tdy; }
      else { if (tmz > maxD) break; z += sz; tmz += tdz; }
    }
    return null;
  }

  /* ---------- particles ---------- */
  function burst(x, y, z, color, n, power) {
    for (var i = 0; i < n; i++) {
      var m = new THREE.Mesh(G.partGeo, new THREE.MeshLambertMaterial({ color: color }));
      m.position.set(x + 0.5, y + 0.5, z + 0.5);
      scene.add(m);
      G.parts.push({ m: m, vx: (Math.random() - 0.5) * power, vy: Math.random() * power * 0.8 + 1, vz: (Math.random() - 0.5) * power, t: 1.2 + Math.random() * 0.6 });
    }
  }
  var BLOCK_COL = { 1: '#5fbf3a', 2: '#8a5a32', 3: '#8d8d94', 4: '#6b4423', 5: '#3f9a2c', 6: '#c08a4a', 8: '#e8d59a', 9: '#ffd23a', 10: '#4ff0ff', 11: '#ff6ad5', 12: '#ffffff', 13: '#d8302a', 14: '#f2b521' };
  function updateParts(dt) {
    for (var i = G.parts.length - 1; i >= 0; i--) {
      var q = G.parts[i]; q.t -= dt; q.vy -= 14 * dt;
      q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
      q.m.rotation.x += dt * 5; q.m.rotation.y += dt * 4;
      if (q.t <= 0 || q.m.position.y < -2) { scene.remove(q.m); q.m.material.dispose(); G.parts.splice(i, 1); }
    }
  }

  /* ---------- actions ---------- */
  function addInv(id, n) { G.inv[id] = (G.inv[id] || 0) + n; renderHotbar(); }
  function breakBlock() {
    if (!G || G.paused) return;
    var t = raycast(6); if (!t) return;
    if (t.id === TNT) { explode(t.x, t.y, t.z); return; }
    if (t.id === VAULT) { openVault(t); return; }
    setB(t.x, t.y, t.z, AIR);
    addInv(t.id === GRASS ? DIRT : t.id, 1);
    burst(t.x, t.y, t.z, BLOCK_COL[t.id] || '#999', 6, 3); snd('break');
  }
  function placeBlock() {
    if (!G || G.paused) return;
    var t = raycast(6); if (!t) return;
    var id = HOTBAR[G.sel], x = t.px, y = t.py, z = t.pz;
    if (!inW(x, y, z)) return;
    var cur = getB(x, y, z); if (cur !== AIR && cur !== WATER) return;
    // don't place inside the player
    var p = G.player;
    if (solid(id) && x + 1 > p.x - PW && x < p.x + PW && z + 1 > p.z - PW && z < p.z + PW && y + 1 > p.y && y < p.y + PH) return;
    setB(x, y, z, id); snd('place');
    if (id === TNT) G.fuses.push({ x: x, y: y, z: z, t: 1.5 });
  }
  function explode(x, y, z) {
    var R = 3;
    setB(x, y, z, AIR);
    for (var dx = -R; dx <= R; dx++) for (var dy = -R; dy <= R; dy++) for (var dz = -R; dz <= R; dz++) {
      if (dx * dx + dy * dy + dz * dz > R * R + 1) continue;
      var bx = x + dx, by = y + dy, bz = z + dz; if (!inW(bx, by, bz) || by < 1) continue;
      var id = getB(bx, by, bz); if (id === AIR) continue;
      if (id === TNT && !(dx === 0 && dy === 0 && dz === 0)) { G.fuses.push({ x: bx, y: by, z: bz, t: 0.25 }); continue; }
      if (id === VAULT) { addInv(RAINBOW, 2); }
      G.world[idx(bx, by, bz)] = AIR; G.edits[idx(bx, by, bz)] = AIR;
      if (Math.random() < 0.35) burst(bx, by, bz, BLOCK_COL[id] || '#999', 2, 6);
    }
    rebuildAll(); G.dirty = true;
    burst(x, y, z, '#ffb13a', 18, 9); snd('boom');
    G.shake = 0.5;
    var p = G.player, d = Math.hypot(p.x - x, p.y - y, p.z - z);
    if (d < 5) { p.vy += 6; }
    notify('💥 BOOM!');
  }
  function updateFuses(dt) {
    for (var i = G.fuses.length - 1; i >= 0; i--) {
      var f = G.fuses[i]; f.t -= dt;
      if (getB(f.x, f.y, f.z) !== TNT) { G.fuses.splice(i, 1); continue; }
      if (f.t <= 0) { G.fuses.splice(i, 1); explode(f.x, f.y, f.z); }
    }
  }

  /* ---------- Brain Vault quiz ---------- */
  function openVault(t) {
    var q = null;
    try { if (global.BlocksGame && BlocksGame.quizQuestion) q = BlocksGame.quizQuestion(opts.grade, !!opts.adult); } catch (e) {}
    if (!q) q = { q: 'What is 2 + 3?', a: '5', ch: ['4', '5', '6'], hint: 'Count up!' };
    G.vault = { t: t, q: q }; G.paused = true;
    renderVault(''); UI.vault.classList.add('show');
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  }
  function renderVault(msg) {
    var q = G.vault.q;
    UI.vault.innerHTML = '<div class="bq-lock-card b3-card"><h2>🧠✨ Brain Vault!</h2><div class="bq-quiz-q">' + esc(q.q) + '</div>' +
      (msg ? '<div class="bq-quiz-hint">💡 ' + esc(msg) + '</div>' : '') +
      '<div class="bq-quiz-ch">' + q.ch.map(function (c, i) { return '<button type="button" class="bq-quiz-btn" data-vq="' + i + '">' + esc(c) + '</button>'; }).join('') + '</div></div>';
  }

  /* ---------- PlayClock lock (same 3-question unlock quiz as Block Quest) ---------- */
  var soloQ = null;
  function locked() { return !!(global.PlayClock && PlayClock.isLocked()); }
  function lockShown() { return !!(UI && UI.lock.classList.contains('show')); }
  function showLock() {
    if (!G || !UI) return;
    G.paused = true; keys = {}; saveNow();
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    UI.menu.classList.remove('show');
    renderLock(); UI.lock.classList.add('show');
  }
  function renderLock() {
    var need = global.PlayClock ? PlayClock.QUESTIONS : 3, done = global.PlayClock ? PlayClock.done() : 0;
    if (!soloQ || soloQ.done !== done) soloQ = { done: done, q: BlocksGame.quizQuestion(opts.grade, !!opts.adult), wrong: '' };
    UI.lock.innerHTML = '<div class="bq-lock-card bq-lock-quiz b3-card"><div class="bq-lock-emoji">🧠</div><h2>Brain break! Answer ' + need + ' questions</h2>' +
      '<p>⏰ Question ' + Math.min(need, done + 1) + ' of ' + need + ' · ⭐ ' + done + '/' + need + '</p>' +
      '<div class="bq-quiz-q">' + esc(soloQ.q.q) + '</div>' + (soloQ.wrong ? '<div class="bq-quiz-hint">💡 ' + esc(soloQ.wrong) + '</div>' : '') +
      '<div class="bq-quiz-ch">' + soloQ.q.ch.map(function (c, i) { return '<button type="button" class="bq-quiz-btn" data-lq="' + i + '">' + esc(c) + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="b3-menu-btn" data-home>🏠 Home</button></div>';
  }
  function answerLock(i) {
    if (!soloQ) return;
    if (soloQ.q.ch[i] === soloQ.q.a) {
      soloQ.wrong = '';
      if (opts.onGateCorrect) opts.onGateCorrect(soloQ.q.q);
      if (global.PlayClock && !PlayClock.isLocked()) { UI.lock.classList.remove('show'); G.paused = false; snd('good'); notify('🎉 Unlocked! +15:00 of play time!'); }
      else renderLock();
    } else { soloQ.wrong = 'Almost! ' + soloQ.q.hint + ' Try again!'; renderLock(); }
  }

  /* ---------- UI ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var noteT = null;
  function notify(text) { if (!UI) return; UI.note.textContent = text; UI.note.classList.add('show'); clearTimeout(noteT); noteT = setTimeout(function () { UI.note.classList.remove('show'); }, 2200); }
  function buildUI(root) {
    root.innerHTML = '';
    UI = { root: root };
    UI.cross = el('div', 'b3-cross', '+'); root.appendChild(UI.cross);
    UI.top = el('div', 'b3-top');
    UI.clock = el('div', 'b3-clock', '⏱️'); UI.top.appendChild(UI.clock);
    UI.flyTag = el('div', 'b3-flytag', '🦋 Flying'); UI.top.appendChild(UI.flyTag);
    var help = el('button', 'b3-icon', '❓'); help.setAttribute('aria-label', 'Help and menu'); UI.top.appendChild(help);
    var home = el('button', 'b3-icon', '🏠'); home.setAttribute('aria-label', 'Home'); UI.top.appendChild(home);
    root.appendChild(UI.top);
    help.addEventListener('click', function () { toggleMenu(); });
    home.addEventListener('click', function () { exitGame(); });
    UI.note = el('div', 'b3-note'); root.appendChild(UI.note);
    UI.hotbar = el('div', 'b3-hotbar'); root.appendChild(UI.hotbar);
    UI.stick = el('div', 'b3-stick', '<div class="b3-knob"></div>'); root.appendChild(UI.stick);
    UI.btns = el('div', 'b3-btns');
    UI.btns.innerHTML = '<button type="button" class="b3-btn b3-break" data-b="break">⛏️<span>Break</span></button>' +
      '<button type="button" class="b3-btn b3-place" data-b="place">🧱<span>Place</span></button>' +
      '<button type="button" class="b3-btn b3-jump" data-b="jump">⤒<span>Jump</span></button>' +
      '<button type="button" class="b3-btn b3-fly" data-b="fly">🦋<span>Fly</span></button>' +
      '<button type="button" class="b3-btn b3-down" data-b="down">⤓<span>Down</span></button>';
    root.appendChild(UI.btns);
    UI.btns.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('[data-b]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      var a = b.getAttribute('data-b');
      if (a === 'break') breakBlock(); else if (a === 'place') placeBlock(); else if (a === 'fly') toggleFly();
      else if (a === 'jump') G.btnUp = true; else if (a === 'down') G.btnDown = true;
    });
    var release = function () { if (G) { G.btnUp = false; G.btnDown = false; } };
    UI.btns.addEventListener('pointerup', release); UI.btns.addEventListener('pointercancel', release); UI.btns.addEventListener('pointerleave', release);
    UI.menu = el('div', 'bq-lock b3-menu'); root.appendChild(UI.menu);
    UI.vault = el('div', 'bq-lock b3-vault'); root.appendChild(UI.vault);
    UI.lock = el('div', 'bq-lock b3-lock'); root.appendChild(UI.lock);
    UI.vault.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vq]'); if (!b || !G.vault) return;
      var q = G.vault.q;
      if (q.ch[+b.getAttribute('data-vq')] === q.a) {
        var t = G.vault.t; G.vault = null; UI.vault.classList.remove('show'); G.paused = false;
        setB(t.x, t.y, t.z, AIR); addInv(RAINBOW, 4); addInv(DIAMOND, 0);
        burst(t.x, t.y, t.z, '#ff6ad5', 14, 5); burst(t.x, t.y, t.z, '#4ff0ff', 10, 5); snd('good');
        G.rewards = (G.rewards || 0) + 1;
        notify('🎉 Brain Vault opened! +4 Rainbow blocks 🌈');
        if (opts.onStars) opts.onStars(2);
      } else renderVault('Almost! ' + q.hint + ' Try again!');
    });
    UI.lock.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lq]'); if (b) { answerLock(+b.getAttribute('data-lq')); return; }
      if (e.target.closest('[data-home]')) exitGame();
    });
    UI.menu.addEventListener('click', function (e) {
      if (e.target.closest('[data-resume]') || e.target === UI.menu) { toggleMenu(false); return; }
      if (e.target.closest('[data-reset]')) { try { localStorage.removeItem(saveKey()); } catch (err) {} toggleMenu(false); start(opts); return; }
      if (e.target.closest('[data-home]')) exitGame();
    });
    renderHotbar();
  }
  function renderHotbar() {
    if (!UI || !G) return;
    UI.hotbar.innerHTML = HOTBAR.map(function (id, i) {
      var n = id === TNT ? (G.inv[TNT] || 0) : null;
      return '<button type="button" class="b3-slot' + (i === G.sel ? ' sel' : '') + '" data-slot="' + i + '"><i class="b3-sw b3-sw-' + id + '"></i><span>' + NAMES[id] + '</span><b>' + (i + 1) + '</b>' + (n != null ? '<em>' + n + '</em>' : '') + '</button>';
    }).join('');
  }
  function toggleMenu(on) {
    if (!UI || !G || lockShown()) return;
    var show = on == null ? !UI.menu.classList.contains('show') : on;
    if (show) {
      UI.menu.innerHTML = '<div class="bq-lock-card b3-card"><h2>🧊 Block Quest 3D <small>(Beta)</small></h2>' +
        '<p class="b3-helptext">' + (touch ? '🕹️ Left stick: walk · 👉 Drag right side: look<br>⛏️ Break · 🧱 Place · ⤒ Jump · 🦋 Fly (⤒ up, ⤓ down)' : '🖱️ Click: mouse look · WASD: move · Space: jump<br>Left-click: break · Right-click / E: place · 1–8 / wheel: hotbar<br>F or double Space: fly (Space up, Shift down)') +
        '<br>💥 Mega TNT: place it, then Break it or wait 1.5s<br>🧠✨ Brain Vaults: answer a question for rewards!</p>' +
        '<div class="b3-menu-row"><button type="button" class="b3-menu-btn" data-resume>▶ Keep playing</button><button type="button" class="b3-menu-btn" data-reset>🔄 Reset World</button><button type="button" class="b3-menu-btn" data-home>🏠 Home</button></div></div>';
      try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    }
    UI.menu.classList.toggle('show', show); G.paused = show; keys = {};
  }
  function exitGame() { if (opts.onExit) opts.onExit(); else stop(); }

  /* ---------- input ---------- */
  function onKeyDown(e) {
    if (!running || !G) return;
    var k = e.key.toLowerCase();
    if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
    if (lockShown() || G.vault) return;
    if (k === 'escape') { toggleMenu(); return; }
    if (UI.menu.classList.contains('show')) return;
    if (k === 'f') { toggleFly(); return; }
    if (k === 'e') { placeBlock(); return; }
    if (/^[1-8]$/.test(k)) { G.sel = +k - 1; renderHotbar(); return; }
    if (k === ' ') {
      var now = performance.now();
      if (now - lastSpace < 300) { toggleFly(); lastSpace = 0; } else lastSpace = now;
    }
    keys[k] = true;
  }
  function onKeyUp(e) { keys[e.key.toLowerCase()] = false; }
  function toggleFly(v) {
    if (!G || G.paused) return G && G.player.fly;
    var p = G.player; p.fly = v == null ? !p.fly : !!v; p.vy = 0;
    UI.flyTag.classList.toggle('show', p.fly); UI.root.classList.toggle('b3-flying', p.fly);
    UI.btns.querySelector('.b3-fly').classList.toggle('on', p.fly);
    notify(p.fly ? '🦋 Flying! Look up and soar!' : 'Landed!');
    return p.fly;
  }
  function bindPointer(cv) {
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    UI.root.addEventListener('pointerdown', function (e) {
      if (!G || G.paused) return;
      if (e.target.closest('button') || e.target.closest('.b3-hotbar') || e.target.closest('.b3-top')) return;
      var r = UI.root.getBoundingClientRect();
      if (e.pointerType === 'touch' || touch) {
        if (e.clientX - r.left < r.width * 0.42 && e.clientY - r.top > r.height * 0.35 && stick.id == null) {
          stick.id = e.pointerId; var sr = UI.stick.getBoundingClientRect(); stick.cx = sr.left + sr.width / 2; stick.cy = sr.top + sr.height / 2; moveStick(e);
        } else if (look.id == null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; }
      } else {
        if (document.pointerLockElement !== cv && !drag) { try { var pr = cv.requestPointerLock && cv.requestPointerLock(); if (pr && pr.catch) pr.catch(function () {}); } catch (err) {} }
        drag = { x: e.clientX, y: e.clientY, moved: 0, btn: e.button };
      }
    });
    global.addEventListener('pointermove', onPointerMove);
    global.addEventListener('pointerup', onPointerUp);
    global.addEventListener('pointercancel', onPointerUp);
    document.addEventListener('mousemove', function (e) {
      if (!G || G.paused || document.pointerLockElement !== cv) return;
      turn(e.movementX, e.movementY);
    });
    cv.addEventListener('mousedown', function (e) {
      if (!G || G.paused || document.pointerLockElement !== cv) return;
      if (e.button === 0) breakBlock(); else if (e.button === 2) placeBlock();
    });
    cv.addEventListener('wheel', function (e) { if (!G || G.paused) return; e.preventDefault(); G.sel = (G.sel + (e.deltaY > 0 ? 1 : 7)) % 8; renderHotbar(); }, { passive: false });
    UI.hotbar.addEventListener('pointerdown', function (e) { var b = e.target.closest('[data-slot]'); if (b && G) { G.sel = +b.getAttribute('data-slot'); renderHotbar(); } });
  }
  function turn(dx, dy) { var p = G.player; p.yaw -= dx * 0.0032; p.pitch -= dy * 0.0032; p.pitch = Math.max(-1.5, Math.min(1.5, p.pitch)); }
  function moveStick(e) {
    var dx = e.clientX - stick.cx, dy = e.clientY - stick.cy, m = Math.hypot(dx, dy), max = 44;
    if (m > max) { dx *= max / m; dy *= max / m; }
    stick.x = dx / max; stick.y = dy / max;
    UI.stick.firstChild.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  }
  function onPointerMove(e) {
    if (!G) return;
    if (e.pointerId === stick.id) { moveStick(e); return; }
    if (e.pointerId === look.id) { turn(e.clientX - look.x, e.clientY - look.y); look.x = e.clientX; look.y = e.clientY; return; }
    if (drag && G && !G.paused && document.pointerLockElement !== renderer.domElement) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; turn(dx, dy);
    }
  }
  function onPointerUp(e) {
    if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; if (UI) UI.stick.firstChild.style.transform = ''; }
    if (e.pointerId === look.id) look.id = null;
    if (drag) {
      if (G && !G.paused && document.pointerLockElement !== renderer.domElement && drag.moved < 6 && e.target === renderer.domElement) { if (drag.btn === 2) placeBlock(); else breakBlock(); }
      drag = null;
    }
  }

  /* ---------- three setup ---------- */
  function loadThree() {
    if (global.THREE) return Promise.resolve();
    if (threeLoading) return threeLoading;
    threeLoading = new Promise(function (res, rej) {
      var i = 0;
      (function next() {
        if (i >= THREE_SRC.length) { threeLoading = null; rej(new Error('cdn')); return; }
        var s = document.createElement('script'); s.src = THREE_SRC[i++]; s.async = true;
        s.onload = function () { global.THREE ? res() : next(); }; s.onerror = next; document.head.appendChild(s);
      })();
    });
    return threeLoading;
  }
  function fallback(root, msg) {
    root.innerHTML = '<div class="b3-fallback"><div style="font-size:3rem">🧊</div><h2>Block Quest 3D can’t start here</h2><p>' + esc(msg) + '</p><button type="button" class="b3-menu-btn" data-home>🏠 Home</button></div>';
    root.querySelector('[data-home]').addEventListener('click', exitGame);
  }
  function setupScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#6fc3ff');
    scene.fog = new THREE.Fog('#8fd0ff', 40, 95);
    camera = new THREE.PerspectiveCamera(75, 1, 0.1, 200);
    camera.rotation.order = 'YXZ';
    scene.add(new THREE.HemisphereLight('#ffffff', '#6b8f5a', 1.0));
    var sun = new THREE.DirectionalLight('#fff6d8', 1.1); sun.position.set(30, 60, 20); scene.add(sun);
    var sunBall = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 12), new THREE.MeshBasicMaterial({ color: '#fff2a0', fog: false }));
    sunBall.position.set(60, 70, -40); scene.add(sunBall);
    var atlas = makeAtlas();
    G.matSolid = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
    G.matWater = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false });
    G.partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    G.hl = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.005, 1.005, 1.005)), new THREE.LineBasicMaterial({ color: '#111111' }));
    G.hl.visible = false; scene.add(G.hl);
  }
  function resize() {
    if (!renderer || !UI) return;
    var w = UI.root.clientWidth || 800, h = UI.root.clientHeight || 450;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  /* ---------- loop ---------- */
  var lastT = 0, saveT = 0;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
    if (!G) return;
    if (!G.paused && !lockShown()) {
      if (global.PlayClock && PlayClock.tick(dt)) { showLock(); }
      else {
        updatePlayer(dt); updateFuses(dt);
      }
    }
    updateParts(dt);
    var p = G.player;
    camera.position.set(p.x, p.y + EYE, p.z);
    camera.rotation.set(p.pitch, p.yaw, 0);
    if (G.shake > 0) { G.shake -= dt; camera.position.x += (Math.random() - 0.5) * G.shake * 0.4; camera.position.y += (Math.random() - 0.5) * G.shake * 0.4; }
    var t = G.paused ? null : raycast(6);
    if (t) { G.hl.visible = true; G.hl.position.set(t.x + 0.5, t.y + 0.5, t.z + 0.5); } else G.hl.visible = false;
    if (global.PlayClock) { var s = Math.ceil(PlayClock.left()); UI.clock.textContent = '⏱️ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    saveT += dt; if (saveT > 5) { saveT = 0; if (G.dirty) saveNow(); }
    renderer.render(scene, camera);
    G.frames = (G.frames || 0) + 1;
  }

  /* ---------- lifecycle ---------- */
  function playingClass(on) {
    var scr = document.getElementById('screen-blocks3d');
    if (scr) scr.classList.toggle('blocks-playing', on);
    document.body.classList.toggle('blocks-playing', on);
  }
  function onVis() { if (document.hidden) saveNow(); }
  function onLeave() { saveNow(); }
  function start(o) {
    opts = o || {};
    var root = document.getElementById('blocks3d-stage'); if (!root) return;
    stop();
    playingClass(true);
    touch = ('ontouchstart' in global) || (navigator.maxTouchPoints > 0) || (global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
    root.innerHTML = '<div class="b3-fallback"><div style="font-size:3rem">🧊</div><p>Loading Block Quest 3D…</p></div>';
    var token = {}; start.token = token;
    loadThree().then(function () {
      if (start.token !== token) return;
      G = { world: genWorld(), edits: {}, chunks: {}, parts: [], fuses: [], inv: {}, sel: 0, paused: false, shake: 0, btnUp: false, btnDown: false, rewards: 0 };
      var sv = loadSave(), sp = spawnPoint();
      if (sv && Array.isArray(sv.e)) for (var i = 0; i + 1 < sv.e.length; i += 2) { var k = sv.e[i]; if (k >= 0 && k < G.world.length) { G.world[k] = sv.e[i + 1]; G.edits[k] = sv.e[i + 1]; } }
      G.player = { x: sp.x, y: sp.y, z: sp.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: -0.08, fly: false, onGround: false };
      if (sv && Array.isArray(sv.p)) { var q = sv.p; G.player.x = q[0]; G.player.y = q[1]; G.player.z = q[2]; G.player.yaw = q[3] || 0; G.player.pitch = q[4] || 0; G.inv = sv.inv || {}; G.sel = sv.sel | 0; }
      buildUI(root);
      root.classList.toggle('b3-touch', !!touch);
      try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
      catch (e) { fallback(root, 'This browser could not start 3D graphics (WebGL). Try Block Quest 2D!'); return; }
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.75));
      renderer.domElement.className = 'b3-canvas';
      root.insertBefore(renderer.domElement, root.firstChild);
      setupScene(); rebuildAll(); resize();
      bindPointer(renderer.domElement);
      document.addEventListener('keydown', onKeyDown, true);
      document.addEventListener('keyup', onKeyUp, true);
      global.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', onVis);
      global.addEventListener('pagehide', onLeave);
      if (locked()) showLock();
      running = true; lastT = performance.now(); raf = requestAnimationFrame(frame);
      if (!sv) notify('🧊 Welcome to Block Quest 3D! Fly up to the Sky Island ☁️');
    }).catch(function () { if (start.token === token) fallback(root, 'Couldn’t load the 3D engine. Check the internet and try again.'); });
  }
  function stop() {
    start.token = null;
    if (G) saveNow();
    running = false; if (raf) cancelAnimationFrame(raf); raf = 0;
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('keyup', onKeyUp, true);
    global.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVis);
    global.removeEventListener('pagehide', onLeave);
    global.removeEventListener('pointermove', onPointerMove);
    global.removeEventListener('pointerup', onPointerUp);
    global.removeEventListener('pointercancel', onPointerUp);
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    if (renderer) { try { renderer.dispose(); } catch (e) {} renderer = null; }
    scene = null; G = null; keys = {}; stick.id = null; look.id = null; drag = null;
    playingClass(false);
    if (global.PlayClock) PlayClock.flush && PlayClock.flush();
  }

  global.Blocks3D = {
    start: start, stop: stop, isActive: function () { return !!G; },
    _test: {
      state: function () { return G; },
      get: function (x, y, z) { return getB(x, y, z); },
      setBlock: function (x, y, z, id) { setB(x, y, z, id); },
      target: function () { return raycast(6); },
      breakBlock: breakBlock, placeBlock: placeBlock, toggleFly: toggleFly, explode: explode,
      look: function (yaw, pitch) { G.player.yaw = yaw; G.player.pitch = pitch; },
      tp: function (x, y, z) { var p = G.player; p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0; },
      key: function (k, down) { keys[k] = down; },
      step: function (dt, n) { for (var i = 0; i < (n || 1); i++) { if (!G.paused) { updatePlayer(dt); updateFuses(dt); } updateParts(dt); } },
      tickClock: function (s) { if (global.PlayClock && PlayClock.tick(s)) showLock(); },
      select: function (i) { G.sel = i; renderHotbar(); },
      frames: function () { return G ? G.frames || 0 : 0; },
      save: saveNow, heightAt: heightAt
    }
  };
})(window);

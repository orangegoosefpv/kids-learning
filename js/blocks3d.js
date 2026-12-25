/* Block Quest 3D (Beta) — lean first-person voxel prototype. Separate from 2D Block Quest (own saves). */
(function (global) {
  'use strict';
  var SX = 80, SY = 40, SZ = 80, CS = 16, SEA = 9;
  var AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, WOOD = 4, LEAVES = 5, PLANKS = 6, WATER = 7, SAND = 8, GOLD = 9, DIAMOND = 10, RAINBOW = 11, CLOUD = 12, TNT = 13, VAULT = 14, SNOW = 15, ICE = 16, SANDSTONE = 17, CACTUS = 18, FLOWER = 19, BRICK = 20, GLASS = 21, LANTERN = 22, JUMPPAD = 23, CRYSTAL = 24, WAND = 25, PINE = 26, SWORD = 27, ROCKET = 28;
  var NAMES = ['', 'Grass', 'Dirt', 'Stone', 'Wood', 'Leaves', 'Planks', 'Water', 'Sand', 'Gold Ore', 'Diamond Ore', 'Rainbow', 'Cloud', 'Mega TNT', 'Brain Vault', 'Snow', 'Ice', 'Sandstone', 'Cactus', 'Flower', 'Brick', 'Glass', 'Glow Lantern', 'Jump Pad', 'Rainbow Crystal', 'Lightning Wand', 'Pine', 'Diamond Sword', 'Rocket Launcher'];
  var HOTBAR = [SWORD, WAND, ROCKET, GRASS, STONE, WOOD, BRICK, GLASS, RAINBOW, LANTERN, JUMPPAD, TNT];
  var THREE_SRC = ['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js', 'https://unpkg.com/three@0.160.0/build/three.min.js'];
  var opts = {}, G = null, UI = null, renderer = null, scene = null, camera = null, raf = 0, running = false, threeLoading = null;
  var keys = {}, touch = false, stick = { id: null, x: 0, y: 0, cx: 0, cy: 0 }, look = { id: null, x: 0, y: 0 }, drag = null, lastSpace = 0;

  function idx(x, y, z) { return (y * SZ + z) * SX + x; }
  function inW(x, y, z) { return x >= 0 && z >= 0 && x < SX && z < SZ && y >= 0 && y < SY; }
  function getB(x, y, z) { if (!inW(x, y, z)) return y < 0 ? STONE : AIR; return G.world[idx(x, y, z)]; }
  function solid(id) { return id !== AIR && id !== WATER && id !== FLOWER; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function saveKey() { return 'kidsLearningLab_bq3d_v2_' + (opts.saveKey || 'guest_0'); } // v2 = 80x40x80 world; old v1 saves are left untouched and simply not loaded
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
      } else if (kind === 'hit') {
        o.type = 'square'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
        g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      } else if (kind === 'rocket') {
        o.type = 'sawtooth'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.3);
        g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      } else if (kind === 'boing' || kind === 'chime' || kind === 'zap') {
        o.type = kind === 'zap' ? 'sawtooth' : 'sine';
        o.frequency.setValueAtTime(kind === 'boing' ? 220 : kind === 'zap' ? 1400 : 660, t);
        o.frequency.exponentialRampToValueAtTime(kind === 'boing' ? 880 : kind === 'zap' ? 200 : 1320, t + 0.3);
        g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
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
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
    var c = cv.getContext('2d');
    function tile(n, base, fn) {
      var tx = (n % 8) * 16, ty = ((n / 8) | 0) * 16;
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
    tile(16, '#f4f8ff', function (x, y) { return hash(x, y, 16) > 0.85 ? '#dde8f8' : null; });
    tile(17, '#a8dcff', function (x, y) { return (x + y) % 7 === 0 ? '#d8f2ff' : null; });
    tile(18, '#e2c27a', function (x, y) { return y % 5 === 0 ? '#c9a55e' : null; });
    tile(19, '#2f9e44', function (x, y) { return x % 5 === 0 ? '#1f7a30' : (hash(x, y, 19) > 0.92 ? '#ffe14a' : null); });
    tile(20, '#5fbf3a', function (x, y) { var f = (x >= 6 && x <= 9 && y >= 2 && y <= 5) || (x >= 2 && x <= 4 && y >= 4 && y <= 6); return f ? ((x === 7 || x === 8) && (y === 3 || y === 4) ? '#ffe14a' : '#ff5fa2') : (x === 7 && y > 5 ? '#2f7a20' : null); });
    tile(21, '#b5483a', function (x, y) { return y % 4 === 0 || (x + ((y / 4 | 0) % 2) * 4) % 8 === 0 ? '#e8d8c8' : null; });
    tile(22, '#cfefff', function (x, y) { return x < 1 || y < 1 || x > 14 || y > 14 ? '#8fc8e8' : ((x - y + 16) % 9 === 0 ? '#ffffff' : null); });
    tile(23, '#ffd23a', function (x, y) { return x < 2 || y < 2 || x > 13 || y > 13 ? '#6b4a10' : (x > 5 && x < 10 && y > 5 && y < 10 ? '#fff6c0' : null); });
    tile(24, '#3a3f6a', function (x, y) { return y < 3 ? '#ffe14a' : ((x === 4 || x === 11) ? '#ff5fa2' : null); });
    var rc = ['#ff4f6d', '#ffe14a', '#5fd35f', '#3aa0ff', '#b05cff'];
    tile(25, '#8d8d94', function (x, y) { return (Math.abs(x - 7) + Math.abs(y - 8) < 5) ? rc[(x + y) % 5] : null; });
    tile(26, '#5b3fd6', function (x, y) { return (x >= 6 && x <= 9) ? '#ffe14a' : ((x + y) % 6 === 0 ? '#8f7bff' : null); });
    tile(27, '#2f7a4a', function (x, y) { return hash(x, y, 27) > 0.75 ? '#e8f4ff' : (hash(x, y, 28) > 0.8 ? '#1f5a34' : null); });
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
      case SNOW: return [16, 2, 16];
      case ICE: return [17, 17, 17];
      case SANDSTONE: return [18, 18, 18];
      case CACTUS: return [19, 19, 19];
      case FLOWER: return [20, 20, 20];
      case BRICK: return [21, 21, 21];
      case GLASS: return [22, 22, 22];
      case LANTERN: return [23, 23, 23];
      case JUMPPAD: return [24, 3, 24];
      case CRYSTAL: return [25, 25, 25];
      case PINE: return [27, 27, 27];
    }
    return [3, 3, 3];
  }

  /* ---------- world generation ---------- */
  /* ---------- world generation (80x40x80, biomes) ---------- */
  var LAKE = { x: 18, z: 62, r: 11 };
  function biomeAt(x, z) {
    if (x > 55 && z > 44) return 'desert';
    if (z < 24 && x > 30) return 'snow';
    return 'forest';
  }
  function heightAt(x, z) {
    var b = biomeAt(x, z);
    var h = 12 + noise(x / 16, z / 16, 1) * 6 + noise(x / 5, z / 5, 2) * 2;
    if (b === 'desert') h = 11 + noise(x / 9, z / 9, 5) * 3.5;
    if (b === 'snow') h = 14 + noise(x / 10, z / 10, 6) * 12 + noise(x / 4, z / 4, 7) * 2;
    var ld = Math.hypot(x - LAKE.x, z - LAKE.z); if (ld < LAKE.r) h = Math.min(h, 5 + ld * 0.35);
    var sd = Math.hypot(x - 40, z - 44); if (sd < 7) h = 12 + (h - 12) * (sd / 7); // flat spawn meadow
    return Math.max(3, Math.min(SY - 10, Math.floor(h)));
  }
  function genWorld() {
    var w = new Uint8Array(SX * SY * SZ), x, y, z, dx, dz, dy;
    var H = {};
    for (x = 0; x < SX; x++) for (z = 0; z < SZ; z++) {
      var h = heightAt(x, z), b = biomeAt(x, z), lake = Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r;
      H[x + ',' + z] = h;
      for (y = 0; y <= h; y++) {
        var id = STONE;
        if (b === 'desert') id = y === h ? SAND : (y > h - 4 ? SAND : SANDSTONE);
        else if (b === 'snow') id = y === h ? SNOW : (y > h - 3 ? DIRT : STONE);
        else if (y === h) id = (h <= SEA + 1 || lake) ? SAND : GRASS;
        else if (y > h - 3) id = (h <= SEA + 1 || lake) ? SAND : DIRT;
        if (y > 1 && y < h - 1 && id === STONE) { var r = hash(x * 3 + y, z * 5 - y, 21); if (r > 0.982) id = CRYSTAL; else if (r > 0.965) id = DIAMOND; else if (r > 0.93) id = GOLD; }
        w[idx(x, y, z)] = id;
      }
      for (y = h + 1; y <= SEA; y++) w[idx(x, y, z)] = (b === 'snow' && y === SEA) ? ICE : WATER;
    }
    // underground caves (carved worms) with glowing ores + hidden vaults
    var caves = 0;
    for (var c = 0; c < 9; c++) {
      var cx = 8 + hash(c, 1, 51) * (SX - 16), cz = 8 + hash(c, 2, 52) * (SZ - 16), cy = 4 + hash(c, 3, 53) * 5;
      var ang = hash(c, 4, 54) * Math.PI * 2;
      for (var st = 0; st < 70; st++) {
        ang += (hash(st, c, 55) - 0.5) * 0.8;
        cx += Math.cos(ang) * 1.1; cz += Math.sin(ang) * 1.1; cy += (hash(st, c, 56) - 0.5) * 0.6;
        cy = Math.max(3, Math.min(9, cy));
        var rad = 2.1 + hash(st, c, 57) * 0.8;
        for (dx = -3; dx <= 3; dx++) for (dy = -2; dy <= 2; dy++) for (dz = -3; dz <= 3; dz++) {
          if (dx * dx / (rad * rad) + dy * dy / 3.2 + dz * dz / (rad * rad) > 1) continue;
          var ax = Math.round(cx + dx), ay = Math.round(cy + dy), az = Math.round(cz + dz);
          if (!inW(ax, ay, az) || ay < 2) continue;
          var top = H[ax + ',' + az]; if (top == null || ay >= top - 1) continue;
          w[idx(ax, ay, az)] = AIR; caves++;
        }
      }
    }
    // cave decorations: lanterns on cave floors, crystal clusters, hidden vaults
    var vaultsPlaced = 0, lanterns = 0;
    for (x = 2; x < SX - 2; x++) for (z = 2; z < SZ - 2; z++) for (y = 3; y < 11; y++) {
      if (w[idx(x, y, z)] !== AIR || !solid(w[idx(x, y - 1, z)])) continue;
      var rr = hash(x * 7 + y, z * 3, 61);
      if (rr > 0.985 && lanterns < 40) { w[idx(x, y, z)] = LANTERN; lanterns++; }
      else if (rr < 0.006 && vaultsPlaced < 5) { w[idx(x, y, z)] = VAULT; vaultsPlaced++; }
      else if (rr > 0.95 && rr < 0.965) w[idx(x, y, z)] = CRYSTAL;
    }
    G_caveInfo = { caves: caves, vaults: vaultsPlaced };
    // vegetation
    for (var t = 0; t < 150; t++) {
      var tx = 3 + ((hash(t, 1, 31) * (SX - 6)) | 0), tz = 3 + ((hash(t, 2, 32) * (SZ - 6)) | 0), th = H[tx + ',' + tz], bm = biomeAt(tx, tz);
      if (th <= SEA + 1 || Math.hypot(tx - 40, tz - 44) < 6 || Math.hypot(tx - LAKE.x, tz - LAKE.z) < LAKE.r) continue;
      var surf = w[idx(tx, th, tz)];
      if (bm === 'desert') {
        if (surf !== SAND || hash(t, 9, 39) > 0.45) continue;
        var ch = 2 + ((hash(t, 3, 33) * 2) | 0);
        for (y = th + 1; y <= th + ch; y++) if (inW(tx, y, tz)) w[idx(tx, y, tz)] = CACTUS;
        if (inW(tx + 1, th + 2, tz) && w[idx(tx + 1, th + 2, tz)] === AIR) w[idx(tx + 1, th + 2, tz)] = CACTUS;
        continue;
      }
      if (bm === 'snow') {
        if (surf !== SNOW) continue;
        var pt = th + 6;
        for (y = th + 1; y <= pt; y++) w[idx(tx, y, tz)] = WOOD;
        for (var ly = th + 3; ly <= pt + 1; ly++) {
          var lr = ly >= pt ? 0 : (ly % 2 === 0 ? 2 : 1);
          for (dx = -lr; dx <= lr; dx++) for (dz = -lr; dz <= lr; dz++) {
            if (Math.abs(dx) + Math.abs(dz) > lr + (lr > 1 ? 0 : 0)) continue;
            if (inW(tx + dx, ly, tz + dz) && w[idx(tx + dx, ly, tz + dz)] === AIR) w[idx(tx + dx, ly, tz + dz)] = PINE;
          }
        }
        if (inW(tx, pt + 1, tz)) w[idx(tx, pt + 1, tz)] = PINE;
        continue;
      }
      if (surf !== GRASS) continue;
      if (hash(t, 8, 38) < 0.35) { if (w[idx(tx, th + 1, tz)] === AIR) w[idx(tx, th + 1, tz)] = FLOWER; continue; }
      var top = th + 5 + ((hash(t, 3, 33) * 3) | 0);
      for (y = th + 1; y <= top; y++) w[idx(tx, y, tz)] = WOOD;
      for (dx = -2; dx <= 2; dx++) for (dz = -2; dz <= 2; dz++) for (dy = -2; dy <= 1; dy++) {
        var lx = tx + dx, lz = tz + dz, yy = top + dy;
        if (!inW(lx, yy, lz) || Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 4) continue;
        if (w[idx(lx, yy, lz)] === AIR) w[idx(lx, yy, lz)] = LEAVES;
      }
    }
    // 3 floating sky islands
    var islands = [[40, 36, 30], [62, 22, 31], [18, 58, 30]];
    islands.forEach(function (I, n) {
      var ix = I[0], iz = I[1], iy = I[2];
      for (var ddx = -6; ddx <= 6; ddx++) for (var ddz = -6; ddz <= 6; ddz++) {
        var d = Math.hypot(ddx, ddz); if (d > 6) continue;
        var depth = Math.max(1, Math.floor(4 - d * 0.55));
        for (var k = 0; k < depth; k++) { y = iy - k; if (inW(ix + ddx, y, iz + ddz)) w[idx(ix + ddx, y, iz + ddz)] = k === 0 ? (n === 1 ? SNOW : GRASS) : (k < depth - 1 ? DIRT : STONE); }
      }
      w[idx(ix, iy + 1, iz)] = VAULT; w[idx(ix + 3, iy + 1, iz - 2)] = RAINBOW; w[idx(ix - 3, iy + 1, iz + 2)] = n === 2 ? JUMPPAD : TNT;
      w[idx(ix + 2, iy + 1, iz + 3)] = LANTERN;
      for (y = iy + 1; y <= iy + 3; y++) w[idx(ix - 2, y, iz - 3)] = WOOD;
      for (ddx = -1; ddx <= 1; ddx++) for (ddz = -1; ddz <= 1; ddz++) w[idx(ix - 2 + ddx, iy + 4, iz - 3 + ddz)] = n === 1 ? PINE : LEAVES;
    });
    G_islands = islands;
    // clouds
    for (var cl = 0; cl < 14; cl++) {
      var ccx = (hash(cl, 5, 41) * SX) | 0, ccz = (hash(cl, 6, 42) * SZ) | 0, ccy = 34 + ((hash(cl, 7, 43) * 4) | 0);
      for (dx = -2; dx <= 2; dx++) for (dz = -1; dz <= 1; dz++) if (inW(ccx + dx, ccy, ccz + dz) && Math.abs(dx) + Math.abs(dz) < 3 && w[idx(ccx + dx, ccy, ccz + dz)] === AIR) w[idx(ccx + dx, ccy, ccz + dz)] = CLOUD;
    }
    // ground features near spawn: vaults, jump pads, lanterns
    [[32, 40], [48, 50], [24, 30]].forEach(function (p) { var hh = H[p[0] + ',' + p[1]]; if (hh > SEA) w[idx(p[0], hh + 1, p[1])] = VAULT; });
    [[37, 47], [44, 47], [40, 50]].forEach(function (p) { var hh = H[p[0] + ',' + p[1]]; if (hh > SEA) w[idx(p[0], hh + 1, p[1])] = JUMPPAD; });
    [[36, 42], [44, 42]].forEach(function (p) { var hh = H[p[0] + ',' + p[1]]; w[idx(p[0], hh + 1, p[1])] = LANTERN; });
    return w;
  }
  var G_caveInfo = null, G_islands = null;
  function spawnPoint() { var h = heightAt(40, 46); return { x: 40.5, y: h + 1, z: 46.5 }; }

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
        var u0 = tt[0] / 128 + 0.001, v1 = 1 - tt[1] / 64 - 0.001, u1 = (tt[0] + 16) / 128 - 0.001, v0 = 1 - (tt[1] + 16) / 64 + 0.001;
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
      localStorage.setItem(saveKey(), JSON.stringify({ e: e, v: 2, p: [p.x, p.y, p.z, p.yaw, p.pitch, p.fly ? 1 : 0], inv: G.inv, sel: G.sel }));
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
      var sp = (G.boost > 0 ? 15 : 7.5) * (G.tank ? 1.3 : 1), k = Math.min(1, dt * 8);
      p.vx += (wx * sp - p.vx) * k; p.vz += (wz * sp - p.vz) * k;
      var up = (keys[' '] || G.btnUp ? 1 : 0) - (keys.shift || keys.c || G.btnDown ? 1 : 0);
      p.vy += (up * 6 - p.vy) * k;
    } else {
      var sp2 = inWater ? 3 : (G.tank ? 7.5 : 4.6), k2 = Math.min(1, dt * (p.onGround ? 14 : 5));
      p.vx += (wx * sp2 - p.vx) * k2; p.vz += (wz * sp2 - p.vz) * k2;
      p.vy -= (inWater ? 8 : 24) * dt; if (p.vy < -30) p.vy = -30;
      if (inWater && p.vy < -3) p.vy = -3;
      if ((keys[' '] || G.btnUp) && (p.onGround || inWater)) p.vy = inWater ? 4.5 : 8.2;
    }
    var hx0 = moveAxis(p, 'x', p.vx * dt), hz0 = moveAxis(p, 'z', p.vz * dt);
    if (G.tank && (hx0 || hz0) && p.onGround !== false) { // tank auto-steps up 1-block slopes
      var ox = p.x, oy = p.y, oz = p.z;
      p.y += 1.05;
      if (!collides(p.x, p.y, p.z)) { if (hx0) moveAxis(p, 'x', p.vx * dt * 2 + (p.vx > 0 ? 0.2 : -0.2)); if (hz0) moveAxis(p, 'z', p.vz * dt * 2 + (p.vz > 0 ? 0.2 : -0.2)); }
      else p.y = oy;
    }
    var wasDown = p.vy < 0;
    var hitY = moveAxis(p, 'y', p.vy * dt);
    p.onGround = hitY && wasDown;
    if (hitY) p.vy = 0;
    if (G.boost > 0) { G.boost -= dt; p.vx *= 1.02; p.vz *= 1.02; }
    var below = getB(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z)), feet = getB(Math.floor(p.x), Math.floor(p.y + 0.1), Math.floor(p.z));
    if (!p.fly && (below === JUMPPAD || feet === JUMPPAD) && p.vy <= 0.01) { p.vy = 17; p.onGround = false; p.fly = false; snd('boing'); burst(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z), '#ffe14a', 8, 3); G.jumps = (G.jumps || 0) + 1; }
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
  var BLOCK_COL = { 15: '#f4f8ff', 16: '#a8dcff', 17: '#e2c27a', 18: '#2f9e44', 20: '#b5483a', 21: '#cfefff', 22: '#ffd23a', 23: '#ffe14a', 24: '#b05cff', 26: '#2f7a4a', 1: '#5fbf3a', 2: '#8a5a32', 3: '#8d8d94', 4: '#6b4423', 5: '#3f9a2c', 6: '#c08a4a', 8: '#e8d59a', 9: '#ffd23a', 10: '#4ff0ff', 11: '#ff6ad5', 12: '#ffffff', 13: '#d8302a', 14: '#f2b521' };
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
    if (G.tank) { fireShell(); return; }
    var sel = HOTBAR[G.sel];
    if (sel === WAND) { fireWand(); return; }
    if (sel === ROCKET) { fireRocket(); return; }
    var mob = mobInFront(sel === SWORD ? 6 : 5.5, sel === SWORD ? 0.35 : 0.5);
    if (mob) { hitMob(mob, sel === SWORD ? 5 : 2); swing(); return; }
    swing();
    var t = raycast(6); if (!t) return;
    if (t.id === TNT) { explode(t.x, t.y, t.z); return; }
    if (t.id === VAULT) { openVault(t); return; }
    setB(t.x, t.y, t.z, AIR);
    addInv(t.id === GRASS ? DIRT : t.id, 1);
    burst(t.x, t.y, t.z, BLOCK_COL[t.id] || '#999', 6, 3); snd('break'); swing();
  }
  function swing() { if (G) G.swingT = 0.25; }
  function placeBlock() {
    if (!G || G.paused) return;
    if (G.tank) { fireShell(); return; }
    var id = HOTBAR[G.sel];
    if (id === WAND) { fireWand(); return; }
    if (id === ROCKET) { fireRocket(); return; }
    var t = raycast(6); if (!t) return;
    var x = t.px, y = t.py, z = t.pz;
    if (!inW(x, y, z)) return;
    var cur = getB(x, y, z); if (cur !== AIR && cur !== WATER) return;
    // don't place inside the player
    var p = G.player;
    if (solid(id) && x + 1 > p.x - PW && x < p.x + PW && z + 1 > p.z - PW && z < p.z + PW && y + 1 > p.y && y < p.y + PH) return;
    setB(x, y, z, id); snd('place'); swing();
    if (id === TNT) G.fuses.push({ x: x, y: y, z: z, t: 1.5 });
  }
  function isRanged() { var id = HOTBAR[G.sel]; return G.tank || id === WAND || id === ROCKET; }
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
    if (G.slimes) G.slimes.slice().forEach(function (m) { if (Math.hypot(m.x - x - 0.5, m.y + m.size * 0.4 - y - 0.5, m.z - z - 0.5) < 5.5 + m.size * 0.5) hitMob(m, 12); });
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
    UI.vault.innerHTML = '<div class="bq-lock-card b3-card"><h2>' + (G.vault.strike ? '⚡ Brain Strike!' : '🧠✨ Brain Vault!') + '</h2><div class="bq-quiz-q">' + esc(q.q) + '</div>' +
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
    UI.dayBtn = el('button', 'b3-icon b3-day', '☀️'); UI.dayBtn.setAttribute('aria-label', 'Day / night'); UI.top.appendChild(UI.dayBtn);
    UI.viewBtn = el('button', 'b3-icon b3-view', '🎥'); UI.viewBtn.setAttribute('aria-label', 'Third-person view'); UI.top.appendChild(UI.viewBtn);
    UI.tankBtn = el('button', 'b3-icon b3-tank', '🛡️'); UI.tankBtn.setAttribute('aria-label', 'Tank'); UI.top.appendChild(UI.tankBtn);
    UI.fsBtn = el('button', 'b3-icon b3-fs', '⛶'); UI.fsBtn.setAttribute('aria-label', 'Fullscreen'); UI.top.appendChild(UI.fsBtn);
    var help = el('button', 'b3-icon', '❓'); help.setAttribute('aria-label', 'Help and menu'); UI.top.appendChild(help);
    var home = el('button', 'b3-icon', '🏠'); home.setAttribute('aria-label', 'Home'); UI.top.appendChild(home);
    root.appendChild(UI.top);
    help.addEventListener('click', function () { toggleMenu(); });
    UI.dayBtn.addEventListener('click', function () { G.nightLock = G.nightLock === 2 ? 1 : 2; });
    UI.viewBtn.addEventListener('click', function () { toggleView(); });
    UI.tankBtn.addEventListener('click', function () { toggleTank(); });
    if (global.KidsFS) KidsFS.bindButton(UI.fsBtn, root, function () { resize(); setTimeout(resize, 150); setTimeout(resize, 400); });
    home.addEventListener('click', function () { exitGame(); });
    UI.note = el('div', 'b3-note'); root.appendChild(UI.note);
    UI.combo = el('div', 'b3-combo'); root.appendChild(UI.combo);
    UI.boss = el('div', 'b3-boss', '<b>👑 Giant King Slime</b><div class="b3-boss-bar"><i></i></div><button type="button" class="b3-strike" data-strike>⚡ Brain Strike!</button>'); root.appendChild(UI.boss);
    UI.boss.querySelector('[data-strike]').addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); brainStrike(); });
    UI.pops = el('div', 'b3-pops'); root.appendChild(UI.pops);
    UI.hotbar = el('div', 'b3-hotbar'); root.appendChild(UI.hotbar);
    UI.stick = el('div', 'b3-stick', '<div class="b3-knob"></div>'); root.appendChild(UI.stick);
    UI.btns = el('div', 'b3-btns');
    UI.btns.innerHTML = '<button type="button" class="b3-btn b3-break" data-b="break">⛏️<span>Break</span></button>' +
      '<button type="button" class="b3-btn b3-place" data-b="place">🧱<span>Place</span></button>' +
      '<button type="button" class="b3-btn b3-jump" data-b="jump">⤒<span>Jump</span></button>' +
      '<button type="button" class="b3-btn b3-fly" data-b="fly">🦋<span>Fly</span></button>' +
      '<button type="button" class="b3-btn b3-down" data-b="down">⤓<span>Down</span></button>' +
      '<button type="button" class="b3-btn b3-tankb" data-b="tank">🛡️<span>Tank</span></button>';
    root.appendChild(UI.btns);
    UI.btns.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('[data-b]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      var a = b.getAttribute('data-b');
      if (a === 'break') breakBlock(); else if (a === 'place') placeBlock(); else if (a === 'fly') toggleFly();
      else if (a === 'tank') toggleTank();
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
        var t = G.vault.t, strike = G.vault.strike; G.vault = null; UI.vault.classList.remove('show'); G.paused = false;
        if (strike) { doBrainStrike(); return; }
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
      return '<button type="button" class="b3-slot' + (i === G.sel ? ' sel' : '') + '" data-slot="' + i + '"><i class="b3-sw b3-sw-' + id + '"></i><span>' + NAMES[id] + '</span><b>' + ((i + 1) % 10) + '</b>' + (n != null ? '<em>' + n + '</em>' : '') + '</button>';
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
    if (k === 't') { toggleTank(); return; }
    if (k === 'v') { toggleView(); return; }
    if (k === 'e') { placeBlock(); return; }
    if (/^[0-9]$/.test(k)) { var si = k === '0' ? 9 : +k - 1; if (si < HOTBAR.length) { G.sel = si; renderHotbar(); } return; }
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
    cv.addEventListener('wheel', function (e) { if (!G || G.paused) return; e.preventDefault(); G.sel = (G.sel + (e.deltaY > 0 ? 1 : HOTBAR.length - 1)) % HOTBAR.length; renderHotbar(); }, { passive: false });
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
    scene.fog = new THREE.Fog('#8fd0ff', 60, 140);
    camera = new THREE.PerspectiveCamera(75, 1, 0.1, 200);
    camera.rotation.order = 'YXZ';
    G.hemi = new THREE.HemisphereLight('#ffffff', '#6b8f5a', 1.0); scene.add(G.hemi);
    var sun = new THREE.DirectionalLight('#fff6d8', 1.1); sun.position.set(30, 60, 20); scene.add(sun); G.sunL = sun;
    var sunBall = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 12), new THREE.MeshBasicMaterial({ color: '#fff2a0', fog: false }));
    sunBall.position.set(60, 70, -40); scene.add(sunBall);
    var atlas = makeAtlas();
    G.matSolid = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
    G.matWater = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false });
    G.partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    G.hl = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.005, 1.005, 1.005)), new THREE.LineBasicMaterial({ color: '#111111' }));
    G.hl.visible = false; scene.add(G.hl);
  }
  function resizeSoon() { resize(); setTimeout(resize, 200); setTimeout(resize, 500); }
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
        updatePlayer(dt); updateFuses(dt); updateRings(dt); updateSlimes(dt); updateCombat(dt);
      }
    }
    updateParts(dt); updateBolts(dt); updateSky(dt); updateHeld(dt);
    var p = G.player;
    camera.rotation.set(p.pitch, p.yaw, 0);
    updateCameraView(dt);
    updateAvatar(dt);
    if (G.shake > 0) { G.shake -= dt; camera.position.x += (Math.random() - 0.5) * G.shake * 0.4; camera.position.y += (Math.random() - 0.5) * G.shake * 0.4; }
    var t = G.paused ? null : raycast(6);
    if (t) { G.hl.visible = true; G.hl.position.set(t.x + 0.5, t.y + 0.5, t.z + 0.5); } else G.hl.visible = false;
    if (global.PlayClock) { var s = Math.ceil(PlayClock.left()); UI.clock.textContent = '⏱️ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    saveT += dt; if (saveT > 5) { saveT = 0; if (G.dirty) saveNow(); }
    renderer.render(scene, camera);
    G.frames = (G.frames || 0) + 1;
  }


  /* ---------- BQ3D-2: sky rings, slimes + King Slime, lightning wand, held item, day/night ---------- */
  var RB = ['#ff4f6d', '#ff9f1c', '#ffe14a', '#5fd35f', '#3aa0ff', '#b05cff'];
  function buildSky() {
    G.rings = []; G.combo = 0; G.comboT = 0; G.boost = 0;
    var isl = G_islands || [[40, 36, 30], [62, 22, 31], [18, 58, 30]];
    // rings along paths: spawn -> island 1, island1 -> island2, island1 -> island3
    var paths = [[[40, 20, 46], [isl[0][0], isl[0][2] + 2, isl[0][1]]], [[isl[0][0], isl[0][2] + 2, isl[0][1]], [isl[1][0], isl[1][2] + 2, isl[1][1]]], [[isl[0][0], isl[0][2] + 2, isl[0][1]], [isl[2][0], isl[2][2] + 2, isl[2][1]]]];
    paths.forEach(function (P, pi) {
      for (var k = 1; k <= 3; k++) {
        var f = k / 4, x = P[0][0] + (P[1][0] - P[0][0]) * f, y = P[0][1] + (P[1][1] - P[0][1]) * f, z = P[0][2] + (P[1][2] - P[0][2]) * f;
        var grp = new THREE.Group();
        for (var b = 0; b < 6; b++) {
          var m = new THREE.Mesh(new THREE.TorusGeometry(2.6 + b * 0.001, 0.16, 6, 28, Math.PI / 3), new THREE.MeshBasicMaterial({ color: RB[b] }));
          m.rotation.z = b * Math.PI / 3; grp.add(m);
        }
        var glow = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.42, 6, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18 }));
        grp.add(glow);
        var dx = P[1][0] - P[0][0], dz = P[1][2] - P[0][2];
        grp.position.set(x, y, z); grp.rotation.y = Math.atan2(dx, dz) + Math.PI / 2;
        scene.add(grp);
        G.rings.push({ g: grp, x: x, y: y, z: z, nx: dx, nz: dz, cool: 0, path: pi });
      }
    });
    // stars + moon
    var sp = [], n = 350;
    for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI * 0.5 + 0.05, r = 150; sp.push(Math.cos(a) * Math.cos(e) * r + 40, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r + 40); }
    var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    G.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.4, transparent: true, opacity: 0, fog: false }));
    scene.add(G.stars);
    G.moon = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 12), new THREE.MeshBasicMaterial({ color: '#e8eeff', fog: false }));
    G.moon.position.set(-50, 60, 70); scene.add(G.moon);
    G.dayT = 0.15; G.nightLock = 0;
  }
  function updateRings(dt) {
    var p = G.player;
    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; if (UI.combo) UI.combo.classList.remove('show'); } }
    G.rings.forEach(function (R) {
      R.g.rotation.z += dt * 0.6;
      if (R.cool > 0) { R.cool -= dt; return; }
      var d = Math.hypot(p.x - R.x, p.y + 0.9 - R.y, p.z - R.z);
      if (d < 2.6) {
        R.cool = 4; G.combo++; G.comboT = 8; G.boost = 3;
        snd('chime');
        burst(Math.floor(R.x), Math.floor(R.y), Math.floor(R.z), RB[G.combo % 6], 12, 5);
        if (UI.combo) { UI.combo.textContent = '🌈 Sky Ring! ×' + G.combo; UI.combo.classList.add('show'); }
        if (opts.onStars) opts.onStars(1);
        G.ringsPassed = (G.ringsPassed || 0) + 1;
        if (!p.fly) { p.fly = true; UI.flyTag.classList.add('show'); UI.root.classList.add('b3-flying'); }
        p.vy = Math.max(p.vy, 2);
      }
    });
  }
  function updateSky(dt) {
    if (!G.nightLock) G.dayT = (G.dayT + dt / 240) % 1; // 4-minute cycle
    var t = G.nightLock === 2 ? 0.75 : G.nightLock === 1 ? 0.2 : G.dayT;
    // 0..0.5 day, ~0.55 sunset, 0.65..0.95 night
    var night = t > 0.62 && t < 0.97 ? Math.min(1, Math.min(t - 0.62, 0.97 - t) * 12) : 0;
    var sunset = t > 0.5 && t < 0.66 ? Math.sin((t - 0.5) / 0.16 * Math.PI) : 0;
    var c = new THREE.Color('#6fc3ff').lerp(new THREE.Color('#ff9a5a'), sunset).lerp(new THREE.Color('#1a2350'), night);
    scene.background = c; scene.fog.color.copy(c).lerp(new THREE.Color('#ffffff'), 0.12 * (1 - night));
    G.hemi.intensity = 1.0 - night * 0.35; G.sunL.intensity = 1.1 - night * 0.6;
    G.stars.material.opacity = night; G.moon.visible = night > 0.2;
    if (UI.dayBtn) UI.dayBtn.textContent = night > 0.4 ? '🌙' : '☀️';
  }

  /* slimes */
  function mkSlime(x, y, z, king) {
    var size = king ? 3.2 : 0.9, col = king ? '#7b3fd6' : '#5fd35f';
    var grp = new THREE.Group();
    var body = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.8, size), new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: 0.88 }));
    body.position.y = size * 0.4; grp.add(body);
    var eyeM = new THREE.MeshBasicMaterial({ color: '#111111' });
    [-1, 1].forEach(function (sd) { var e = new THREE.Mesh(new THREE.BoxGeometry(size * 0.14, size * 0.18, size * 0.05), eyeM); e.position.set(sd * size * 0.2, size * 0.5, size * 0.5); grp.add(e); });
    if (king) {
      var crown = new THREE.Mesh(new THREE.BoxGeometry(size * 0.6, size * 0.25, size * 0.6), new THREE.MeshLambertMaterial({ color: '#ffd23a' }));
      crown.position.y = size * 0.92; grp.add(crown);
    }
    grp.position.set(x, y, z); scene.add(grp);
    return { g: grp, body: body, x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, size: size, king: !!king, hp: king ? 30 : 3, maxhp: king ? 30 : 3, t: Math.random() * 2, hurt: 0, dir: Math.random() * 6.28 };
  }
  function spawnSlimes() {
    G.slimes = [];
    var spots = [[34, 40], [46, 42], [36, 52], [45, 53], [28, 46], [52, 38], [66, 60], [60, 30], [20, 20]];
    spots.forEach(function (q) { var h = heightAt(q[0], q[1]); if (h > SEA) G.slimes.push(mkSlime(q[0] + 0.5, h + 1, q[1] + 0.5, false)); });
    var kh = heightAt(50, 56); G.king = mkSlime(50.5, kh + 1, 56.5, true); G.slimes.push(G.king);
  }
  function groundY(x, z, fromY) {
    for (var y = Math.min(SY - 1, Math.floor(fromY)); y >= 0; y--) if (solid(getB(Math.floor(x), y, Math.floor(z)))) return y + 1;
    return 0;
  }
  function updateSlimes(dt) {
    var p = G.player;
    for (var i = G.slimes.length - 1; i >= 0; i--) {
      var m = G.slimes[i];
      if (m.hp <= 0) {
        scene.remove(m.g); G.slimes.splice(i, 1);
        burst(Math.floor(m.x), Math.floor(m.y), Math.floor(m.z), m.king ? '#ffd23a' : '#5fd35f', m.king ? 40 : 10, m.king ? 8 : 4);
        if (m.king) { G.king = null; G.kingRespawn = 25; RB.forEach(function (c) { burst(Math.floor(m.x), Math.floor(m.y + 1), Math.floor(m.z), c, 10, 9); }); popup(m.x, m.y + 3, m.z, '👑 DEFEATED!', '#ffe14a'); addInv(RAINBOW, 10); snd('good'); notify('👑 King Slime defeated! +10 Rainbow blocks 🌈 +5 ⭐'); if (opts.onStars) opts.onStars(5); }
        else { snd('good'); if (Math.random() < 0.5) addInv(RAINBOW, 1); }
        continue;
      }
      m.t -= dt;
      var gy = groundY(m.x, m.z, m.y + 0.5);
      var onG = m.y <= gy + 0.01;
      if (onG && m.t <= 0) {
        m.t = m.king ? 1.6 : 1.1 + Math.random();
        var dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz);
        if (d < (m.king ? 18 : 10)) m.dir = Math.atan2(dz, dx); else m.dir += (Math.random() - 0.5) * 2;
        var sp = m.king ? 3 : 2.4;
        m.vx = Math.cos(m.dir) * sp; m.vz = Math.sin(m.dir) * sp; m.vy = m.king ? 6 : 5;
      }
      m.vy -= 18 * dt;
      var nx = m.x + m.vx * dt, nz = m.z + m.vz * dt;
      if (nx > 1 && nx < SX - 1 && !solid(getB(Math.floor(nx), Math.floor(m.y + 0.3), Math.floor(m.z)))) m.x = nx;
      if (nz > 1 && nz < SZ - 1 && !solid(getB(Math.floor(m.x), Math.floor(m.y + 0.3), Math.floor(nz)))) m.z = nz;
      m.y += m.vy * dt;
      gy = groundY(m.x, m.z, m.y + 0.5);
      if (m.y < gy) { m.y = gy; m.vy = 0; m.vx *= 0.3; m.vz *= 0.3; }
      var sq = m.vy > 0.5 ? 1.15 : (m.y <= gy + 0.01 ? 0.9 : 1);
      m.g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      m.g.position.set(m.x, m.y, m.z);
      m.g.rotation.y = -m.dir + Math.PI / 2;
      if (m.hurt > 0) { m.hurt -= dt; m.body.material.emissive = new THREE.Color(m.hurt > 0 ? '#ff2020' : '#000000'); }
      // gentle bump: small knockback, no damage (kid friendly)
      var pd = Math.hypot(p.x - m.x, p.z - m.z);
      if (pd < m.size * 0.6 + 0.3 && Math.abs(p.y - m.y) < m.size && m.bumpT == null) { p.vx += (p.x - m.x) * 6; p.vz += (p.z - m.z) * 6; p.vy = Math.max(p.vy, 4); m.bumpT = 1; }
      if (m.bumpT != null) { m.bumpT -= dt; if (m.bumpT <= 0) m.bumpT = null; }
    }
    // boss bar
    if (UI.boss) {
      var k = G.king, near = k && Math.hypot(p.x - k.x, p.y - k.y, p.z - k.z) < 22;
      UI.boss.classList.toggle('show', !!near);
      if (near) UI.boss.querySelector('i').style.width = Math.max(0, k.hp / k.maxhp * 100) + '%';
    }
  }
  function hurtSlime(m, dmg) { m.hp -= dmg; m.hurt = 0.2; m.vy = 4; }

  /* lightning wand */
  function fireWand() {
    if (!G || G.paused) return;
    swing(); snd('zap');
    var p = G.player, cp = Math.cos(p.pitch);
    var dx = -Math.sin(p.yaw) * cp, dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * cp;
    var ox = p.x, oy = p.y + EYE, oz = p.z, hitS = null, hitD = 40, hx = ox + dx * 40, hy = oy + dy * 40, hz = oz + dz * 40;
    for (var d = 0.5; d < 40; d += 0.25) {
      var x = ox + dx * d, y = oy + dy * d, z = oz + dz * d;
      var s = null;
      for (var i = 0; i < G.slimes.length; i++) { var m = G.slimes[i]; if (Math.hypot(x - m.x, y - (m.y + m.size * 0.4), z - m.z) < m.size * 0.65 + 0.2) { s = m; break; } }
      if (s) { hitS = s; hx = x; hy = y; hz = z; break; }
      var id = inW(Math.floor(x), Math.floor(y), Math.floor(z)) ? getB(Math.floor(x), Math.floor(y), Math.floor(z)) : AIR;
      if (solid(id)) { hx = x; hy = y; hz = z; hitD = d; G.wandBlock = [Math.floor(x), Math.floor(y), Math.floor(z), id]; break; }
    }
    // bolt visual
    var pts = [], segs = 10;
    for (var k = 0; k <= segs; k++) { var f = k / segs; var j = (k === 0 || k === segs) ? 0 : 0.18; pts.push(new THREE.Vector3(ox + dx * 0.6 + (hx - ox - dx * 0.6) * f + (Math.random() - 0.5) * j, oy - 0.3 + (hy - oy + 0.3) * f + (Math.random() - 0.5) * j, oz + dz * 0.6 + (hz - oz - dz * 0.6) * f + (Math.random() - 0.5) * j)); }
    var lg = new THREE.BufferGeometry().setFromPoints(pts);
    var line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#9ff6ff' }));
    scene.add(line); G.bolts.push({ l: line, t: 0.18 });
    if (!hitS && G.wandBlock) { var near = mobInFront(30, 0.9); if (near) { var wb = G.wandBlock; var wd = Math.hypot(wb[0] + 0.5 - ox, wb[1] + 0.5 - oy, wb[2] + 0.5 - oz); var md = Math.hypot(near.x - ox, near.y + near.size * 0.4 - oy, near.z - oz); if (md - near.size * 0.5 < wd) { hitS = near; G.wandBlock = null; } } }
    if (!hitS && !G.wandBlock) { var aa = mobInFront(30, 0.9); if (aa) { hitS = aa; hx = aa.x; hy = aa.y + aa.size * 0.4; hz = aa.z; } }
    if (hitS) { hitMob(hitS, 4); burst(Math.floor(hitS.x), Math.floor(hitS.y), Math.floor(hitS.z), '#9ff6ff', 8, 4); G.wandHits = (G.wandHits || 0) + 1; }
    else if (G.wandBlock) {
      var b = G.wandBlock; G.wandBlock = null;
      if (b[3] === VAULT) openVault({ x: b[0], y: b[1], z: b[2] });
      else if (b[3] === TNT) explode(b[0], b[1], b[2]);
      else { setB(b[0], b[1], b[2], AIR); burst(b[0], b[1], b[2], BLOCK_COL[b[3]] || '#999', 8, 4); }
    }
  }
  function updateBolts(dt) {
    for (var i = G.bolts.length - 1; i >= 0; i--) { var b = G.bolts[i]; b.t -= dt; if (b.t <= 0) { scene.remove(b.l); b.l.geometry.dispose(); G.bolts.splice(i, 1); } }
  }

  /* held item (child of camera) */
  function buildHeld() {
    G.held = new THREE.Group();
    G.heldBlock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshBasicMaterial({ map: G.matSolid.map }));
    G.heldWand = new THREE.Group();
    var stick = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), new THREE.MeshLambertMaterial({ color: '#5b3fd6' }));
    var tip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: '#ffe14a' }));
    tip.position.y = 0.3; G.heldWand.add(stick); G.heldWand.add(tip);
    G.heldSword = new THREE.Group();
    var sb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.75, 0.14), new THREE.MeshBasicMaterial({ color: '#7ff0ff' })); sb.position.y = 0.45;
    var sg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.16), new THREE.MeshBasicMaterial({ color: '#ffd23a' })); sg.position.y = 0.06;
    G.heldSword.add(sb); G.heldSword.add(sg);
    G.heldRocket = new THREE.Group();
    var rt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.9), new THREE.MeshLambertMaterial({ color: '#3f7f3f' }));
    var rr = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.12), new THREE.MeshBasicMaterial({ color: '#ff5a3a' })); rr.position.z = -0.48;
    G.heldRocket.add(rt); G.heldRocket.add(rr);
    G.held.add(G.heldSword); G.held.add(G.heldRocket);
    G.held.add(G.heldBlock); G.held.add(G.heldWand);
    [G.heldBlock, stick, tip].forEach(function (m) { m.material.depthTest = false; m.material.depthWrite = false; m.renderOrder = 10; });
    G.held.position.set(0.42, -0.36, -0.8); G.held.rotation.set(0.2, -0.5, 0.1);
    camera.add(G.held); scene.add(camera);
    G.swingT = 0; G.bob = 0; G.heldSel = -1;
  }
  function updateHeld(dt) {
    if (!G.held) return;
    var id = HOTBAR[G.sel], wand = id === WAND, sword = id === SWORD, rocket = id === ROCKET;
    G.heldBlock.visible = !wand && !sword && !rocket; G.heldWand.visible = wand; G.heldSword.visible = sword; G.heldRocket.visible = rocket;
    if (!wand && !sword && !rocket && G.heldSel !== id) {
      G.heldSel = id;
      var tile = faceTiles(id)[2], tt = TILE[tile], uv = G.heldBlock.geometry.getAttribute('uv');
      var u0 = tt[0] / 128, u1 = (tt[0] + 16) / 128, v1 = 1 - tt[1] / 64, v0 = 1 - (tt[1] + 16) / 64;
      // BoxGeometry uv: 4 verts per face
      for (var f = 0; f < 6; f++) { uv.setXY(f * 4, u0, v1); uv.setXY(f * 4 + 1, u1, v1); uv.setXY(f * 4 + 2, u0, v0); uv.setXY(f * 4 + 3, u1, v0); }
      uv.needsUpdate = true;
    }
    var p = G.player, moving = Math.hypot(p.vx, p.vz) > 0.5;
    if (moving) G.bob += dt * 9;
    var sw = 0; if (G.swingT > 0) { G.swingT -= dt; sw = Math.sin((1 - G.swingT / 0.25) * Math.PI); }
    G.held.position.set(0.42 - sw * 0.12 + Math.sin(G.bob) * 0.015, -0.36 + Math.abs(Math.cos(G.bob)) * 0.02 - sw * 0.1, -0.8 - sw * 0.15);
    G.held.rotation.set(0.2 - sw * 0.9, -0.5 + sw * 0.3, 0.1);
  }


  /* ---------- BQ3D-3: combat, weapons, tank, third-person ---------- */
  function lookVec() { var p = G.player, cp = Math.cos(p.pitch); return [-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp]; }
  function mobInFront(range, minDot) {
    var p = G.player, d = lookVec(), best = null, bs = -1;
    var ox = p.x, oy = p.y + EYE * 0.8, oz = p.z;
    G.slimes.forEach(function (m) {
      var mx = m.x - ox, my = m.y + m.size * 0.4 - oy, mz = m.z - oz, dist = Math.hypot(mx, my, mz);
      if (dist > range + m.size * 0.5) return;
      var dot = dist > 0.01 ? (mx * d[0] + my * d[1] + mz * d[2]) / dist : 1;
      if (dot < minDot && dist > m.size) return;
      var score = dot + (m.king ? 0.1 : 0);
      if (score > bs) { bs = score; best = m; }
    });
    return best;
  }
  function popup(x, y, z, text, color) { G.pops.push({ x: x, y: y, z: z, text: text, color: color || '#fff', t: 0.9 }); }
  function hitMob(m, dmg) {
    if (!m || m.hp <= 0) return;
    m.hp -= dmg; m.hurt = 0.25; m.vy = Math.max(m.vy, 4.5);
    var p = G.player, dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1;
    m.vx += dx / d * 4; m.vz += dz / d * 4;
    burst(Math.floor(m.x), Math.floor(m.y + m.size * 0.4), Math.floor(m.z), '#ff5a5a', 6, 4);
    popup(m.x, m.y + m.size + 0.4, m.z, '-' + dmg, m.king ? '#ffe14a' : '#ffffff');
    snd('hit');
  }
  function updatePops(dt) {
    if (!UI || !UI.pops || !camera) return;
    var w = UI.root.clientWidth, h = UI.root.clientHeight;
    for (var i = G.pops.length - 1; i >= 0; i--) {
      var q = G.pops[i]; q.t -= dt; q.y += dt * 1.2;
      if (q.t <= 0) { if (q.el) q.el.remove(); G.pops.splice(i, 1); continue; }
      if (!q.el) { q.el = el('div', 'b3-pop', esc(q.text)); q.el.style.color = q.color; UI.pops.appendChild(q.el); }
      var v = new THREE.Vector3(q.x, q.y, q.z).project(camera);
      if (v.z > 1) { q.el.style.display = 'none'; continue; }
      q.el.style.display = 'block';
      q.el.style.left = ((v.x + 1) / 2 * w) + 'px'; q.el.style.top = ((1 - v.y) / 2 * h) + 'px';
      q.el.style.opacity = Math.min(1, q.t * 2);
    }
  }

  /* rockets + shells */
  function launchProjectile(kind) {
    var p = G.player, d = lookVec();
    var start = new THREE.Vector3(p.x + d[0] * 1.0, p.y + EYE - 0.2 + d[1] * 1.0, p.z + d[2] * 1.0);
    if (G.tank && G.tankMesh) { start.set(p.x + d[0] * 2.6, p.y + 1.6 + d[1] * 2.6, p.z + d[2] * 2.6); }
    var mesh;
    if (kind === 'rocket') {
      mesh = new THREE.Group();
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.7), new THREE.MeshBasicMaterial({ color: '#ff5a3a' }));
      var nose = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.2), new THREE.MeshBasicMaterial({ color: '#ffe14a' })); nose.position.z = -0.42;
      mesh.add(body); mesh.add(nose);
    } else {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: '#fff2a0' }));
    }
    mesh.position.copy(start); scene.add(mesh);
    var sp = kind === 'rocket' ? 22 : 30;
    G.rockets.push({ m: mesh, kind: kind, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp, t: 4, smoke: 0 });
  }
  function fireRocket() { if (!G || G.paused) return; swing(); snd('rocket'); launchProjectile('rocket'); G.rocketsFired = (G.rocketsFired || 0) + 1; }
  function fireShell() {
    if (!G || G.paused) return;
    if (G.shellCool > 0) return;
    G.shellCool = 0.45; G.recoil = 0.25; snd('boom'); launchProjectile('shell'); G.shellsFired = (G.shellsFired || 0) + 1;
  }
  function blastAt(x, y, z, dmg, radius, crater) {
    if (crater) {
      var R = crater;
      for (var dx = -R; dx <= R; dx++) for (var dy = -R; dy <= R; dy++) for (var dz = -R; dz <= R; dz++) {
        if (dx * dx + dy * dy + dz * dz > R * R + 1) continue;
        var bx = Math.floor(x) + dx, by = Math.floor(y) + dy, bz = Math.floor(z) + dz;
        if (!inW(bx, by, bz) || by < 1) continue;
        var id = getB(bx, by, bz); if (id === AIR || id === VAULT) continue;
        G.world[idx(bx, by, bz)] = AIR; G.edits[idx(bx, by, bz)] = AIR;
        if (Math.random() < 0.3) burst(bx, by, bz, BLOCK_COL[id] || '#999', 2, 6);
      }
      rebuildAll(); G.dirty = true;
    }
    burst(Math.floor(x), Math.floor(y), Math.floor(z), '#ffb13a', 16, 8);
    RB.forEach(function (c) { burst(Math.floor(x), Math.floor(y), Math.floor(z), c, 2, 7); });
    snd('boom'); G.shake = 0.4;
    G.slimes.slice().forEach(function (m) { if (Math.hypot(m.x - x, m.y + m.size * 0.4 - y, m.z - z) < radius + m.size * 0.5) hitMob(m, dmg); });
  }
  function updateCombat(dt) {
    if (G.shellCool > 0) G.shellCool -= dt;
    if (G.recoil > 0) G.recoil -= dt;
    for (var i = G.rockets.length - 1; i >= 0; i--) {
      var r = G.rockets[i]; r.t -= dt;
      var nx = r.m.position.x + r.vx * dt, ny = r.m.position.y + r.vy * dt, nz = r.m.position.z + r.vz * dt;
      r.smoke -= dt;
      if (r.smoke <= 0) { r.smoke = 0.05; burst(Math.floor(nx), Math.floor(ny), Math.floor(nz), r.kind === 'rocket' ? '#dddddd' : '#bbbbbb', 1, 0.5); }
      var hit = null;
      for (var j = 0; j < G.slimes.length; j++) { var m = G.slimes[j]; if (Math.hypot(nx - m.x, ny - (m.y + m.size * 0.4), nz - m.z) < m.size * 0.7 + 0.3) { hit = m; break; } }
      var bid = inW(Math.floor(nx), Math.floor(ny), Math.floor(nz)) ? getB(Math.floor(nx), Math.floor(ny), Math.floor(nz)) : AIR;
      var wall = solid(bid) || ny < 0 || !inW(Math.floor(nx), 1, Math.floor(nz));
      if (hit || wall || r.t <= 0) {
        scene.remove(r.m); G.rockets.splice(i, 1);
        if (hit || wall) blastAt(nx, ny, nz, r.kind === 'rocket' ? 9 : 10, r.kind === 'rocket' ? 4.5 : 5, r.kind === 'rocket' ? 2 : 2);
        continue;
      }
      r.m.position.set(nx, ny, nz);
      r.m.lookAt(nx + r.vx, ny + r.vy, nz + r.vz);
    }
    // king respawn
    if (!G.king && G.kingRespawn > 0) {
      G.kingRespawn -= dt;
      if (G.kingRespawn <= 0) { var kh = heightAt(50, 56); G.king = mkSlime(50.5, kh + 1, 56.5, true); G.slimes.push(G.king); notify('👑 A new Giant King Slime appeared!'); }
    }
    updatePops(dt);
  }

  /* Brain Strike */
  function brainStrike() {
    if (!G || G.paused || !G.king) return;
    var q = null;
    try { if (global.BlocksGame && BlocksGame.quizQuestion) q = BlocksGame.quizQuestion(opts.grade, !!opts.adult); } catch (e) {}
    if (!q) q = { q: 'What is 2 + 3?', a: '5', ch: ['4', '5', '6'], hint: 'Count up!' };
    G.vault = { t: null, q: q, strike: true }; G.paused = true;
    renderVault(''); UI.vault.classList.add('show');
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  }
  function doBrainStrike() {
    var k = G.king; if (!k) return;
    var pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ff6ad5', transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    pillar.position.set(k.x, k.y + 20, k.z); scene.add(pillar); G.bolts.push({ l: pillar, t: 0.6 });
    var core = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 40, 8, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }));
    core.position.set(k.x, k.y + 20, k.z); scene.add(core); G.bolts.push({ l: core, t: 0.45 });
    RB.forEach(function (c) { burst(Math.floor(k.x), Math.floor(k.y + 1), Math.floor(k.z), c, 8, 8); });
    snd('zap'); G.shake = 0.5;
    hitMob(k, 15); G.strikes = (G.strikes || 0) + 1;
    notify('⚡ BRAIN STRIKE! 15 damage!');
  }

  /* avatar + tank */
  function box(w, h, d, color, basic) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), basic ? new THREE.MeshBasicMaterial({ color: color }) : new THREE.MeshLambertMaterial({ color: color })); }
  function buildAvatar() {
    var a = new THREE.Group();
    var skin = '#f1c27d', shirt = '#2f8fe0', pants = '#3b3f8f';
    var head = box(0.5, 0.5, 0.5, skin); head.position.y = 1.5; a.add(head);
    var hair = box(0.54, 0.16, 0.54, '#6b3f1d'); hair.position.y = 1.72; a.add(hair);
    [-1, 1].forEach(function (sd) { var e = box(0.09, 0.1, 0.04, '#1a1a2a'); e.position.set(sd * 0.12, 1.52, -0.26); a.add(e); });
    var torso = box(0.55, 0.7, 0.3, shirt); torso.position.y = 0.9; a.add(torso);
    a.armL = box(0.2, 0.65, 0.22, shirt); a.armL.geometry.translate(0, -0.28, 0); a.armL.position.set(-0.38, 1.22, 0); a.add(a.armL);
    a.armR = box(0.2, 0.65, 0.22, shirt); a.armR.geometry.translate(0, -0.28, 0); a.armR.position.set(0.38, 1.22, 0); a.add(a.armR);
    a.legL = box(0.24, 0.6, 0.26, pants); a.legL.geometry.translate(0, -0.3, 0); a.legL.position.set(-0.15, 0.6, 0); a.add(a.legL);
    a.legR = box(0.24, 0.6, 0.26, pants); a.legR.geometry.translate(0, -0.3, 0); a.legR.position.set(0.15, 0.6, 0); a.add(a.legR);
    // held item in right hand
    a.item = new THREE.Group(); a.item.position.set(0, -0.62, -0.1); a.armR.add(a.item);
    a.sword = new THREE.Group();
    var blade = box(0.12, 1.15, 0.22, '#7ff0ff', true); blade.position.y = -0.62;
    var guard = box(0.42, 0.1, 0.24, '#ffd23a'); guard.position.y = -0.05;
    var grip = box(0.1, 0.26, 0.12, '#6b4423'); grip.position.y = 0.1;
    a.sword.add(blade); a.sword.add(guard); a.sword.add(grip); a.sword.rotation.x = -Math.PI / 2.6; a.sword.rotation.z = -0.55;
    a.item.add(a.sword);
    a.wand = new THREE.Group();
    var ws = box(0.07, 0.6, 0.07, '#5b3fd6'); ws.position.y = -0.3;
    var wt = box(0.15, 0.15, 0.15, '#ffe14a', true); wt.position.y = -0.65;
    a.wand.add(ws); a.wand.add(wt); a.wand.rotation.x = -Math.PI / 2.2; a.item.add(a.wand);
    a.launcher = new THREE.Group();
    var tube = box(0.24, 0.24, 0.9, '#3f7f3f'); tube.position.set(0, 0.05, -0.3);
    var tipr = box(0.28, 0.28, 0.12, '#ff5a3a', true); tipr.position.set(0, 0.05, -0.78);
    a.launcher.add(tube); a.launcher.add(tipr); a.item.add(a.launcher);
    a.block = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshLambertMaterial({ map: G.matSolid.map }));
    a.block.position.set(0, -0.55, -0.15); a.item.add(a.block);
    // wings
    a.wings = new THREE.Group();
    [-1, 1].forEach(function (sd) {
      var w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.05), new THREE.MeshBasicMaterial({ color: '#b8f4ff', transparent: true, opacity: 0.8 }));
      w.position.set(sd * 0.65, 1.15, 0.2); w.rotation.z = sd * 0.3; w.userData.sd = sd; a.wings.add(w);
    });
    a.add(a.wings);
    a.visible = false; scene.add(a); G.avatar = a; G.walkT = 0; G.avatarSel = -1;
  }
  function buildTank() {
    var t = new THREE.Group();
    var hull = box(2.2, 0.7, 3.0, '#2f6b3a'); hull.position.y = 0.75; t.add(hull);
    var trim = box(2.3, 0.15, 3.1, '#39d0d8', true); trim.position.y = 1.12; t.add(trim);
    [-1, 1].forEach(function (sd) { var tr = box(0.5, 0.7, 3.3, '#2a2a2a'); tr.position.set(sd * 1.3, 0.35, 0); t.add(tr);
      for (var k = -1; k <= 1; k++) { var wheel = box(0.54, 0.4, 0.5, '#555555'); wheel.position.set(sd * 1.3, 0.3, k * 1.1); t.add(wheel); } });
    t.turret = new THREE.Group(); t.turret.position.y = 1.2; t.add(t.turret);
    var tur = box(1.4, 0.6, 1.5, '#3d8a4a'); tur.position.y = 0.3; t.turret.add(tur);
    var hatch = box(0.6, 0.15, 0.6, '#39d0d8', true); hatch.position.y = 0.66; t.turret.add(hatch);
    t.barrel = new THREE.Group(); t.barrel.position.set(0, 0.35, -0.6); t.turret.add(t.barrel);
    var bar = box(0.28, 0.28, 2.2, '#444a55'); bar.position.z = -1.1; t.barrel.add(bar);
    var muz = box(0.4, 0.4, 0.3, '#222222'); muz.position.z = -2.2; t.barrel.add(muz);
    t.visible = false; scene.add(t); G.tankMesh = t;
  }
  function toggleTank(v) {
    if (!G || G.paused) return G && G.tank;
    G.tank = v == null ? !G.tank : !!v;
    if (G.tank) { G.prevThird = G.third; G.third = true; }
    else if (G.prevThird != null) { G.third = G.prevThird; G.prevThird = null; }
    G.tankMesh.visible = G.tank;
    UI.tankBtn.classList.toggle('on', G.tank);
    UI.root.classList.toggle('b3-tankmode', G.tank);
    snd('good'); notify(G.tank ? '🛡️ Tank mode! Break / Place fires the cannon 💥' : 'Hopped out of the tank!');
    return G.tank;
  }
  function toggleView(v) {
    if (!G) return G && G.third;
    G.third = v == null ? !G.third : !!v;
    UI.viewBtn.classList.toggle('on', G.third);
    notify(G.third ? '🎥 Third-person view' : '🎥 First-person view');
    return G.third;
  }
  function updateCameraView(dt) {
    var p = G.player;
    var hx = p.x, hy = p.y + EYE, hz = p.z;
    if (!G.third) { camera.position.set(hx, hy, hz); G.camDist = 0; return; }
    var d = lookVec();
    var back = G.tank ? 8 : 5.5, up = G.tank ? 1.6 : 0.9;
    var minD = G.tank ? 4.6 : 2.6;
    function camBlocked(s, lift) {
      var cx = hx - d[0] * s, cy = hy - d[1] * s + up * (s / back) + lift, cz = hz - d[2] * s;
      return solid(getB(Math.floor(cx), Math.floor(cy), Math.floor(cz))) || solid(getB(Math.floor(cx), Math.floor(cy + 0.3), Math.floor(cz)));
    }
    function camReach(lift) {
      for (var s = 0.4; s <= back; s += 0.25) if (camBlocked(s, lift)) return Math.max(0.6, s - 0.35);
      return back;
    }
    var dist = back, lift = 0, best = -1, bestLift = 0;
    for (var L = 0; L <= 5; L += 0.5) {
      var reach = camReach(L);
      if (reach >= back - 0.01) { dist = back; lift = L; best = back; break; }
      if (reach > best) { best = reach; bestLift = L; }
    }
    if (best < back - 0.01) { dist = Math.max(best, Math.min(minD, best)); lift = bestLift; if (best < minD) dist = best; }
    G.camDist = dist;
    camera.position.set(hx - d[0] * dist, hy - d[1] * dist + up * (dist / back) + lift, hz - d[2] * dist);
    if (lift > 0.01) camera.lookAt(hx + d[0] * 12, hy + d[1] * 12, hz + d[2] * 12);
  }
  function updateAvatar(dt) {
    var p = G.player, a = G.avatar, t = G.tankMesh;
    if (!a || !t) return;
    a.visible = !!G.third && !G.tank;
    t.visible = !!G.tank;
    var moving = Math.hypot(p.vx, p.vz) > 0.5;
    if (moving) G.walkT += dt * 10;
    var sw = 0; if (G.swingT > 0) sw = Math.sin((1 - Math.max(0, G.swingT) / 0.25) * Math.PI);
    if (a.visible) {
      a.position.set(p.x, p.y, p.z); a.rotation.y = p.yaw;
      var amp = moving ? 0.7 : 0;
      a.legL.rotation.x = Math.sin(G.walkT) * amp; a.legR.rotation.x = -Math.sin(G.walkT) * amp;
      a.armL.rotation.x = -Math.sin(G.walkT) * amp;
      a.armR.rotation.x = Math.sin(G.walkT) * amp * 0.5 - sw * 1.6;
      a.armR.rotation.x -= 0.6; // hold item forward a bit
      a.wings.visible = !!p.fly;
      if (p.fly) a.wings.children.forEach(function (w) { w.rotation.y = Math.sin(G.time2 = (G.time2 || 0) + dt * 0.5) * 0.4 * w.userData.sd; });
      var id = HOTBAR[G.sel];
      a.sword.visible = id === SWORD; a.wand.visible = id === WAND; a.launcher.visible = id === ROCKET;
      a.block.visible = !(id === SWORD || id === WAND || id === ROCKET);
      if (a.block.visible && G.avatarSel !== id) {
        G.avatarSel = id;
        var tile = faceTiles(id)[2], tt = TILE[tile], uv = a.block.geometry.getAttribute('uv');
        var u0 = tt[0] / 128, u1 = (tt[0] + 16) / 128, v1 = 1 - tt[1] / 64, v0 = 1 - (tt[1] + 16) / 64;
        for (var f = 0; f < 6; f++) { uv.setXY(f * 4, u0, v1); uv.setXY(f * 4 + 1, u1, v1); uv.setXY(f * 4 + 2, u0, v0); uv.setXY(f * 4 + 3, u1, v0); }
        uv.needsUpdate = true;
      }
    }
    if (t.visible) {
      t.position.set(p.x, p.y, p.z);
      t.rotation.y = p.yaw;
      t.turret.rotation.y = 0;
      t.barrel.rotation.x = -p.pitch;
      t.barrel.position.z = -0.6 + (G.recoil > 0 ? G.recoil * 1.2 : 0);
    }
    if (G.held) G.held.visible = !G.third && !G.tank;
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
      G = { world: genWorld(), edits: {}, chunks: {}, parts: [], fuses: [], inv: {}, sel: 1, paused: false, shake: 0, btnUp: false, btnDown: false, rewards: 0, bolts: [], rockets: [], pops: [], third: false, tank: false, kingRespawn: 0, recoil: 0 };
      var sv = loadSave(), sp = spawnPoint();
      if (sv && sv.v === 2 && Array.isArray(sv.e)) for (var i = 0; i + 1 < sv.e.length; i += 2) { var k = sv.e[i]; if (k >= 0 && k < G.world.length) { G.world[k] = sv.e[i + 1]; G.edits[k] = sv.e[i + 1]; } }
      G.player = { x: sp.x, y: sp.y, z: sp.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: -0.08, fly: false, onGround: false };
      if (sv && sv.v === 2 && Array.isArray(sv.p)) { var q = sv.p; G.player.x = q[0]; G.player.y = q[1]; G.player.z = q[2]; G.player.yaw = q[3] || 0; G.player.pitch = q[4] || 0; G.inv = sv.inv || {}; G.sel = sv.sel | 0; }
      buildUI(root);
      root.classList.toggle('b3-touch', !!touch);
      try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
      catch (e) { fallback(root, 'This browser could not start 3D graphics (WebGL). Try Block Quest 2D!'); return; }
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.75));
      renderer.domElement.className = 'b3-canvas';
      root.insertBefore(renderer.domElement, root.firstChild);
      setupScene(); rebuildAll(); buildSky(); spawnSlimes(); buildHeld(); buildAvatar(); buildTank(); resize();
      if (global.visualViewport) global.visualViewport.addEventListener('resize', resize);
      global.addEventListener('orientationchange', resizeSoon);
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
    if (global.visualViewport) global.visualViewport.removeEventListener('resize', resize);
    global.removeEventListener('orientationchange', resizeSoon);
    document.removeEventListener('visibilitychange', onVis);
    global.removeEventListener('pagehide', onLeave);
    global.removeEventListener('pointermove', onPointerMove);
    global.removeEventListener('pointerup', onPointerUp);
    global.removeEventListener('pointercancel', onPointerUp);
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    if (renderer) { try { renderer.dispose(); } catch (e) {} renderer = null; }
    scene = null; G = null; keys = {}; stick.id = null; look.id = null; drag = null;
    if (UI && UI.root && global.KidsFS) KidsFS.exit(UI.root);
    if (UI && UI.fsBtn && global.KidsFS) KidsFS.unbindButton(UI.fsBtn);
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
      step: function (dt, n) { for (var i = 0; i < (n || 1); i++) { if (!G.paused) { updatePlayer(dt); updateFuses(dt); updateRings(dt); updateSlimes(dt); updateCombat(dt); } updateParts(dt); } camera.rotation.set(G.player.pitch, G.player.yaw, 0); updateCameraView(dt); updateAvatar(dt); },
      tickClock: function (s) { if (global.PlayClock && PlayClock.tick(s)) showLock(); },
      select: function (i) { G.sel = i; renderHotbar(); },
      toggleTank: function (v) { return toggleTank(v); },
      toggleView: function (v) { return toggleView(v); },
      slimes: function () { return G.slimes; },
      fireRocket: fireRocket, fireShell: fireShell, brainStrike: brainStrike, hitMob: hitMob, mobInFront: mobInFront,
      view: function () { return { third: !!G.third, tank: !!G.tank, avatar: !!(G.avatar && G.avatar.visible), tankVisible: !!(G.tankMesh && G.tankMesh.visible), held: !!(G.held && G.held.visible), rockets: G.rockets.length, camDist: G.camDist, kingRespawn: G.kingRespawn }; },
      frames: function () { return G ? G.frames || 0 : 0; },
      save: saveNow, heightAt: heightAt
    }
  };
})(window);

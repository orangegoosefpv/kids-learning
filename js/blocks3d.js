/* Block Quest 3D (Beta) — lean first-person voxel prototype. Separate from 2D Block Quest (own saves). */
(function (global) {
  'use strict';
  var SX = 80, SY = 192, SZ = 80, CS = 16, SEA = 9;
  var AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, WOOD = 4, LEAVES = 5, PLANKS = 6, WATER = 7, SAND = 8, GOLD = 9, DIAMOND = 10, RAINBOW = 11, CLOUD = 12, TNT = 13, VAULT = 14, SNOW = 15, ICE = 16, SANDSTONE = 17, CACTUS = 18, FLOWER = 19, BRICK = 20, GLASS = 21, LANTERN = 22, JUMPPAD = 23, CRYSTAL = 24, WAND = 25, PINE = 26, SWORD = 27, ROCKET = 28, MOONROCK = 29, MARSROCK = 30, ALIENROCK = 31, RINGROCK = 32, MOONCRYSTAL = 33;
  var NAMES = ['', 'Grass', 'Dirt', 'Stone', 'Wood', 'Leaves', 'Planks', 'Water', 'Sand', 'Gold Ore', 'Diamond Ore', 'Rainbow', 'Cloud', 'Mega TNT', 'Brain Vault', 'Snow', 'Ice', 'Sandstone', 'Cactus', 'Flower', 'Brick', 'Glass', 'Glow Lantern', 'Jump Pad', 'Rainbow Crystal', 'Lightning Wand', 'Pine', 'Diamond Sword', 'Rocket Launcher', 'Moonstone', 'Mars Rock', 'Alien Crystal Rock', 'Ring Stone', 'Moon Crystal'];
  var HOTBAR = [SWORD, WAND, ROCKET, GRASS, STONE, WOOD, BRICK, GLASS, RAINBOW, LANTERN, JUMPPAD, TNT];
  var THREE_SRC = ['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js', 'https://unpkg.com/three@0.160.0/build/three.min.js'];
  var opts = {}, G = null, UI = null, renderer = null, scene = null, camera = null, raf = 0, running = false, threeLoading = null;
  var sunBallRef = null;
  var keys = {}, touch = false, stick = { id: null, x: 0, y: 0, cx: 0, cy: 0 }, look = { id: null, x: 0, y: 0 }, drag = null, lastSpace = 0;

  function idx(x, y, z) { return (y * SZ + z) * SX + x; }
  function inW(x, y, z) { return x >= 0 && z >= 0 && x < SX && z < SZ && y >= 0 && y < SY; }
  function getB(x, y, z) { if (!inW(x, y, z)) return y < 0 ? STONE : AIR; return G.world[idx(x, y, z)]; }
  function solid(id) { return id !== AIR && id !== WATER && id !== FLOWER; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function saveKey() { return 'kidsLearningLab_bq3d_v3_' + (opts.saveKey || 'guest_0'); } // v2 = 80x40x80 world; old v1 saves are left untouched and simply not loaded
  function hash(x, z, s) { var n = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
  function noise(x, z, s) {
    var xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    var a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  /* ---------- audio ---------- */
  var AC = null;

  /* ---------- BQ3D-9: CC0 textures + CC0 sound effects ---------- */
  var CC0_TILES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 16, 17, 18, 19, 21, 22, 27];
  var cc0Tex = { loaded: 0, failed: 0, done: false };
  function loadCC0Textures() {
    if (!atlasCanvas || !atlasTex) return;
    var left = CC0_TILES.length;
    CC0_TILES.forEach(function (n) {
      var img = new Image();
      img.onload = function () {
        try {
          var c = atlasCanvas.getContext('2d'), tt = TILE[n];
          c.clearRect(tt[0], tt[1], 64, 64);
          c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
          c.drawImage(img, tt[0], tt[1], 64, 64);
          atlasTex.needsUpdate = true; cc0Tex.loaded++;
        } catch (e) { cc0Tex.failed++; }
        if (--left === 0) cc0Tex.done = true;
      };
      img.onerror = function () { cc0Tex.failed++; if (--left === 0) cc0Tex.done = true; };
      img.src = 'assets/bq3d/textures/tile' + (n < 10 ? '0' : '') + n + '.png';
    });
  }
  var SFX_KINDS = ['break', 'place', 'swoosh', 'zap', 'rocket', 'boom', 'hit', 'treasure', 'jump', 'fanfare', 'chime', 'boing', 'good'];
  var sfxBuf = {}, sfxState = { loaded: 0, failed: 0, played: 0, fallback: 0 }, sfxGain = null, sfxLoading = false;
  function loadCC0Sfx() {
    if (sfxLoading) return; sfxLoading = true;
    try { AC = AC || new (global.AudioContext || global.webkitAudioContext)(); } catch (e) { return; }
    if (!AC) return;
    if (!sfxGain) { sfxGain = AC.createGain(); sfxGain.gain.value = 0.8; sfxGain.connect(AC.destination); }
    SFX_KINDS.forEach(function (k) {
      fetch('assets/bq3d/sfx/' + k + '.mp3').then(function (r) { if (!r.ok) throw new Error('sfx ' + r.status); return r.arrayBuffer(); })
        .then(function (ab) { return new Promise(function (res, rej) { var pr = AC.decodeAudioData(ab, res, rej); if (pr && pr.then) pr.then(res, rej); }); })
        .then(function (buf) { sfxBuf[k] = buf; sfxState.loaded++; })
        .catch(function () { sfxState.failed++; });
    });
  }
  function unlockAudio() {
    try {
      AC = AC || new (global.AudioContext || global.webkitAudioContext)();
      if (AC && AC.state === 'suspended' && AC.resume) AC.resume().catch(function () {});
      loadCC0Sfx();
    } catch (e) {}
  }
  function playCC0(kind) {
    var buf = sfxBuf[kind];
    if (!buf || !AC) return false;
    try {
      var src = AC.createBufferSource(); src.buffer = buf;
      var g = AC.createGain(); g.gain.value = 0.9;
      src.connect(g); g.connect(sfxGain || AC.destination);
      src.start(0); sfxState.played++;
      return true;
    } catch (e) { return false; }
  }
  function snd(kind) {
    try {
      if (G && G.muted) return;
      AC = AC || new (global.AudioContext || global.webkitAudioContext)();
      if (playCC0(kind)) return;
      sfxState.fallback++;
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
      } else if (kind === 'fanfare' || kind === 'treasure') {
        [523, 659, 784, 1046].forEach(function (f, i) {
          var o2 = AC.createOscillator(), g2 = AC.createGain(), t2 = t + i * 0.11;
          o2.type = 'triangle'; o2.frequency.setValueAtTime(f, t2);
          g2.gain.setValueAtTime(0.0001, t2); g2.gain.exponentialRampToValueAtTime(0.22, t2 + 0.02); g2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.35);
          o2.connect(g2); g2.connect(AC.destination); o2.start(t2); o2.stop(t2 + 0.4);
        });
        o.type = 'sine'; g.gain.setValueAtTime(0.0001, t);
      } else if (kind === 'swoosh') {
        o.type = 'triangle'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(250, t + 0.16);
        g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      } else {
        o.type = 'square'; o.frequency.setValueAtTime(kind === 'place' ? 300 : 180, t);
        g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      }
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.75);
    } catch (e) {}
  }

  /* ---------- texture atlas (16x16 pixel art tiles, 4x4 grid) ---------- */
  var TILE = {}, atlasCanvas = null, atlasTex = null;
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
    tile(28, '#c9ced8', function (x, y) { var d = Math.hypot(x - 5, y - 6); return d < 2.6 ? '#9aa1ad' : (Math.hypot(x - 11, y - 11) < 1.8 ? '#a6adb8' : (hash(x, y, 29) > 0.9 ? '#eef1f6' : null)); });
    tile(29, '#c0532c', function (x, y) { return y % 5 === 0 ? '#9c3d1e' : (hash(x, y, 30) > 0.88 ? '#e0804a' : null); });
    tile(30, '#7b3fc4', function (x, y) { return ((x * 3 + y * 5) % 11 === 0) ? '#3fe0c0' : (hash(x, y, 31) > 0.86 ? '#a866e8' : null); });
    tile(31, '#f2d27a', function (x, y) { return y % 4 === 1 ? '#fff0b8' : (y % 4 === 3 ? '#d9b25a' : null); });
    // BQ3D-9: upscale procedural atlas 4x (nearest) so CC0 64x64 tiles can be drawn in crisply
    var big = document.createElement('canvas'); big.width = 512; big.height = 256;
    var bc = big.getContext('2d'); bc.imageSmoothingEnabled = false; bc.drawImage(cv, 0, 0, 512, 256);
    cv = big;
    for (var tn in TILE) TILE[tn] = [TILE[tn][0] * 4, TILE[tn][1] * 4];
    atlasCanvas = cv;
    var tex = new THREE.CanvasTexture(cv);
    atlasTex = tex;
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
      case MOONROCK: case MOONCRYSTAL: return [28, 28, 28];
      case MARSROCK: return [29, 29, 29];
      case ALIENROCK: return [30, 30, 30];
      case RINGROCK: return [31, 31, 31];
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
  function spawnPoint() { return { x: 8.5, y: fortY19() + 1, z: 14.5 }; }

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
        var u0 = tt[0] / 512 + 0.0005, v1 = 1 - tt[1] / 256 - 0.0005, u1 = (tt[0] + 64) / 512 - 0.0005, v0 = 1 - (tt[1] + 64) / 256 + 0.0005;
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
    if (record !== false) { G.edits[idx(x, y, z)] = id; G.dirty = true; noteEdit(idx(x, y, z), id); }
    rebuildAround(x, z);
  }

  /* ---------- save ---------- */
  function saveNow() {
    if (!G) return;
    if (G.world15) { saveWorld15(); rpgSave(); G.dirty = false; return; }
    try {
      var p = G.player;
      localStorage.setItem(saveKey(), JSON.stringify({ e: editKeyList(), v: 3, p: [p.x, p.y, p.z, p.yaw, p.pitch, p.fly ? 1 : 0], inv: G.inv, sel: G.sel, stars: G.starsN || 0 }));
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
          var cid = getB(x, y, z); if (solid(cid) && !isGround19(x, y, z, cid)) return true;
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
    var sprint = stick.id != null && stick.y < -0.92 && Math.abs(stick.x) < 0.45 ? 1.35 : 1;
    var len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
    var sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    // forward = (-sin yaw, -cos yaw) in three.js camera convention
    var wx = (-sy * f + cy * s), wz = (-cy * f - sy * s);
    var inWater = getB(Math.floor(p.x), Math.floor(p.y + 0.4), Math.floor(p.z)) === WATER;
    if (p.fly) {
      var sp = (G.boost > 0 ? 15 : 7.5) * (G.tank ? 1.3 : 1) * (boostOn() ? 1.45 : 1), k = Math.min(1, dt * 8);
      p.vx += (wx * sp - p.vx) * k; p.vz += (wz * sp - p.vz) * k;
      var up = (keys[' '] || G.btnUp ? 1 : 0) - (keys.shift || keys.c || G.btnDown ? 1 : 0);
      p.vy += (up * (up > 0 && p.y > 32 ? 20 : up > 0 && p.y > 20 ? 12 : 7) - p.vy) * k;
    } else {
      var sp2 = (inWater ? 3 : (G.tank ? 7.5 : 4.6)) * sprint, k2 = Math.min(1, dt * (p.onGround ? 14 : 5));
      p.vx += (wx * sp2 - p.vx) * k2; p.vz += (wz * sp2 - p.vz) * k2;
      var lowG = p.y >= 42;
      p.vy -= (inWater ? 8 : lowG ? 10.5 : 24) * dt; if (p.vy < (lowG ? -12 : -30)) p.vy = lowG ? -12 : -30;
      if (inWater && p.vy < -3) p.vy = -3;
      if ((keys[' '] || G.btnUp) && (p.onGround || inWater)) { p.vy = inWater ? 4.5 : p.y >= 42 ? 9.2 : 8.2; if (!G.jumpSndT || performance.now() - G.jumpSndT > 250) { G.jumpSndT = performance.now(); snd('jump'); } }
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
    if (p.y > SY + 16) { p.y = SY + 16; p.vy = Math.min(p.vy, 0); }
    if (p.y < -5) { var sp3 = spawnPoint(); p.x = sp3.x; p.y = sp3.y; p.z = sp3.z; p.vy = 0; }
    snapGround19();
  }

  /* ---------- targeting ---------- */
  // distance along ray (origin o, dir d) to where it enters block h (0 if origin is inside)
  function rayBoxEntry(ox, oy, oz, dx, dy, dz, h) {
    var t0 = -Infinity, t1 = Infinity, o = [ox, oy, oz], d = [dx, dy, dz], m = [h.x, h.y, h.z];
    for (var i = 0; i < 3; i++) {
      if (!d[i]) { if (o[i] < m[i] || o[i] > m[i] + 1) return 0; continue; }
      var a = (m[i] - o[i]) / d[i], b = (m[i] + 1 - o[i]) / d[i];
      t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    }
    if (t1 < t0) return 0;
    return Math.max(0, t0);
  }
  function raycastEye(maxD) { return raycastCore(maxD, false); }
  function raycast(maxD) { return raycastCore(maxD, !!(G && G.third && camera)); }
  function raycastCore(maxD, fromCam) {
    var p = G.player, cp = Math.cos(p.pitch);
    var dx = -Math.sin(p.yaw) * cp, dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * cp;
    var ox = p.x, oy = p.y + EYE, oz = p.z;
    if (fromCam) {
      // cast from the 3rd-person camera through the crosshair toward the eye-ray aim point
      var ex = ox, ey = oy, ez = oz;
      ox = camera.position.x; oy = camera.position.y; oz = camera.position.z;
      var fx = ex + dx * maxD, fy = ey + dy * maxD, fz = ez + dz * maxD;
      var hitE = raycastCore(maxD, false);
      if (hitE) {
        // exact point where the eye ray enters the hit block, nudged just inside it
        var tt = rayBoxEntry(ex, ey, ez, dx, dy, dz, hitE);
        tt += 0.02;
        fx = ex + dx * tt; fy = ey + dy * tt; fz = ez + dz * tt;
      }
      var vx = fx - ox, vy = fy - oy, vz = fz - oz, vl = Math.hypot(vx, vy, vz) || 1;
      dx = vx / vl; dy = vy / vl; dz = vz / vl;
      maxD = vl + 1.5;
    }
    var x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    var sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    var tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
    var tmx = dx ? (sx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity, tmy = dy ? (sy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity, tmz = dz ? (sz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
    var px = x, py = y, pz = z;
    for (var i = 0; i < 64; i++) {
      var id = inW(x, y, z) ? getB(x, y, z) : AIR;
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
  function addInv(id, n) { G.inv[id] = (G.inv[id] || 0) + n; if (RPG && G.bagLoaded15) rpgSave(); renderHotbar(); }
  /* BQ3D-8: hold-to-autofire + drag-to-aim on the primary touch button */
  var fire8 = { id: null, x: 0, y: 0, t: 0 }, lastJumpTap = 0, jumpPid = null;
  function fireCadence() {
    if (!G) return 0.3;
    var sel = HOTBAR[G.sel];
    if (sel === BOW) return 0.7;
    if (G.tank || sel === SWORD || sel === WAND || sel === ROCKET) return 0.26;
    return 0.3 * (RPG ? (sel === WOOD ? rpgSpeed('axe') : rpgSpeed('pick')) : 1);
  }
  function startFire(e) {
    if (!G || G.paused) return;
    fire8.id = e.pointerId; fire8.x = e.clientX; fire8.y = e.clientY; fire8.t = 0;
    try { e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId); } catch (err) {}
    fire8.bow = isBow22();
    if (fire8.bow) beginBow22('button', e.pointerId);
    else { breakBlock(); G.shots8 = (G.shots8 || 0) + 1; }
    if (UI.btns) UI.btns.querySelector('.b3-break').classList.add('held');
  }
  function moveFire(e) {
    if (fire8.id == null || e.pointerId !== fire8.id || !G || G.paused) return;
    turn(e.clientX - fire8.x, e.clientY - fire8.y); fire8.x = e.clientX; fire8.y = e.clientY;
  }
  function endFire(e) {
    if (fire8.id == null || (e && e.pointerId !== fire8.id)) return;
    fire8.id = null;
    if (bowDraw22 && bowDraw22.kind === 'button') finishBow22(!!e && e.type !== 'pointercancel');
    if (UI && UI.btns) UI.btns.querySelector('.b3-break').classList.remove('held');
  }
  function updateFire8(dt) {
    if (fire8.id == null || !G || G.paused) return;
    if (isBow22() || fire8.bow) return;
    fire8.t += dt;
    var c = fireCadence();
    while (fire8.t >= c) { fire8.t -= c; breakBlock(); G.shots8 = (G.shots8 || 0) + 1; }
    updateFireLabel();
  }
  function updateFireLabel() {
    if (!UI || !UI.btns || !G) return;
    var b = UI.btns.querySelector('.b3-break'); if (!b) return;
    var sel = HOTBAR[G.sel], ic = '⛏️', tx = 'Mine';
    if (G.tank) { ic = '💥'; tx = 'Fire'; }
    else if (sel === BOW) { ic = '🏹'; tx = 'Shoot'; }
    else if (sel === SWORD || sel === BSWORD) { ic = '⚔️'; tx = 'Attack'; }
    else if (sel === WAND || sel === ROCKET) { ic = sel === WAND ? '⚡' : '🚀'; tx = 'Fire'; }
    else if (sel === AXE21) { ic = '🪓'; tx = 'Chop'; }
    else if (sel === PICK21) { ic = '⛏️'; tx = 'Remove'; }
    else if (sel === FOOD) { ic = '🍞'; tx = 'Eat'; }
    else if (tabOf21(sel).id === 'blocks') { ic = '🧱'; tx = 'Build'; }
    var key = ic + tx;
    if (b.dataset.k !== key) { b.dataset.k = key; b.innerHTML = ic + '<span>' + tx + '</span>'; }
    var pb = UI.btns.querySelector('.b3-place');
    if (pb) { var pk = G.tank ? 'exit' : 'build'; if (pb.dataset.k !== pk) { pb.dataset.k = pk; pb.innerHTML = G.tank ? '🚪<span>Exit</span>' : '🧱<span>Build</span>'; } }
    UI.btns.classList.toggle('tank', !!G.tank);
  }

  function foeInFront21Safe() { return foeInFront19(); }
  function breakBlock() {
    if (!G || G.paused) return;
    if (G.tank) { fireShell(); return; }
    if (HOTBAR[G.sel] === FOOD || tabOf21(HOTBAR[G.sel]).id === 'blocks') { placeBlock(); return; }
    var sel = HOTBAR[G.sel];
    if (sel === WAND) { fireWand(); return; }
    if (sel === ROCKET) { fireRocket(); return; }
    if (sel === BOW) { shootBow19(); return; }
    if (swordHit19()) return;
    var mob = mobInFront(sel === SWORD ? 6 : 5.5, sel === SWORD ? 0.35 : 0.5);
    if (mob) { hitMob(mob, sel === SWORD ? 5 : 2); swing(); if (sel === SWORD) snd('swoosh'); return; }
    var ch = chestInFront(); if (ch) { if (l2kid() && inWild21(ch.x, ch.z)) l2wildLock(ch); else openChest(ch); swing(); return; }
    if (petAnimalNear()) { swing(); return; }
    swing();
    var t = raycast(6); if (!t) return;
    var tree = (t.id === WOOD || t.id === LEAVES || t.id === PINE) && !placedEdit19(t.x, t.y, t.z) ? findTree19(t.x, t.y, t.z) : null;
    if (tree) { chopTree19(tree); return; }
    if (!placedEdit19(t.x, t.y, t.z)) { notify(isGround19(t.x, t.y, t.z, t.id) ? '🌱 No digging! You can build on the ground.' : '🪓 Only blocks you placed can be removed.'); return; }
    if (t.id === TNT) { explode(t.x, t.y, t.z); return; }
    if (t.id === VAULT) { openVault(t); return; }
    setB(t.x, t.y, t.z, AIR);
    addInv(t.id === GRASS ? DIRT : t.id, 1);
    if (RPG) {
      if (t.id === WOOD || t.id === PINE) { addXp('wood', 12); questEvent('wood'); }
      else if ([STONE, GOLD, DIAMOND, CRYSTAL, MOONROCK, MARSROCK, ALIENROCK, RINGROCK, MOONCRYSTAL, SANDSTONE].indexOf(t.id) >= 0) { addXp('mining', 10); if (t.id === STONE) questEvent('stone'); }
    }
    burst(t.x, t.y, t.z, BLOCK_COL[t.id] || '#999', 6, 3); snd('break'); swing();
  }
  function swing() { if (G) G.swingT = 0.25; }
  function placeBlock() {
    if (!G || G.paused) return;
    if (HOTBAR[G.sel] === FOOD) { if (G.inv[FOOD] > 0) { G.inv[FOOD]--; G.hp = Math.min(maxHp(), G.hp + 3); renderHotbar(); snd('good'); notify('🍞 Yum! +3 ❤️'); } else notify('No bread. Buy some at the General Store!'); return; }
    if (G.tank) { fireShell(); return; }
    var id = HOTBAR[G.sel];
    if (id === SWORD || id === BSWORD || id === BOW || id === AXE21 || id === PICK21) return;
    if (id === WAND) { fireWand(); return; }
    if (id === ROCKET) { fireRocket(); return; }
    var t = raycast(6); if (!t) return;
    var x = t.px, y = t.py, z = t.pz;
    if (!inW(x, y, z)) return;
    var cur = getB(x, y, z); if (cur !== AIR && cur !== WATER) return;
    // don't place inside the player
    var p = G.player;
    if (solid(id) && x + 1 > p.x - PW && x < p.x + PW && z + 1 > p.z - PW && z < p.z + PW && y + 1 > p.y && y < p.y + PH) return;
    setB(x, y, z, id); snd('place'); swing(); if (RPG) addXp('build', 4);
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
      if (!placedEdit19(bx, by, bz)) continue;
      if (id === TNT && !(dx === 0 && dy === 0 && dz === 0)) { G.fuses.push({ x: bx, y: by, z: bz, t: 0.25 }); continue; }
      if (id === VAULT) { addInv(RAINBOW, 2); }
      setB(bx, by, bz, AIR);
      if (Math.random() < 0.35) burst(bx, by, bz, BLOCK_COL[id] || '#999', 2, 6);
    }
    G.dirty = true;
    burst(x, y, z, '#ffb13a', 18, 9); snd('boom');
    allMobs().slice().forEach(function (m) { if (Math.hypot(m.x - x - 0.5, m.y + m.size * 0.4 - y - 0.5, m.z - z - 0.5) < 5.5 + m.size * 0.5) hitMob(m, 12); });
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

  if (global.KidsLearn) {
    KidsLearn.onReplace('3d:data-lq', function () { if (G && soloQ) { soloQ.q = BlocksGame.quizQuestion(opts.grade, !!opts.adult); soloQ.wrong = ''; renderLock(); } });
    KidsLearn.onReplace('3d:data-tq', function () { if (G && teamQ && !teamQ.done) { teamQ.q = quizQ(); teamQ.wrong = ''; renderTeam(); } });
    KidsLearn.onReplace('3d:data-vq', function () { if (G && G.vault) { G.vault.q = quizQ(); renderVault(''); } });
  }
  /* ---------- PlayClock lock (same 3-question unlock quiz as Block Quest) ---------- */
  var soloQ = null;
  var sharedCarry = null; // remaining shared break time carried across host changes
  function mpShared() { return !!(MP && mpCount() >= 2); }
  function sharedLeft() {
    if (!MP) return TEAM_TIME;
    if (MP.role === 'host') return MP.team ? MP.team.left : TEAM_TIME;
    return MP.teamLeft == null ? TEAM_TIME : MP.teamLeft;
  }
  function locked() { return false; }
  function lockShown() { return false; }
  function showLock() { return;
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


  /* ---------- BQ3D-14: RuneScape-style beta (skills, gold, backpack, town, NPCs, quests, shop, bank) ---------- */
  var RPG = null, rpgNear = null, rpgBuilt = false, rpgNpcs = [], rpgPanel = null, rpgTalkBtn = null, rpgBtn = null, rpgToast = null;
  var TOWN = { x0: 22, x1: 36, z0: -14, z1: 2, y: 0 };
  var SKILLS = [['mining', '⛏️', 'Mining'], ['wood', '🪓', 'Woodcutting'], ['combat', '⚔️', 'Combat'], ['build', '🧱', 'Building']];
  var QUESTS = [
    { id: 'logs', npc: 'lumber', name: 'Chop 10 logs', kind: 'wood', need: 10, gold: 25, xp: ['wood', 60] },
    { id: 'stone', npc: 'miner', name: 'Mine 15 stone', kind: 'stone', need: 15, gold: 25, xp: ['mining', 60] },
    { id: 'zomb', npc: 'miner', name: 'Defeat 3 zombies', kind: 'zomb', need: 3, gold: 40, xp: ['combat', 80] },
    { id: 'moon', npc: 'lumber', name: 'Visit the Moon', kind: 'moon', need: 1, gold: 60, xp: ['build', 80] }
  ];
  var NPCS = [
    { id: 'lumber', name: '🪵 Woody the Lumberjack', x: 27.5, z: -7.5, quest: true, shirt: '#2f8f3a' },
    { id: 'miner', name: '⛏️ Molly the Miner', x: 31.5, z: -7.5, quest: true, shirt: '#8a5a2f' },
    { id: 'shop', name: '🛒 Sam the Shopkeeper', x: 27.5, z: -4.5, shirt: '#c0392b' },
    { id: 'bank', name: '🏦 Bella the Banker', x: 31.5, z: -4.5, shirt: '#2c3e90' }
  ];
  function rpgKey() { return 'kidsLearningLab_bq3d_rpg_v1_' + (opts.saveKey || 'guest_0'); }
  function rpgLoad() {
    var d = null; try { d = JSON.parse(localStorage.getItem(rpgKey()) || 'null'); } catch (e) {}
    d = d || {};
    RPG = { xp: Object.assign({ mining: 0, wood: 0, combat: 0, build: 0 }, d.xp || {}), gold: d.gold | 0, bank: d.bank || {}, quests: d.quests || {}, tools: Object.assign({ pick: 0, axe: 0, armor: 0 }, d.tools || {}), cnt: d.cnt || {} };
    if (G && G.world15) {
      var old = lsGet15(saveKey());
      if (d.inv && typeof d.inv === 'object') G.inv = Object.assign({}, d.inv);
      else if (old && old.inv && typeof old.inv === 'object') G.inv = Object.assign({}, old.inv);
      G.bagLoaded15 = true;
    }
    rpgBuilt = false;
  }
  function rpgSave() { if (!RPG) return; try { if (G && G.bagLoaded15) RPG.inv = G.inv; localStorage.setItem(rpgKey(), JSON.stringify(RPG)); } catch (e) {} }
  function xpFor(l) { var t = 0; for (var i = 1; i < l; i++) t += Math.floor(8 * i + 4 * Math.pow(i, 1.6)); return t; }
  function lvl(skill) { var x = RPG ? RPG.xp[skill] || 0 : 0, l = 1; while (l < 99 && xpFor(l + 1) <= x) l++; return l; }
  function totalLvl() { return SKILLS.reduce(function (s, k) { return s + lvl(k[0]); }, 0); }
  function addXp(skill, n) {
    if (!RPG) return;
    var before = lvl(skill); RPG.xp[skill] = (RPG.xp[skill] || 0) + n;
    var after = lvl(skill), nm = SKILLS.filter(function (k) { return k[0] === skill; })[0];
    if (after > before) {
      snd('good'); fireworks(G.player.x, G.player.y + 1, G.player.z, 5);
      rpgToastMsg('🎆 Level up! ' + nm[1] + ' ' + nm[2] + ' level ' + after + '!');
      if (MP) { var msg = myName() + ' reached ' + nm[2] + ' level ' + after + '!'; if (MP.role === 'host') mpBroadcast({ t: 'lvl', m: msg }); else mpSend({ t: 'lvl', m: msg }); }
    } else popup(G.player.x, G.player.y + 2.2, G.player.z, '+' + n + ' ' + nm[2] + ' XP', '#ffe14a');
    rpgSave();
  }
  function rpgToastMsg(t) { chat15(t); if (!rpgToast) return; rpgToast.textContent = t; rpgToast.classList.add('show'); clearTimeout(rpgToast._t); rpgToast._t = setTimeout(function () { rpgToast && rpgToast.classList.remove('show'); }, 3200); }
  function questProg(q) {
    var st = RPG.quests[q.id]; if (!st) return 0;
    if (q.kind === 'moon') return st.moon ? 1 : 0;
    return Math.min(q.need, Math.max(0, (RPG.cnt && RPG.cnt[q.kind] || 0) - (st.base || 0)));
  }
  function questEvent(kind, n) {
    if (!RPG) return;
    RPG.cnt = RPG.cnt || {}; RPG.cnt[kind] = (RPG.cnt[kind] || 0) + (n || 1);
  }
  function townGen(x0, z0, put) {
    if (x0 + CS <= TOWN.x0 - 3 || x0 > TOWN.x1 + 3 || z0 + CS <= TOWN.z0 - 3 || z0 > TOWN.z1 + 3) return;
    if (!TOWN.y) TOWN.y = Math.max(heightAt(29, -6), SEA + 1);
    var Y = TOWN.y;
    function P(x, y, z, id) { put(x, y, z, id); }
    for (var x = TOWN.x0 - 3; x <= TOWN.x1 + 3; x++) for (var z = TOWN.z0 - 3; z <= TOWN.z1 + 3; z++) {
      var inside = x >= TOWN.x0 && x <= TOWN.x1 && z >= TOWN.z0 && z <= TOWN.z1;
      P(x, Y, z, inside ? ((x === 29 || z === -6) ? PLANKS : GRASS) : GRASS);
      for (var y = Y + 1; y <= Y + 9; y++) P(x, y, z, AIR);
      for (var y2 = Y - 3; y2 < Y; y2++) P(x, y2, z, DIRT);
    }
    // path from spawn toward town
    for (var px = 10; px < TOWN.x0; px++) { var pz = Math.round(8 + (px - 10) * (-6 - 8) / (TOWN.x0 - 10)); P(px, heightAt(px, pz), pz, PLANKS); }
    function house(hx, hz, wall, roof) {
      for (var a = 0; a < 5; a++) for (var b = 0; b < 5; b++) {
        var edge = a === 0 || a === 4 || b === 0 || b === 4;
        P(hx + a, Y, hz + b, PLANKS);
        for (var h = 1; h <= 3; h++) P(hx + a, Y + h, hz + b, edge ? wall : AIR);
      }
      for (var r = 0; r < 3; r++) for (var a2 = r; a2 < 5 - r; a2++) for (var b2 = -1 + r; b2 < 6 - r; b2++) P(hx + a2, Y + 4 + r, hz + b2, roof);
      P(hx + 2, Y + 1, hz + 4, AIR); P(hx + 2, Y + 2, hz + 4, AIR);
      P(hx + 1, Y + 2, hz + 4, GLASS); P(hx + 3, Y + 2, hz + 4, GLASS);
    }
    house(23, -13, PLANKS, BRICK); house(31, -13, BRICK, PLANKS);
    house(23, 0 - 0, BRICK, BRICK);
    // fountain
    for (var fx = 28; fx <= 30; fx++) for (var fz = -7; fz <= -5; fz++) P(fx, Y, fz, STONE);
    P(29, Y, -6, WATER); P(29, Y + 1, -6, STONE); P(29, Y + 2, -6, WATER);
    [[22, -14], [36, -14], [22, 2], [36, 2]].forEach(function (c) { P(c[0], Y + 1, c[1], LANTERN); });
  }
  function buildNpcs() {
    if (rpgBuilt || !scene) return; rpgBuilt = true;
    if (!TOWN.y) TOWN.y = Math.max(heightAt(29, -6), SEA + 1);
    NPCS.forEach(function (n) {
      var a = makeRemoteAvatar();
      a.beacon.visible = false; a.children.forEach(function (c) { if (c.geometry && c.geometry.type === 'TorusGeometry') c.visible = false; });
      a.tank.visible = false; a.wings.visible = false;
      a.remove(a.tag); a.tag = makeNametag(n.name.replace(/^\S+\s/, '')); a.tag.position.y = 2.3; a.add(a.tag);
      if (n.quest) { a.mark = makeNametag('❗'); a.mark.position.y = 3.0; a.mark.scale.set(0.7, 0.7, 1); a.add(a.mark); }
      a.position.set(n.x, TOWN.y + 1, n.z); a.rotation.y = Math.PI;
      scene.add(a); rpgNpcs.push(a);
    });
  }
  function updateRpg(dt) {
    if (!G || !RPG) return;
    buildNpcs();
    var p = G.player, best = null, bd = 3.6;
    NPCS.forEach(function (n) { var d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd && Math.abs(p.y - (TOWN.y + 1)) < 4) { bd = d; best = n; } });
    rpgNear = best;
    var vil = villagerNear18();
    if (vil && (!best || Math.hypot(vil.x - p.x, vil.z - p.z) < bd)) rpgNear = { id: 'villager', vil: vil };
    var n19 = near19(); if (n19) rpgNear = n19;
    if (nearCamp21()) rpgNear = { id: 'camp21' };
    if (rpgTalkBtn) rpgTalkBtn.classList.toggle('show', !!rpgNear && !G.paused);
    var m = SPAWN_PLANETS[0];
    if (Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z) < m.r + 6) {
      QUESTS.forEach(function (q) { if (q.kind === 'moon' && RPG.quests[q.id] && !RPG.quests[q.id].moon) { RPG.quests[q.id].moon = 1; rpgSave(); notify('🌙 Moon visited! Go back to Woody to finish the quest.'); } });
    }
    rpgNpcs.forEach(function (a, i) { if (a.mark) a.mark.visible = NPCS[i].quest && QUESTS.some(function (q) { return q.npc === NPCS[i].id && (!RPG.quests[q.id] || !RPG.quests[q.id].done && questProg(q) < q.need); }); });
  }
  function rpgSpeed(kind) { if (!RPG) return 1; return kind === 'axe' ? (RPG.tools.axe ? 0.6 : 1) : (RPG.tools.pick ? 0.6 : 1); }
  function maxHp() { return 10 + (RPG && RPG.tools.armor ? 4 : 0); }
  function ensureRpgUI() {
    if (rpgPanel || !UI || !UI.root) return;
    rpgBtn = el('button', 'b3-icon b3-rpgbtn', '📜'); rpgBtn.type = 'button'; rpgBtn.title = 'Skills & Backpack'; UI.root.appendChild(rpgBtn);
    rpgBtn.addEventListener('click', function () { openRpg('skills'); });
    rpgTalkBtn = el('button', 'b3-talk', '💬 Talk'); rpgTalkBtn.type = 'button'; UI.root.appendChild(rpgTalkBtn);
    rpgTalkBtn.addEventListener('click', function () { if (rpgNear) { if (rpgNear.id === 'villager') openVillager18(rpgNear.vil); else if (rpgNear.id === 'camp21') openCamp21(); else if (rpgNear.id === 'store19' || rpgNear.id === 'fletch19') open19(rpgNear); else openRpg(rpgNear.id); } });
    rpgToast = el('div', 'b3-rpgtoast'); UI.root.appendChild(rpgToast);
    rpgPanel = el('div', 'b3-rpg'); UI.root.appendChild(rpgPanel);
    rpgPanel.addEventListener('click', rpgClick);
    if (UI.gear) { var gb = el('button', 'b3-icon', '📜 Skills & Backpack'); gb.type = 'button'; gb.addEventListener('click', function () { UI.menu.classList.remove('show'); openRpg('skills'); }); UI.gear.appendChild(gb); }
  }
  function openRpg(tab) { ensureRpgUI(); if (!RPG) rpgLoad(); rpgPanel.dataset.tab = tab; G.paused = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} rpgPanel.classList.add('show'); renderRpg(); }
  function closeRpg() { if (rpgPanel) rpgPanel.classList.remove('show'); if (G && !(UI.team && UI.team.classList.contains('show'))) G.paused = false; }
  function bagItems() { var out = []; Object.keys(G.inv || {}).forEach(function (k) { if ((G.inv[k] || 0) > 0 && +k !== SWORD && +k !== WAND && +k !== ROCKET) out.push([+k, G.inv[k]]); }); return out; }
  function itemName(id) { return NAMES[id] || ('Item ' + id); }
  function renderRpg() {
    var tab = rpgPanel.dataset.tab, h = '<div class="b3-rpg-card"><button type="button" class="b3-rpg-x" data-rx="close">✖</button>';
    h += '<div class="b3-rpg-gold">🪙 ' + RPG.gold + ' gold</div>';
    if (tab === 'skills' || tab === 'bag' || tab === 'quests') {
      h += '<div class="b3-rpg-tabs">' + [['skills', '📊 Skills'], ['bag', '🎒 Backpack'], ['quests', '📜 Quests']].map(function (t) { return '<button type="button" data-rx="tab" data-tab="' + t[0] + '"' + (tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>';
    }
    if (tab === 'skills') {
      h += '<h3>Total level ' + totalLvl() + '</h3><div class="b3-skills">' + SKILLS.map(function (k) { var l = lvl(k[0]), x = RPG.xp[k[0]] || 0, nx = xpFor(l + 1), pv = xpFor(l); return '<div class="b3-skill"><span>' + k[1] + ' ' + k[2] + '</span><b>' + l + '</b><i style="width:' + Math.round(100 * (x - pv) / Math.max(1, nx - pv)) + '%"></i></div>'; }).join('') + '</div>';
      h += '<p>Tools: ' + (RPG.tools.pick ? '⛏️ Fast pickaxe ' : '') + (RPG.tools.axe ? '🪓 Fast axe ' : '') + (RPG.tools.armor ? '🛡️ Armor (+4 ❤️)' : '') + (!RPG.tools.pick && !RPG.tools.axe && !RPG.tools.armor ? 'none yet — visit the shop!' : '') + '</p>';
    } else if (tab === 'bag') {
      var items = bagItems(); h += '<h3>🎒 Backpack</h3><div class="b3-bag">';
      for (var i = 0; i < 28; i++) { var it = items[i]; h += '<div class="b3-slot">' + (it ? '<b>' + esc(itemName(it[0])) + '</b><span>' + it[1] + '</span>' : '') + '</div>'; }
      h += '</div>';
    } else if (tab === 'quests') {
      var notes = { logs: 'Cut trees to get logs.', stone: 'Remove stone blocks that you placed.', zomb: 'Zombies live in the Wilderness.', moon: 'Fly up to visit the Moon.' };
      h += '<h3>📜 Quest log</h3>' + QUESTS.map(function (q) { var st = RPG.quests[q.id]; return '<div class="b3-qrow">' + esc(q.name) + ' — ' + (!st ? 'not started' : st.done ? '✅ done' : questProg(q) + '/' + q.need) + (global.KidsLearn && KidsLearn.supported(opts.grade, !!opts.adult) ? '<br><small>' + esc(notes[q.id] || '') + '</small>' : '') + '</div>'; }).join('');
    } else {
      var npc = NPCS.filter(function (n) { return n.id === tab; })[0];
      h += '<h3>' + esc(npc.name) + '</h3>';
      if (npc.quest) {
        h += QUESTS.filter(function (q) { return q.npc === npc.id; }).map(function (q) {
          var st = RPG.quests[q.id];
          if (!st) return '<div class="b3-qrow">❗ ' + esc(q.name) + (global.KidsLearn && KidsLearn.supported(opts.grade, !!opts.adult) ? '<br><small>' + esc(({ logs: 'Cut trees to get logs.', stone: 'Remove stone blocks that you placed.', zomb: 'Zombies live in the Wilderness.', moon: 'Fly up to visit the Moon.' })[q.id] || '') + '</small><br>' : '') + ' <small>(reward ' + q.gold + ' 🪙)</small> <button type="button" data-rx="accept" data-q="' + q.id + '">Accept</button></div>';
          if (st.done) return '<div class="b3-qrow">✅ ' + esc(q.name) + '</div>';
          var pr = questProg(q);
          return '<div class="b3-qrow">' + esc(q.name) + ': ' + pr + '/' + q.need + (pr >= q.need ? ' <button type="button" data-rx="claim" data-q="' + q.id + '">Claim reward</button>' : '') + '</div>';
        }).join('');
      }
      if (l2kid() && (npc.id === 'lumber' || npc.id === 'miner')) h += '<div class="b3-shop"><button type="button" data-l2note="' + npc.id + '">📜 Read quest note</button></div>';
      if (l2kid() && RPG.learn2 && RPG.learn2.quest && !RPG.learn2.quest.done) h += '<div class="b3-shop"><button type="button" data-l2deliver="' + npc.id + '">📜 Deliver quest note items</button></div>';
      else if (npc.id === "shop") {
        h += '<b>Sell</b><div class="b3-shop">' + [[STONE, 1], [WOOD, 2], [GOLD, 5], [DIAMOND, 8], [CRYSTAL, 4], [RAINBOW, 3]].map(function (s) { return '<button type="button" data-rx="sell" data-id="' + s[0] + '">' + esc(itemName(s[0])) + ' (' + (G.inv[s[0]] || 0) + ') → ' + s[1] + ' 🪙</button>'; }).join('') + '</div>';
        h += '<b>Buy</b><div class="b3-shop">' + [['pick', '⛏️ Fast pickaxe', 20], ['axe', '🪓 Fast axe', 20], ['armor', '🛡️ Armor (+4 ❤️)', 30]].map(function (s) { return '<button type="button" data-rx="buy" data-it="' + s[0] + '"' + (RPG.tools[s[0]] ? ' disabled' : '') + '>' + s[1] + ' · ' + (RPG.tools[s[0]] ? 'owned' : s[2] + ' 🪙') + '</button>'; }).join('') + '<button type="button" data-rx="buygold">Buy 5 stone · 5 🪙</button></div>' + (l2kid() ? '<b>Buy with coins</b><div class="b3-shop"><button type="button" data-l2shop="food">🍞 Bread · 🏷️ 2 🪙</button><button type="button" data-l2shop="planks">🟫 5 Planks · 🏷️ 2 🪙</button></div>' : '');
      } else {
        h += '<b>Backpack → Bank</b><div class="b3-shop">' + bagItems().map(function (it) { return '<button type="button" data-rx="dep" data-id="' + it[0] + '">Deposit ' + esc(itemName(it[0])) + ' (' + it[1] + ')</button>'; }).join('') + '</div>';
        h += '<b>Bank → Backpack</b><div class="b3-shop">' + Object.keys(RPG.bank).filter(function (k) { return RPG.bank[k] > 0; }).map(function (k) { return '<button type="button" data-rx="wd" data-id="' + k + '">Withdraw ' + esc(itemName(+k)) + ' (' + RPG.bank[k] + ')</button>'; }).join('') + '</div>';
      }
    }
    h += '</div>'; rpgPanel.innerHTML = h;
  }
  function rpgClick(e) {
    var l2s = e.target.closest('[data-l2shop]'); if (l2s) { l2buy(l2s.getAttribute('data-l2shop'), 'sam'); return; }
    var l2n = e.target.closest('[data-l2note]'); if (l2n) { l2openNote(l2n.getAttribute('data-l2note')); return; }
    var l2d = e.target.closest('[data-l2deliver]'); if (l2d) { l2deliver(l2d.getAttribute('data-l2deliver')); return; }
    var l2b = e.target.closest('[data-l2build]'); if (l2b) { l2openBuild(); return; }
    var ls = e.target.closest('[data-learn-shop]');
    if (ls) { openLearnShop19(ls.getAttribute('data-learn-shop')); return; }
    var cb21 = e.target.closest('[data-camp21]');
    if (cb21) { closeRpg(); controlWaves21(cb21.getAttribute('data-camp21')); return; }
    var b = e.target.closest('[data-rx]'); if (!b) return;
    var a = b.getAttribute('data-rx'), id = +b.getAttribute('data-id'), q;
    if (a === 'close') { closeRpg(); return; }
    if (a === 's19buy' || a === 's19sell' || a === 's19planks' || a === 'f19') { click19(a, b); return; }
    if (a === 'vtrade') { if ((G.inv[WOOD] || 0) >= 3) { G.inv[WOOD] -= 3; RPG.gold += 2; renderHotbar(); rpgSave(); snd('good'); renderVillager18('Thanks! Here are 2 gold coins. 🪙'); } else renderVillager18('You need 3 logs. Chop some trees! 🌳'); return; }
    if (a === 'tab') rpgPanel.dataset.tab = b.getAttribute('data-tab');
    if (a === 'accept') { RPG.quests[b.getAttribute('data-q')] = { base: (RPG.cnt && RPG.cnt[QUESTS.filter(function (x) { return x.id === b.getAttribute('data-q'); })[0].kind]) || 0 }; notify('📜 Quest accepted!'); }
    if (a === 'claim') {
      q = QUESTS.filter(function (x) { return x.id === b.getAttribute('data-q'); })[0];
      if (q && RPG.quests[q.id] && !RPG.quests[q.id].done && questProg(q) >= q.need) { RPG.quests[q.id].done = 1; RPG.gold += q.gold; addXp(q.xp[0], q.xp[1]); fireworks(G.player.x, G.player.y + 1, G.player.z, 5); notify('🎉 Quest complete! +' + q.gold + ' 🪙'); }
    }
    if (a === 'sell') { var pr = { 3: 1, 4: 2, 9: 5, 10: 8, 24: 4, 11: 3 }[id]; if (pr && (G.inv[id] || 0) > 0) { G.inv[id]--; RPG.gold += pr; renderHotbar(); snd('good'); } else notify('Nothing to sell!'); }
    if (a === 'buy') { var it = b.getAttribute('data-it'), cost = it === 'armor' ? 30 : 20; if (!RPG.tools[it] && RPG.gold >= cost) { RPG.gold -= cost; RPG.tools[it] = 1; if (it === 'armor') G.hp = maxHp(); snd('good'); notify('🛒 Bought!'); } else if (!RPG.tools[it]) notify('Not enough gold!'); }
    if (a === 'buygold') { if (RPG.gold >= 5) { RPG.gold -= 5; addInv(STONE, 5); } else notify('Not enough gold!'); }
    if (a === 'dep') { var n = G.inv[id] || 0; if (n > 0) { RPG.bank[id] = (RPG.bank[id] || 0) + n; G.inv[id] = 0; renderHotbar(); } }
    if (a === 'wd') { var n2 = RPG.bank[id] || 0; if (n2 > 0) { RPG.bank[id] = 0; addInv(id, n2); } }
    rpgSave(); renderRpg();
  }


  /* ---------- BQ3D-15: login screen, persistent shared worlds, chat ---------- */
  var WORLDS15 = [
    { id: 'zion', name: 'Zion', av: '🦊', grade: 'grade3' },
    { id: 'joziah', name: 'Joziah', av: '🐼', grade: 'grade2' },
    { id: 'zachariah', name: 'Zachariah', av: '🦄', grade: 'prek' },
    { id: 'dad', name: 'Dad', av: '🦅', grade: 'adult', adult: true }
  ];
  var SDX15 = 0, SDZ15 = 0, probeStop15 = null, pinch15 = {}, pinchD15 = 0, pinchUsed15 = false;
  function lsGet15(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function world15(id) { return WORLDS15.filter(function (w) { return w.id === id; })[0] || null; }
  function worldKey15(id) { return 'kidsLearningLab_bq3d_world_v1_' + id; }
  function peerId15(id) { return 'bq3d-coray-world-' + id; }
  function prefix15() { var k = String((opts && opts.baseSaveKey) || (opts && opts.saveKey) || 'guest_0'); return k.replace(/_\d+$/, ''); }
  function playerIndex15(p) {
    if (p && p.saveKey) { var i = WORLDS15.filter(function (w) { return playerSave15(WORLDS15.indexOf(w)) === p.saveKey; })[0]; if (i) return WORLDS15.indexOf(i); }
    return -1;
  }
  function playerSave15(i) {
    var w = WORLDS15[i], list = opts.profiles15;
    if (Array.isArray(list)) {
      for (var j = 0; j < list.length; j++) if (String(list[j].name || '').toLowerCase() === w.id) return prefix15() + '_' + j;
    }
    return prefix15() + '_' + i;
  }
  function currentPlayer15() {
    for (var i = 0; i < 4; i++) if (playerSave15(i) === opts.saveKey) return i;
    for (var j = 0; j < 4; j++) if (WORLDS15[j].name.toLowerCase() === String(opts.playerName || '').toLowerCase()) return j;
    return 0;
  }
  function seed15(id) {
    var h = 2166136261; for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) % 100000 + 1000;
  }
  function migrate15() {
    try {
      for (var i = 0; i < 4; i++) {
        var w = WORLDS15[i], key = worldKey15(w.id);
        if (localStorage.getItem(key) != null) continue;
        var m = {}, src = ['kidsLearningLab_bq3d_v3_' + playerSave15(i)];
        if (prefix15() !== 'guest') src.push('kidsLearningLab_bq3d_v3_guest_' + i);
        for (var s = src.length - 1; s >= 0; s--) {
          var old = lsGet15(src[s]);
          if (old && old.v === 3 && Array.isArray(old.e)) for (var j = 0; j + 3 < old.e.length; j += 4) {
            m[old.e[j] + ',' + old.e[j + 1] + ',' + old.e[j + 2]] = [+old.e[j], +old.e[j + 1], +old.e[j + 2], +old.e[j + 3], 1];
          }
        }
        var out = []; Object.keys(m).forEach(function (k) { out.push.apply(out, m[k]); });
        localStorage.setItem(key, JSON.stringify({ v: 1, migrated: 1, e: out }));
      }
    } catch (e) {}
  }
  function wins15(tsA, idA, tsB, idB) { return tsB > tsA || (tsB === tsA && idB > idA); }
  function merge15(edits, times, list) {
    var changed = [];
    if (!Array.isArray(list)) return changed;
    for (var i = 0; i + 4 < list.length; i += 5) {
      var x = Number(list[i]), y = Number(list[i + 1]), z = Number(list[i + 2]), id = Number(list[i + 3]), ts = Number(list[i + 4]);
      if (![x, y, z, id, ts].every(Number.isFinite) || y < 0 || y >= SY || id < 0 || id > 33) continue;
      x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); id = id | 0;
      var k = x + ',' + y + ',' + z;
      if (!Object.prototype.hasOwnProperty.call(edits, k) || wins15(times[k] || 0, edits[k], ts, id)) {
        edits[k] = id; times[k] = ts; changed.push(k);
      }
    }
    return changed;
  }
  function timed15() {
    var out = [];
    for (var k in G.edits) { var p = k.split(','); out.push(+p[0], +p[1], +p[2], G.edits[k], (G.times && G.times[k]) || 1); }
    return out;
  }
  function saveWorld15(g) {
    g = g || G;
    if (!g || !g.world15) return;
    try {
      var out = [];
      for (var k in g.edits) { var p = k.split(','); out.push(+p[0], +p[1], +p[2], g.edits[k], (g.times && g.times[k]) || 1); }
      localStorage.setItem(worldKey15(g.world15), JSON.stringify({ v: 1, migrated: 1, e: out }));
      g.worldDirty15 = false;
    } catch (e) {}
  }
  function queueWorldSave15() {
    var g = G; if (!g || !g.world15) return;
    g.worldDirty15 = true;
    if (g.saveQueued15) return;
    g.saveQueued15 = true;
    Promise.resolve().then(function () { g.saveQueued15 = false; if (g.worldDirty15) saveWorld15(g); });
  }
  function applyWorld15(l) {
    if (!G || !G.world15 || !Array.isArray(l)) return [];
    var changed = merge15(G.edits, G.times, l), dirty = {};
    changed.forEach(function (k) {
      var p = k.split(','), x = +p[0], y = +p[1], z = +p[2], id = G.edits[k];
      var cx = cdiv(x), cz = cdiv(z), ck = ckey(cx, cz), c = G.cmap.get(ck);
      if (!c) return;
      c.data[lidx(x - cx * CS, y, z - cz * CS)] = id;
      if (id !== AIR && y > (c.maxY || 0)) c.maxY = y;
      else if (id === AIR && y === c.maxY) { c12Max(c.data); c.maxY = c12Max.v; }
      dirty[ck] = 1;
      if (x - cx * CS === 0) dirty[ckey(cx - 1, cz)] = 1;
      if (x - cx * CS === CS - 1) dirty[ckey(cx + 1, cz)] = 1;
      if (z - cz * CS === 0) dirty[ckey(cx, cz - 1)] = 1;
      if (z - cz * CS === CS - 1) dirty[ckey(cx, cz + 1)] = 1;
    });
    if (!G.remeshQ17) G.remeshQ17 = {};
    Object.keys(dirty).forEach(function (ck) { if (G.chunks[ck]) G.remeshQ17[ck] = 1; });
    if (changed.length) saveWorld15();
    return changed;
  }
  var syncNo15 = 0;
  function drainRemesh17() {
    if (!G || !G.remeshQ17) return;
    var keys = Object.keys(G.remeshQ17), t0 = performance.now(), n = 0;
    for (var i = 0; i < keys.length; i++) {
      delete G.remeshQ17[keys[i]];
      if (!G.chunks[keys[i]]) continue;
      var p = keys[i].split(','); buildChunk(+p[0], +p[1]); n++;
      if (n >= 1 && performance.now() - t0 > 6) break;
    }
  }
  function sendWorld15(conn, only) {
    if (!G || !G.world15 || !conn) return;
    var e = only || timed15(), chunks = [];
    for (var i = 0; i < e.length; i += 800) chunks.push(e.slice(i, i + 800));
    if (!chunks.length) chunks.push([]);
    var round = (++syncNo15) + '-' + Date.now();
    chunks.forEach(function (c, i) { sendC(conn, { t: G && MP && MP.role === 'client' ? 'wq' : 'ws', w: G.world15, l: c, r: round, i: i, n: chunks.length }); });
  }
  function recvWorld15(conn, d) {
    if (!G || !MP || !G.world15 || d.w !== G.world15 || !Array.isArray(d.l)) return;
    applyWorld15(d.l);
    if (MP.role === 'host' && d.t === 'wq') {
      var q = conn && conn._bqId != null ? MP.players[conn._bqId] : null;
      if (!q) return;
      if (!q.sync15 || q.sync15.r !== d.r) q.sync15 = { r: d.r, got: {}, count: 0, keys: {} };
      var s = q.sync15;
      for (var i = 0; i + 4 < d.l.length; i += 5) s.keys[Math.floor(+d.l[i]) + ',' + Math.floor(+d.l[i + 1]) + ',' + Math.floor(+d.l[i + 2])] = [+d.l[i + 3], +d.l[i + 4]];
      if (d.l.length) mpBroadcast({ t: 'ws', w: G.world15, l: d.l }, q);
      if (!s.got[d.i]) { s.got[d.i] = 1; s.count++; }
      if (s.count >= (d.n || 1) && !s.sent) {
        s.sent = true;
        // reply only with edits this guest is missing or has older
        var diff = [], all = timed15();
        for (var j = 0; j + 4 < all.length; j += 5) {
          var k = all[j] + ',' + all[j + 1] + ',' + all[j + 2], g = s.keys[k];
          if (!g || g[1] < all[j + 4] || (g[1] === all[j + 4] && g[0] !== all[j + 3])) diff.push(all[j], all[j + 1], all[j + 2], all[j + 3], all[j + 4]);
        }
        if (diff.length) sendWorld15(conn, diff);
        sendC(conn, { t: 'wok', w: G.world15 });
      }
      saveWorld15();
    }
  }
  function chat15(text) {
    if (!UI || !UI.chat15) return;
    var row = el('div', 'b3-chat-row'); row.textContent = text;
    UI.chat15.appendChild(row);
    while (UI.chat15.children.length > 5) UI.chat15.removeChild(UI.chat15.firstChild);
  }
  function worldUI15() {
    if (!G || !G.world15 || !UI) return;
    var w = world15(G.world15);
    UI.world15 = el('span', 'b3-worldname'); UI.world15.textContent = w.name + "'s World";
    UI.pill.insertBefore(UI.world15, UI.pill.firstChild);
    var sw = el('button', 'b3-icon b3-switchworld', '🌍 Switch World'); sw.type = 'button';
    UI.gear.insertBefore(sw, UI.gearWhere ? UI.gearWhere.nextSibling : UI.gear.firstChild);
    sw.addEventListener('click', function () {
      var o = Object.assign({}, opts); delete o._play15; o._worldStep15 = true;
      start(o);
    });
    UI.chat15 = el('div', 'b3-chat'); UI.root.appendChild(UI.chat15);
    chat15('👋 ' + myName() + ' logged in to ' + w.name + "'s World.");
  }
  function zoom15(delta) {
    if (!G) return;
    G.zoom15 = Math.max(3, Math.min(14, (G.zoom15 || 7) + delta));
  }
  function pinchDist15() {
    var a = Object.keys(pinch15).map(function (k) { return pinch15[k]; });
    return a.length >= 2 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0;
  }
  function stopProbe15() { if (probeStop15) { var f = probeStop15; probeStop15 = null; try { f(); } catch (e) {} } }
  function showLogin15(root) {
    migrate15();
    var pi = currentPlayer15(), counts = {}, closed = false;
    WORLDS15.forEach(function (w) { counts[w.id] = '?'; });
    function last15(i) { var v = null; try { v = localStorage.getItem('kidsLearningLab_bq3d_lastworld_v1_' + playerSave15(i)); } catch (e) {} return world15(v) ? v : null; }
    var wi = last15(pi) || WORLDS15[pi].id;
    var step = opts._worldStep15 || last15(pi) ? 2 : 1;
    var box = el('div', 'b3-login'); root.innerHTML = ''; root.appendChild(box);
    function render() {
      var last = last15(pi);
      var h = '<div class="b3-login-card"><div class="b3-logo"><span>🧊</span> Block Quest</div>';
      h += '<div class="b3-login-grid"><section><h3>1. Who is playing?</h3><div class="b3-login-players">';
      WORLDS15.forEach(function (w, i) {
        h += '<button type="button" data-player15="' + i + '" class="' + (i === pi ? 'on' : '') + '" aria-pressed="' + (i === pi) + '"><span>' + w.av + '</span>' + w.name + '</button>';
      });
      h += '</div></section><section><h3>2. Choose a world</h3><div class="b3-login-worlds">';
      WORLDS15.forEach(function (w) {
        var c = counts[w.id], label = typeof c === 'number' ? (c > 0 ? c + ' playing' : 'Empty') : '?';
        h += '<button type="button" data-world15="' + w.id + '" class="b3-world-row ' + (wi === w.id ? 'on' : '') + '" aria-pressed="' + (wi === w.id) + '"><span>🌍 ' + w.name + "'s World" + (last === w.id ? ' <small>★ last</small>' : '') + '</span><b data-count15="' + w.id + '">' + label + '</b></button>';
      });
      h += '</div></section></div><div class="b3-login-actions"><button type="button" data-login-home15>🏠 Home</button><button type="button" class="b3-login-play" data-play15>▶ Play ' + world15(wi).name + "'s World</button></div></div>";
      box.innerHTML = h;
    }
    render();
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || closed) return;
      if (b.hasAttribute('data-player15')) {
        pi = +b.getAttribute('data-player15'); wi = last15(pi) || WORLDS15[pi].id; render();
      } else if (b.hasAttribute('data-world15')) {
        wi = b.getAttribute('data-world15'); render();
      } else if (b.hasAttribute('data-login-home15')) {
        stopProbe15(); playingClass(false); root.innerHTML = ''; if (opts.onExit) opts.onExit();
      } else if (b.hasAttribute('data-play15')) {
        closed = true; stopProbe15();
        var p = WORLDS15[pi], w = world15(wi), o = Object.assign({}, opts);
        o.baseSaveKey = opts.baseSaveKey || opts.saveKey || 'guest_0';
        o.saveKey = playerSave15(pi); o.playerName = p.name; o.grade = p.grade; o.adult = !!p.adult;
        if (Array.isArray(opts.profiles15)) {
          var idx = +o.saveKey.split('_').pop(), pr = opts.profiles15[idx];
          if (pr) { o.grade = pr.grade || p.grade; o.adult = !!pr.adult; }
        }
        try { localStorage.setItem('kidsLearningLab_bq3d_lastworld_v1_' + o.saveKey, w.id); } catch (err) {}
        if (opts.onPlayer15) { try { opts.onPlayer15(+o.saveKey.split('_').pop()); } catch (err) {} }
        o._play15 = w.id; delete o._worldStep15;
        start(o);
      }
    });
    if (famSoloParam()) return;
    var peer = null, conns = [], timer = null;
    function end() {
      closeDone = true;
      clearTimeout(timer);
      conns.forEach(function (c) { try { c.close(); } catch (e) {} });
      conns = [];
      if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
    }
    var closeDone = false;
    function cleanup() { closed && 0; end(); }
    probeStop15 = cleanup;
    function setCount(id, v) {
      counts[id] = v;
      var b = box.querySelector('[data-count15="' + id + '"]');
      if (b) b.textContent = typeof v === 'number' ? (v > 0 ? v + ' playing' : 'Empty') : '?';
    }
    loadPeerLib().then(function () {
      if (closed || closeDone || probeStop15 !== cleanup) return;
      try { peer = new Peer(peerOpts()); } catch (e) { return; }
      peer.on('open', function () {
        if (closed || closeDone || !peer) return;
        WORLDS15.forEach(function (w) {
          try {
            var c = peer.connect(peerId15(w.id), { reliable: true, serialization: 'json' });
            conns.push(c);
            c.on('open', function () { try { c.send({ t: 'probe' }); } catch (e) {} });
            c.on('data', function (d) { if (d && d.t === 'count') { setCount(w.id, Math.max(0, d.n | 0)); try { c.close(); } catch (e) {} } });
            c.on('error', function () {});
          } catch (e) {}
        });
      });
      peer.on('error', function (err) {
        if (!err || err.type !== 'peer-unavailable') return;
        var msg = String(err.message || '');
        WORLDS15.forEach(function (w) { if (msg.indexOf(peerId15(w.id)) >= 0) setCount(w.id, 0); });
      });
      timer = setTimeout(function () { if (probeStop15 === cleanup) { probeStop15 = null; end(); } }, 6000);
    }).catch(function () {});
  }



  /* ---------- BQ3D-18: bigger starter village, world villages, villagers ---------- */
  var VIL18 = { starter: null, cells: {}, list: [], npcs: [], t: 0 };
  var VNAMES18 = ['Farmer Finn', 'Baker Bea', 'Builder Bo', 'Shepherd Sue', 'Fisher Flo', 'Painter Pip', 'Cook Coco', 'Gardener Gus'];
  var VJOBS18 = [
    { job: 'farmer', hat: '#e8d36a', shirt: '#6aa84f' }, { job: 'baker', hat: '#ffffff', shirt: '#f4f1e8' },
    { job: 'builder', hat: '#f2c230', shirt: '#3d6fb4' }, { job: 'shepherd', hat: '#8a5a2f', shirt: '#b07ad0' },
    { job: 'fisher', hat: '#2f8fa0', shirt: '#e07a2f' }
  ];
  var VLINES18 = ['Hi there! Welcome to our village!', 'Tip: hold ⛏️ Mine to dig fast!', 'The Moon is up in the sky. Try flying!', 'Caves have shiny crystals. Bring a lantern!', 'Build anything you like, it stays in this world!', 'Do your quests in the starter town for gold!', 'Be nice to the sheep and pigs! 🐑'];
  function vrand18(a, b, s) { return h2(a, b, s + 1800); }
  function starterV18() {
    if (VIL18.starter) return VIL18.starter;
    if (!TOWN.y) TOWN.y = Math.max(heightAt(29, -6), SEA + 1);
    var Y = TOWN.y;
    VIL18.starter = { key: 'starter', x: 29, z: -6, y: Y, r: 24, houses: [
      { x: 23, z: -13 }, { x: 31, z: -13 }, { x: 23, z: 0 },
      { x: 38, z: -13 }, { x: 38, z: -4 }, { x: 31, z: 4 }, { x: 23, z: 7 }
    ].map(function (h) { h.y = Y; h.door = [h.x + 2, h.z + 4]; h.in = [h.x + 2, h.z + 2]; return h; }) };
    return VIL18.starter;
  }
  function villagesNear18(x, z, rad) {
    var out = [starterV18()], cell = 176;
    for (var gx = Math.floor((x - rad) / cell); gx <= Math.floor((x + rad) / cell); gx++) for (var gz = Math.floor((z - rad) / cell); gz <= Math.floor((z + rad) / cell); gz++) {
      var k = gx + ',' + gz, v = VIL18.cells[k];
      if (v === undefined) {
        v = null;
        var vx = gx * cell + 30 + Math.floor(vrand18(gx, gz, 1) * 110), vz = gz * cell + 30 + Math.floor(vrand18(gx, gz, 2) * 110);
        if (Math.hypot(vx - 29, vz + 6) > 110 && Math.hypot(vx - 8, vz - 8) > 110 && Math.abs(vz - WZ21) > 28 && Math.hypot(vx - CAMP21.x, vz - CAMP21.z) > 48) {
          var n = 3 + Math.floor(vrand18(gx, gz, 3) * 4), biome = biomeAt(vx, vz), Y = Math.max(heightAt(vx, vz), SEA + 1);
          var spots = [[-12, -12], [7, -12], [-12, 7], [7, 7], [-3, -13], [-3, 8]];
          var houses = spots.slice(0, Math.max(3, Math.min(6, n))).map(function (s) { return { x: vx + s[0], z: vz + s[1], y: Y, door: [vx + s[0] + 2, vz + s[1] + 4], in: [vx + s[0] + 2, vz + s[1] + 2] }; });
          v = { key: k, x: vx, z: vz, y: Y, r: 18, biome: biome, houses: houses, count: 2 + Math.floor(vrand18(gx, gz, 4) * 3) };
        }
        VIL18.cells[k] = v;
      }
      if (v) out.push(v);
    }
    return out;
  }
  function houseStyle18(biome) {
    if (biome === 'desert') return { wall: SANDSTONE, roof: SANDSTONE, floor: SANDSTONE };
    if (biome === 'snow') return { wall: WOOD, roof: SNOW, floor: PLANKS };
    return { wall: PLANKS, roof: BRICK, floor: PLANKS };
  }
  function buildHouse18(P, h, st) {
    var hx = h.x, hz = h.z, Y = h.y;
    for (var a = 0; a < 5; a++) for (var b = 0; b < 5; b++) {
      var edge = a === 0 || a === 4 || b === 0 || b === 4;
      P(hx + a, Y, hz + b, st.floor);
      for (var y = Y - 3; y < Y; y++) P(hx + a, y, hz + b, DIRT);
      for (var hh = 1; hh <= 3; hh++) P(hx + a, Y + hh, hz + b, edge ? st.wall : AIR);
      for (var c = 4; c <= 8; c++) P(hx + a, Y + c, hz + b, AIR);
    }
    for (var r = 0; r < 3; r++) for (var a2 = r; a2 < 5 - r; a2++) for (var b2 = -1 + r; b2 < 6 - r; b2++) P(hx + a2, Y + 4 + r, hz + b2, st.roof);
    // door opening 2 tall on the south wall, windows
    P(hx + 2, Y + 1, hz + 4, AIR); P(hx + 2, Y + 2, hz + 4, AIR);
    P(hx + 1, Y + 2, hz + 4, GLASS); P(hx + 3, Y + 2, hz + 4, GLASS);
    P(hx, Y + 2, hz + 2, GLASS); P(hx + 4, Y + 2, hz + 2, GLASS);
    // furniture: bed, table, bookshelf, lantern
    P(hx + 1, Y + 1, hz + 1, RAINBOW); P(hx + 1, Y + 1, hz + 2, RAINBOW);
    P(hx + 2, Y + 1, hz + 1, WOOD);
    P(hx + 3, Y + 1, hz + 1, BOOK18()); P(hx + 3, Y + 2, hz + 1, BOOK18());
    P(hx + 3, Y + 1, hz + 3, LANTERN);
  }
  function BOOK18() { return BRICK; }
  function starterExtra18(x0, z0, put) {
    var S = starterV18(), Y = S.y;
    if (x0 > 50 || x0 + CS < 18 || z0 > 14 || z0 + CS < -24) return;
    function P(x, y, z, id) { put(x, y, z, id); }
    // flatten the bigger village area
    for (var x = 19; x <= 49; x++) for (var z = -23; z <= 13; z++) {
      if (x <= 39 && x >= 19 && z >= -17 && z <= 5) continue; // old town already flat
      P(x, Y, z, GRASS);
      for (var y = Y + 1; y <= Y + 9; y++) P(x, y, z, AIR);
      for (var y2 = Y - 3; y2 < Y; y2++) P(x, y2, z, DIRT);
    }
    var st = { wall: PLANKS, roof: BRICK, floor: PLANKS };
    [S.houses[3], S.houses[4]].forEach(function (h) { buildHouse18(P, h, { wall: BRICK, roof: PLANKS, floor: PLANKS }); });
    [S.houses[5], S.houses[6]].forEach(function (h) { buildHouse18(P, h, st); });
    // furniture inside the 3 original houses
    S.houses.slice(0, 3).forEach(function (h) { buildHouse18(P, h, h === S.houses[0] ? st : { wall: BRICK, roof: h === S.houses[1] ? PLANKS : BRICK, floor: PLANKS }); });
    // paths to new houses
    for (var pz = -6; pz <= 8; pz++) P(36, Y, pz, PLANKS);
    for (var px = 29; px <= 40; px++) P(px, Y, -6, PLANKS);
    for (var pz2 = 2; pz2 <= 8; pz2++) P(29, Y, pz2, PLANKS);
    // well
    for (var wx = 33; wx <= 35; wx++) for (var wz = -1; wz <= 1; wz++) P(wx, Y, wz, STONE);
    P(34, Y, 0, WATER);
    [[33, -1], [35, -1], [33, 1], [35, 1]].forEach(function (c) { P(c[0], Y + 1, c[1], WOOD); });
    for (var rx = 33; rx <= 35; rx++) P(rx, Y + 3, 0, PLANKS);
    // farm plot with crops and fence
    for (var fx = 41; fx <= 48; fx++) for (var fz = 3; fz <= 11; fz++) {
      var edge = fx === 41 || fx === 48 || fz === 3 || fz === 11;
      if (edge) { if (!(fx === 44 && fz === 3)) P(fx, Y + 1, fz, WOOD); }
      else { P(fx, Y, fz, DIRT); if ((fx + fz) % 2 === 0) P(fx, Y + 1, fz, FLOWER); else P(fx, Y + 1, fz, LEAVES); }
    }
    P(42, Y + 1, 1, LANTERN); P(47, Y + 1, -12, LANTERN);
  }
  function villageGen18(x0, z0, put) {
    starterExtra18(x0, z0, put);
    var list = villagesNear18(x0 + 8, z0 + 8, 40);
    list.forEach(function (v) {
      if (v.key === 'starter') return;
      if (v.x + 20 < x0 || v.x - 20 > x0 + CS || v.z + 20 < z0 || v.z - 20 > z0 + CS) return;
      var Y = v.y, st = houseStyle18(v.biome);
      function P(x, y, z, id) { put(x, y, z, id); }
      for (var x = v.x - 17; x <= v.x + 16; x++) for (var z = v.z - 17; z <= v.z + 16; z++) {
        P(x, Y, z, v.biome === 'desert' ? SAND : v.biome === 'snow' ? SNOW : GRASS);
        for (var y = Y + 1; y <= Y + 10; y++) P(x, y, z, AIR);
        for (var y2 = Y - 3; y2 < Y; y2++) P(x, y2, z, DIRT);
      }
      for (var d = -15; d <= 15; d++) { P(v.x + d, Y, v.z, PLANKS); P(v.x, Y, v.z + d, PLANKS); }
      v.houses.forEach(function (h) { buildHouse18(P, h, st); });
      [[-15, -15], [14, -15], [-15, 14], [14, 14], [2, 2]].forEach(function (c) { P(v.x + c[0], Y + 1, v.z + c[1], LANTERN); });
      // small well
      P(v.x + 2, Y, v.z - 2, STONE); P(v.x + 3, Y, v.z - 2, WATER);
    });
  }
  function mkVillager18(v, i) {
    var a = makeRemoteAvatar(), J = VJOBS18[i % VJOBS18.length];
    a.beacon.visible = false; a.children.forEach(function (c) { if (c.geometry && c.geometry.type === 'TorusGeometry') c.visible = false; });
    a.tank.visible = false; a.wings.visible = false;
    a.traverse(function (m) { if (m.material && m.material.color && m.position.y > 0.8 && m.position.y < 1.3 && m !== a.armL && m !== a.armR) m.material = m.material.clone(), m.material.color.set(J.shirt); });
    [a.armL, a.armR].forEach(function (m) { m.material = m.material.clone(); m.material.color.set(J.shirt); });
    var hat = box(0.66, 0.12, 0.66, J.hat); hat.position.y = 1.84; a.add(hat);
    if (J.job === 'farmer' || J.job === 'fisher') { var top = box(0.4, 0.16, 0.4, J.hat); top.position.y = 1.96; a.add(top); }
    var nm = VNAMES18[(i + Math.abs(v.x)) % VNAMES18.length];
    a.remove(a.tag); a.tag = makeNametag(nm); a.tag.position.y = 2.45; a.add(a.tag);
    var h = v.houses[i % v.houses.length];
    var sx = v.x + ((i % 3) - 1) * 2.5, sz = v.z + 1.5 + (i % 2);
    a.position.set(sx, v.y + 1, sz);
    scene.add(a);
    return { mesh: a, v: v, home: h, name: nm, job: J.job, x: sx, z: sz, y: v.y + 1, tx: sx, tz: sz, wait: Math.random() * 3, walk: 0, said: 0 };
  }
  function villagerFree18(x, z, y) {
    var bx = Math.floor(x), bz = Math.floor(z), by = Math.floor(y);
    if (solid(getB(bx, by, bz)) || solid(getB(bx, by + 1, bz))) return false;
    var g = getB(bx, by - 1, bz);
    return solid(g);
  }
  function updateVillagers18(dt) {
    if (!G || !scene) return;
    VIL18.t -= dt;
    var p = G.player;
    if (VIL18.t <= 0) {
      VIL18.t = 1.5;
      var near = villagesNear18(p.x, p.z, 90).filter(function (v) { return Math.hypot(v.x - p.x, v.z - p.z) < 90; });
      var want = {};
      near.forEach(function (v) { want[v.key] = v; });
      for (var i = VIL18.list.length - 1; i >= 0; i--) { var q = VIL18.list[i]; if (!want[q.v.key] || Math.hypot(q.v.x - p.x, q.v.z - p.z) > 120) { scene.remove(q.mesh); VIL18.list.splice(i, 1); } }
      near.forEach(function (v) {
        if (VIL18.list.some(function (q) { return q.v.key === v.key; })) return;
        var n = v.key === 'starter' ? 4 : v.count;
        for (var k = 0; k < n; k++) VIL18.list.push(mkVillager18(v, k));
      });
    }
    var night = isNightNow();
    VIL18.list.forEach(function (q) {
      var v = q.v;
      q.wait -= dt;
      if (q.wait <= 0) {
        q.wait = 2 + Math.random() * 4;
        if (night) { q.tx = q.home.in[0] + 0.5; q.tz = q.home.in[1] + 0.5; }
        else {
          for (var tries = 0; tries < 6; tries++) {
            var tx = v.x + (Math.random() - 0.5) * v.r * 1.2, tz = v.z + (Math.random() - 0.5) * v.r * 1.2;
            if (villagerFree18(tx, tz, v.y + 1)) { q.tx = tx; q.tz = tz; break; }
          }
        }
      }
      var dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz);
      if (d > 0.15) {
        var sp = (night ? 1.6 : 1.0) * dt, nx = q.x + dx / d * Math.min(sp, d), nz = q.z + dz / d * Math.min(sp, d);
        if (villagerFree18(nx, nz, q.y)) { q.x = nx; q.z = nz; }
        else if (villagerFree18(nx, nz, q.y + 1)) { q.x = nx; q.z = nz; q.y += 1; }
        else { q.wait = 0; }
        // step down
        if (!solid(getB(Math.floor(q.x), Math.floor(q.y) - 1, Math.floor(q.z))) && solid(getB(Math.floor(q.x), Math.floor(q.y) - 2, Math.floor(q.z)))) q.y -= 1;
        q.mesh.rotation.y = Math.atan2(-dx, -dz);
        q.walk += dt * 8;
        q.mesh.legL.rotation.x = Math.sin(q.walk) * 0.5; q.mesh.legR.rotation.x = -Math.sin(q.walk) * 0.5;
      }
      q.mesh.position.set(q.x, q.y, q.z);
    });
  }
  function villagerNear18() {
    var p = G.player, best = null, bd = 3.4;
    VIL18.list.forEach(function (q) { var d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd && Math.abs(p.y - q.y) < 3) { bd = d; best = q; } });
    return best;
  }
  function openVillager18(q) {
    ensureRpgUI(); if (!RPG) rpgLoad();
    rpgPanel.dataset.tab = 'villager'; rpgPanel._vil = q;
    G.paused = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    rpgPanel.classList.add('show'); renderVillager18('');
  }
  function renderVillager18(msg) {
    var q = rpgPanel._vil; if (!q) return;
    var line = VLINES18[Math.floor(Math.random() * VLINES18.length)];
    rpgPanel.innerHTML = '<div class="b3-rpg-card"><button type="button" class="b3-rpg-x" data-rx="close">✖</button><div class="b3-rpg-gold">🪙 ' + RPG.gold + ' gold</div><h3>🙂 ' + esc(q.name) + '</h3><p>"' + esc(line) + '"</p>' +
      (msg ? '<p>' + esc(msg) + '</p>' : '') +
      '<div class="b3-shop"><button type="button" data-rx="vtrade">🪵 Give 3 logs → get 2 🪙</button>' + (l2kid() ? '<button type="button" data-l2build="1">🏗️ Build request</button><button type="button" data-l2note="vil">📜 Read quest note</button>' : '') + '<button type="button" data-rx="close">👋 Bye</button></div></div>';
  }


  /* ---------- BQ3D-19: RuneScape-style terrain, fort, stores, chopping, waves ---------- */
  var BOW = 34, ARROW = 35, FOOD = 36, BSWORD = 37;
  NAMES[BOW] = 'Bow'; NAMES[ARROW] = 'Arrows'; NAMES[FOOD] = 'Bread'; NAMES[BSWORD] = 'Steel Sword';
  HOTBAR = [SWORD, BOW, BSWORD, PLANKS, STONE, WOOD, BRICK, GLASS, LANTERN, FOOD, WAND, ROCKET];
  SKILLS.push(['fletch', '🏹', 'Fletching']);
  var FORT = { x0: -8, x1: 20, z0: -6, z1: 22, y: 0 };
  var RS19 = null;
  function rs19() {
    if (!RS19) RS19 = { trees: [], treeT: 0, chop: {}, chopT: 0, chopKey: null, arrows: [], foes: [], wave: 0, phase: 'idle', timer: 0, gate: 40, gateMax: 40, hud: null, npcs: [], built: false, syncT: 0, net: null, down: 0, kills: 0 };
    return RS19;
  }
  function fortY19() { if (!FORT.y) FORT.y = Math.max(heightAt(8, 8), SEA + 1); return FORT.y; }
  function rawH19(x, z) {
    var b = biomeWeights(x, z);
    var base = 12 + n2(x / 18, z / 18, 1) * 6 + n2(x / 6, z / 6, 2) * 2;
    var desert = 11 + n2(x / 10, z / 10, 5) * 4;
    var snow = 15 + n2(x / 12, z / 12, 6) * 13 + n2(x / 4, z / 4, 7) * 2;
    var h = base * (1 - b.desert) + desert * b.desert;
    h = h * (1 - b.snow) + snow * b.snow;
    if (b.lake > 0) h = h * (1 - b.lake) + (5 + (1 - b.lake) * 3) * b.lake;
    return h;
  }
  function flatZones19(x, z) {
    var out = [], fy = fortY19();
    function zone(x0, x1, z0, z1, y, m) {
      var dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1), d = Math.hypot(dx, dz);
      if (d < m) out.push({ y: y, w: d <= 0 ? 1 : 1 - d / m });
    }
    zone(FORT.x0 - 3, FORT.x1 + 3, FORT.z0 - 3, FORT.z1 + 3, fy, 10);
    var ty = TOWN.y || Math.max(heightAt(29, -6), SEA + 1);
    zone(17, 50, -24, 14, ty, 8);
    var vs = villagesNear18(x, z, 40);
    for (var i = 0; i < vs.length; i++) { var v = vs[i]; if (v.key !== 'starter') zone(v.x - 17, v.x + 16, v.z - 17, v.z + 16, v.y, 8); }
    return out;
  }
  // smooth ground height (top surface, where feet stand)
  var POND20 = { x: -20, z: 32, rx: 8, rz: 6, water: 12.7 };
  function pondD20(x, z) {
    if (Math.abs(x - POND20.x) > 20 || Math.abs(z - POND20.z) > 18) return 99;
    return Math.hypot((x - POND20.x) / POND20.rx, (z - POND20.z) / POND20.rz) + Math.sin(x * 0.4 + z * 0.3) * 0.06;
  }
  function pathX20(z) { return 8.5 + Math.sin(Math.max(0, z - 23) / 16) * 3; }
  function path20(x, z) {
    if (z > FORT.z1 - 1 && z < 150 && Math.abs(x - pathX20(z)) < 1.5) return true;
    if (x >= 8 && x <= 54) { var ez = 29 - Math.max(0, x - 30) * 0.55; if (Math.abs(z - ez) < 1.3) return true; }
    // western branch toward the pond
    if (x <= 8.5 && x >= -11) { var wz = 26 + (8.5 - x) * 0.12; if (Math.abs(z - wz) < 1.3) return true; }
    return false;
  }
  function groundH19(x, z) {
    var h = rawH19(x, z) + 1, zs = flatZones19(x, z), best = null;
    for (var i = 0; i < zs.length; i++) if (!best || zs[i].w > best.w) best = zs[i];
    if (best) h = h * (1 - best.w) + (best.y + 1) * best.w;
    var pd = pondD20(x, z);
    if (pd < 1) h = POND20.water - 0.25 - (1 - pd) * 1.8;
    else if (pd < 1.9) { var pw = (pd - 1) / 0.9; pw = pw * pw * (3 - 2 * pw); h = (POND20.water + 0.12) * (1 - pw) + h * pw; }
    return z < WZ21 + 7 ? terrain21(x, z, h) : h;
  }
  function groundTop19(x, z) { return Math.floor(groundH19(Math.floor(x) + 0.5, Math.floor(z) + 0.5) - 1 + 1e-6); }
  function groundAt19(x, z) { // feet height at a point, bilinear over block centres
    var fx = x - 0.5, fz = z - 0.5, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
    var a = groundH19(x0 + 0.5, z0 + 0.5), b = groundH19(x0 + 1.5, z0 + 0.5), c = groundH19(x0 + 0.5, z0 + 1.5), d = groundH19(x0 + 1.5, z0 + 1.5);
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  }
  var GROUND_IDS19 = [GRASS, DIRT, STONE, SAND, SANDSTONE, SNOW, ICE, GOLD, DIAMOND, CRYSTAL];
  function placedEdit19(x, y, z) { if (!G || !G.edits) return false; var k = x + ',' + y + ',' + z; return Object.prototype.hasOwnProperty.call(G.edits, k) && G.edits[k] !== AIR; }
  function isGround19(x, y, z, id) {
    if (y < 0) return true;
    if (GROUND_IDS19.indexOf(id) < 0) return false;
    if (y > groundTop19(x, z)) return false;
    return !placedEdit19(x, y, z);
  }
  function isTreeBlock19(x, y, z, id) {
    if (id !== WOOD && id !== LEAVES && id !== PINE) return false;
    if (placedEdit19(x, y, z)) return false;
    if (y <= groundTop19(x, z) - 1) return false;
    var t = findTree19(x, y, z);
    return !!t;
  }
  /* ----- trees ----- */
  function treeAt19(x, z) {
    var roll = h2(x, z, 31); if (roll <= 0.93) return null;
    var th = groundTop19(x, z), bm = biomeAt(x, z);
    if (th <= SEA + 1 || Math.hypot(x - 8, z - 8) < 13) return null;
    var kind = null;
    if (bm === 'snow') { if (roll > 0.955) kind = 'pine'; }
    else if (bm === 'forest') { if (h2(x, z, 38) >= 0.35) kind = h2(x, z, 39) < 0.32 ? 'pine' : 'oak'; }
    if (z < WZ21 && !kind && h2(x, z, 38) >= 0.45) kind = 'oak';
    if (!kind) return null;
    // thin nearby trees so canopies don't swallow each other
    if (Math.abs(z - WZ21) < 8) return null;
    if (z < WZ21 + 12 && Math.abs(x - bridgeX21(x)) < 5 && z > WZ21 - 30) return null;
    if (z < WZ21 + 12 && z > WZ21 && x > bridgeX21(x) - 12 && x < bridgeX21(x) + 5) return null;
    if (Math.hypot(x - CAMP21.x, z - CAMP21.z) < 23) return null;
    var near = Math.hypot(x - 8, z - 8) < 60;
    if (h2(x, z, 40) < (near ? 0.5 : 0.35)) return null;
    if (x >= FORT.x0 - 4 && x <= FORT.x1 + 4 && z >= FORT.z0 - 4 && z <= FORT.z1 + 4) return null;
    if (x >= 17 && x <= 50 && z >= -24 && z <= 14) return null;
    if (near || (z > 20 && z < 155 && Math.abs(x - 8) < 8)) {
      if (pondD20(x, z) < 1.6) return null;
      if (z > 21 && z < 60 && Math.abs(x - pathX20(z)) < 5) return null;
      if (path20(x - 2, z) || path20(x + 2, z) || path20(x, z - 2) || path20(x, z + 2) || path20(x, z)) return null;
    }
    var villages = villagesNear18(x, z, 20);
    for (var vi20 = 1; vi20 < villages.length; vi20++) { var v20 = villages[vi20]; if (x >= v20.x - 18 && x <= v20.x + 17 && z >= v20.z - 18 && z <= v20.z + 17) return null; }
    var top = kind === 'pine' ? th + 6 : th + 5 + ((h2(x, z, 33) * 3) | 0);
    return { x: x, z: z, th: th, top: top, kind: kind, key: x + ',' + z };
  }
  function treeList19(x0, z0, x1, z1) {
    var out = [];
    for (var x = x0; x < x1; x++) for (var z = z0; z < z1; z++) { var t = treeAt19(x, z); if (t) out.push(t); }
    return out;
  }
  function chopKey19() { return 'kidsLearningLab_bq3d_chop19_' + ((G && G.world15) || 'x'); }
  function loadChop19() { try { rs19().chop = JSON.parse(localStorage.getItem(chopKey19()) || '{}') || {}; } catch (e) { rs19().chop = {}; } }
  function saveChop19() { try { localStorage.setItem(chopKey19(), JSON.stringify(rs19().chop)); } catch (e) {} }
  function treeDown19(t) { return !!(t && rs19().chop[t.key]); }
  function findTree19(x, y, z) {
    for (var dx = -2; dx <= 2; dx++) for (var dz = -2; dz <= 2; dz++) {
      var t = treeAt19(x + dx, z + dz); if (!t) continue;
      if (dx === 0 && dz === 0 && y >= t.th + 1 && y <= t.top + 1) return t;
      if (y >= (t.kind === 'pine' ? t.th + 3 : t.top - 2) && y <= t.top + 1 && Math.abs(dx) <= 2 && Math.abs(dz) <= 2) return t;
    }
    return null;
  }
  function setTreeBlocks19(t, down, record) {
    var x = t.x, z = t.z, y, dx, dz;
    if (t.kind === 'pine') {
      for (y = t.th + 1; y <= t.top; y++) setB(x, y, z, down ? AIR : WOOD, record);
      for (var ly = t.th + 3; ly <= t.top + 1; ly++) { var lr = ly >= t.top ? 0 : (ly % 2 === 0 ? 2 : 1); for (dx = -lr; dx <= lr; dx++) for (dz = -lr; dz <= lr; dz++) { if (Math.abs(dx) + Math.abs(dz) > lr || (dx === 0 && dz === 0)) continue; if (!down || getB(x + dx, ly, z + dz) === PINE) setB(x + dx, ly, z + dz, down ? AIR : PINE, record); } }
      setB(x, t.top + 1, z, down ? AIR : PINE, record);
    } else {
      for (y = t.th + 1; y <= t.top; y++) setB(x, y, z, down ? AIR : WOOD, record);
      for (dx = -2; dx <= 2; dx++) for (dz = -2; dz <= 2; dz++) for (var dy = -2; dy <= 1; dy++) {
        if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 4 || (dx === 0 && dz === 0 && dy <= 0)) continue;
        var yy = t.top + dy; if (!down || getB(x + dx, yy, z + dz) === LEAVES) setB(x + dx, yy, z + dz, down ? AIR : LEAVES, record);
      }
    }
    if (down) setB(x, t.th + 1, z, WOOD, record); // stump
  }
  function chopTree19(t) {
    var R = rs19();
    if (treeDown19(t)) { notify('🌱 This tree is growing back.'); return; }
    if (R.chopKey !== t.key) { R.chopKey = t.key; R.chopT = 0; }
    R.chopT += 0.34;
    snd('break'); burst(t.x, t.th + 2, t.z, '#8a5a2f', 4, 3);
    if (R.chopT < 1.0) { popup(t.x + 0.5, t.th + 3, t.z + 0.5, '🪓 Chopping…', '#ffe14a'); return; }
    R.chopT = 0; R.chopKey = null;
    R.chop[t.key] = Date.now(); saveChop19();
    setTreeBlocks19(t, true, true);
    var logs = 2 + ((h2(t.x, t.z, 77) * 3) | 0);
    addInv(WOOD, logs); if (RPG) { addXp('wood', 25); questEvent('wood', logs); }
    popup(t.x + 0.5, t.th + 3, t.z + 0.5, '🪵 +' + logs + ' logs', '#ffe14a'); snd('treasure');
    refreshTrees19();
  }
  function regrow19() {
    var R = rs19(), now = Date.now(), ch = false;
    for (var k in R.chop) if (now - R.chop[k] > 120000) {
      var p = k.split(','), t = treeAt19(+p[0], +p[1]); delete R.chop[k]; ch = true;
      if (t) { setTreeBlocks19(t, false, false); for (var key in G.edits) { var q = key.split(','); if (Math.abs(+q[0] - t.x) <= 2 && Math.abs(+q[2] - t.z) <= 2 && +q[1] > t.th && G.edits[key] === AIR) { delete G.edits[key]; } } }
    }
    if (ch) { saveChop19(); rebuildAll(); refreshTrees19(); }
  }
  /* ----- terrain meshes ----- */
  var terrMat19 = null, waterMat19 = null, treeMat19 = null;
  function mats19() {
    if (!terrMat19) terrMat19 = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    if (!waterMat19) waterMat19 = new THREE.MeshLambertMaterial({ color: '#3f78c8', transparent: true, opacity: 0.82, flatShading: true });
    if (!treeMat19) treeMat19 = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  }
  function groundColor19(x, z, slope, c) {
    var b = biomeWeights(x, z), bm = biomeAt(Math.round(x), Math.round(z)), h = groundH19(x, z);
    var n = n2(x / 14, z / 14, 45), v = (h2(Math.round(x * 3), Math.round(z * 3), 5) - 0.5) * 0.06;
    var green = [0.22 + n * 0.12 + v, 0.43 + n * 0.16 + v, 0.10 + n * 0.05 + v * 0.5];
    var sand = [0.84 + v, 0.70 + v, 0.43 + v], snow = [0.90 + v * 0.4, 0.93, 0.96];
    var dw = Math.min(1, b.desert), sw = Math.min(1, b.snow) * (1 - dw);
    var col = [0, 1, 2].map(function (i) { return green[i] * (1 - dw - sw) + sand[i] * dw + snow[i] * sw; });
    var pd = pondD20(x, z);
    if (pd < 1.12) col = pd < 1 ? [0.42, 0.40, 0.25] : [0.48, 0.43, 0.25];
    else if (h < SEA + 1.3) col = [0.76, 0.68, 0.46];
    else if (slope > 0.55) { var rt = Math.min(1, (slope - 0.55) * 2.5); var rock = dw > 0.5 ? [0.66, 0.52, 0.32] : [0.48, 0.39, 0.26]; col = col.map(function (q, i) { return q * (1 - rt) + rock[i] * rt; }); }
    if (z < WZ21 - 2) {
      var ww21 = Math.min(1, (WZ21 - 2 - z) / 8);
      var dead21 = [0.30 + n * 0.07 + v, 0.29 + n * 0.06 + v, 0.21 + n * 0.04 + v];
      col = col.map(function (q, i) { return q * (1 - ww21) + dead21[i] * ww21; });
      if (Math.hypot(x - CAMP21.x, z - CAMP21.z) < 9) col = [0.38 + v, 0.32 + v, 0.23 + v];
    }
    var path = path20(x, z);
    if (z <= -7 && z >= CAMP21.z && Math.abs(x - 8.5) < 1.4 && !(z <= FORT.z0 + 1 && z >= FORT.z0 - 1)) path = true;
    if (Math.abs(z - WZ21) < 3) col = onBridge21(x) ? [0.43, 0.31, 0.19] : [0.25 + v, 0.19 + v, 0.12 + v];
    if (x >= 9 && x <= 23) { var pz = 8 + (x - 10) * (-14) / 12; if (Math.abs(z - pz) < 1.1) path = true; }
    if (x > 20 && x < 49 && z > -23 && z < 14 && (Math.abs(z + 6) < 1.0 || Math.abs(x - 29) < 1.0 || Math.abs(x - 36) < 1.0 && z > -6)) path = true;
    if (x >= FORT.x0 && x <= FORT.x1 && Math.abs(x - 8.5) < 1.5 && z >= 0 && z <= FORT.z1) path = true;
    if (path && pd > 1.1) col = [0.57 + v, 0.43 + v, 0.26 + v];
    c.setRGB(col[0], col[1], col[2]);
  }
  function buildTerrain19(cx, cz) {
    mats19();
    var S = 2, x0 = cx * CS, z0 = cz * CS, pos = [], col = [], wpos = [];
    var c = new THREE.Color();
    function H(x, z) { return groundH19(x, z); }
    function tri(a, b, d) {
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1;
      var slope = 1 - Math.abs(ny) / nl;
      var mx = (a[0] + b[0] + d[0]) / 3, mz = (a[2] + b[2] + d[2]) / 3;
      groundColor19(mx, mz, slope, c);
      [a, b, d].forEach(function (p) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); });
    }
    for (var x = x0; x < x0 + CS; x += S) for (var z = z0; z < z0 + CS; z += S) {
      var a = [x, H(x, z), z], b = [x + S, H(x + S, z), z], d = [x + S, H(x + S, z + S), z + S], e = [x, H(x, z + S), z + S];
      tri(a, e, b); tri(b, e, d);
      var wl = pondD20(x + S / 2, z + S / 2) < 1.6 ? POND20.water : SEA + 0.9;
      if (Math.min(a[1], b[1], d[1], e[1]) < wl) {
        wpos.push(x, wl, z, x, wl, z + S, x + S, wl, z, x + S, wl, z, x, wl, z + S, x + S, wl, z + S);
      }
    }
    // skirt under edges not needed
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    var m = new THREE.Mesh(g, terrMat19);
    var w = null;
    if (wpos.length) { var wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.computeVertexNormals(); w = new THREE.Mesh(wg, waterMat19); w.renderOrder = 1; }
    return { t: m, w: w };
  }
  var deadBranch21 = null, deadBranch21b = null;
  function treeMesh19(list) {
    mats19();
    var geos = [], pos = [], col = [];
    var trunk = new THREE.CylinderGeometry(0.22, 0.34, 1, 6); trunk = trunk.toNonIndexed();
    function addGeo(geo, color, mx, my, mz, sx, sy, sz) {
      var p = geo.getAttribute('position'), cc = new THREE.Color(color);
      for (var i = 0; i < p.count; i++) { pos.push(p.getX(i) * sx + mx, p.getY(i) * sy + my, p.getZ(i) * sz + mz); col.push(cc.r, cc.g, cc.b); }
    }
    var canopy = new THREE.IcosahedronGeometry(1, 0).toNonIndexed();
    var cone = new THREE.ConeGeometry(1, 1, 6).toNonIndexed();
    var stump = new THREE.CylinderGeometry(0.34, 0.38, 0.5, 6).toNonIndexed();
    list.forEach(function (t) {
      var gy = groundH19(t.x + 0.5, t.z + 0.5);
      if (treeDown19(t)) { addGeo(stump, '#7a5230', t.x + 0.5, gy + 0.25, t.z + 0.5, 1, 1, 1); return; }
      var hgt = t.top - t.th;
      if (t.z < WZ21) {
        addGeo(trunk, '#5d5043', t.x + 0.5, gy + hgt / 2, t.z + 0.5, 1, hgt, 1);
        if (!deadBranch21) { deadBranch21 = new THREE.CylinderGeometry(0.08, 0.16, 1, 5).toNonIndexed(); deadBranch21.rotateZ(0.85); }
        addGeo(deadBranch21, '#5d5043', t.x + 0.05, gy + hgt * 0.65, t.z + 0.5, 1, 1.8, 1);
        if (!deadBranch21b) { deadBranch21b = new THREE.CylinderGeometry(0.07, 0.14, 1, 5).toNonIndexed(); deadBranch21b.rotateZ(-0.8); }
        addGeo(deadBranch21b, '#56493d', t.x + 0.95, gy + hgt * 0.8, t.z + 0.5, 1, 1.5, 1);
        return;
      }
      addGeo(trunk, '#7a5230', t.x + 0.5, gy + hgt / 2, t.z + 0.5, 1, hgt, 1);
      if (t.kind === 'pine') {
        addGeo(cone, '#2f6b3a', t.x + 0.5, gy + hgt * 0.55, t.z + 0.5, 2.0, 3.2, 2.0);
        addGeo(cone, '#357a40', t.x + 0.5, gy + hgt * 0.9, t.z + 0.5, 1.5, 2.8, 1.5);
        if (biomeAt(t.x, t.z) === 'snow') {
          addGeo(cone, '#eef3f5', t.x + 0.5, gy + hgt * 0.55 + 0.65, t.z + 0.5, 1.22, 1.95, 1.22);
          addGeo(cone, '#f4f7f8', t.x + 0.5, gy + hgt * 0.9 + 0.6, t.z + 0.5, 0.86, 1.65, 0.86);
        }
      } else {
        var r = 1.9 + h2(t.x, t.z, 9) * 0.6;
        addGeo(canopy, '#4c8a2e', t.x + 0.5, gy + hgt + 0.4, t.z + 0.5, r, r * 0.85, r);
        addGeo(canopy, '#5a9a34', t.x + 0.9, gy + hgt - 0.3, t.z + 0.2, r * 0.6, r * 0.5, r * 0.6);
      }
    });
    // rocks, cacti and small flowers
    var rock = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
    if (list._rocks) list._rocks.forEach(function (r) { addGeo(rock, r[4] || '#85857a', r[0], r[1], r[2], r[3], r[3] * 0.7, r[3]); });
    if (list._cacti && list._cacti.length) {
      var cac = new THREE.CylinderGeometry(0.8, 1, 1, 6).toNonIndexed();
      var elbow = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
      list._cacti.forEach(function (q) {
        var x = q[0], y = q[1], z = q[2], h = q[3];
        addGeo(cac, '#4f8050', x, y + h / 2, z, 0.34, h, 0.34);
        addGeo(elbow, '#578a51', x - 0.48, y + h * 0.43, z, 0.42, 0.18, 0.19);
        addGeo(cac, '#578a51', x - 0.76, y + h * 0.43 + 0.4, z, 0.19, 0.95, 0.19);
        addGeo(elbow, '#4a7848', x + 0.45, y + h * 0.57, z, 0.4, 0.17, 0.18);
        addGeo(cac, '#4a7848', x + 0.72, y + h * 0.57 + 0.32, z, 0.18, 0.78, 0.18);
      });
    }
    if (list._flowers && list._flowers.length) list._flowers.forEach(function (f) { addGeo(canopy, f[3], f[0], f[1] + 0.12, f[2], 0.22, 0.18, 0.22); });
    if (list._ruins) {
      var ruin = new THREE.CylinderGeometry(0.42, 0.55, 1, 5).toNonIndexed();
      list._ruins.forEach(function (q) {
        for (var ri = 0; ri < 3; ri++) { var rh = ri === 1 ? 0.8 : ri === 0 ? 2.6 : 1.8; addGeo(ruin, ri === 1 ? '#77736a' : '#888378', q[0] + ri * 1.3, q[1] + rh / 2, q[2], 1, rh, 1); }
      });
    }
    if (!pos.length) return null;
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return new THREE.Mesh(g, treeMat19);
  }
  function chunkTrees19(cx, cz) {
    var list = treeList19(cx * CS, cz * CS, cx * CS + CS, cz * CS + CS).filter(function (t) { return treeDown19(t) || getB(t.x, t.th + 2, t.z) === WOOD; });
    var rocks = [], cacti = [], flowers = [];
    var vs = villagesNear18(cx * CS + 8, cz * CS + 8, 32);
    for (var x = cx * CS; x < cx * CS + CS; x++) for (var z = cz * CS; z < cz * CS + CS; z++) {
      var rr = h2(x, z, 91), cr = h2(x, z, 93), fr = h2(x, z, 94);
      if (rr <= 0.985 && cr <= 0.965 && fr <= 0.975) continue;
      if (heightAt(x, z) <= SEA + 1 || (x >= FORT.x0 - 2 && x <= FORT.x1 + 2 && z >= FORT.z0 - 2 && z <= FORT.z1 + 2)) continue;
      if (pondD20(x + 0.5, z + 0.5) < 1.3 || path20(x + 0.5, z + 0.5)) continue;
      var inV = false;
      for (var vi = 0; vi < vs.length; vi++) { var vv = vs[vi]; if (vv.key === 'starter' ? (x >= 18 && x <= 50 && z >= -24 && z <= 14) : (Math.abs(x - vv.x) < 18 && Math.abs(z - vv.z) < 18)) { inV = true; break; } }
      if (inV) continue;
      var bm = biomeAt(x, z), gy = groundH19(x + 0.5, z + 0.5);
      if (Math.abs(z - WZ21) < 6) continue;
      if (z < WZ21) {
        if (Math.hypot(x - CAMP21.x, z - CAMP21.z) < 22) continue;
        if (rr > 0.975 || cr > 0.98) rocks.push([x + 0.5, gy + 0.2, z + 0.5, 0.6 + h2(x, z, 92) * 0.8, '#66645e']);
        continue;
      }
      if (rr > 0.985) rocks.push([x + 0.5, gy + 0.2, z + 0.5, 0.6 + h2(x, z, 92) * 0.6, bm === 'desert' ? '#aa8b62' : bm === 'snow' ? '#b8c0c4' : '#85857a']);
      else if (bm === 'desert' && cr > 0.965) cacti.push([x + 0.5, gy, z + 0.5, 1.8 + h2(x, z, 33) * 1.2]);
      else if (bm === 'forest' && fr > 0.975) flowers.push([x + 0.5, gy, z + 0.5, fr > 0.992 ? '#f4e8a0' : fr > 0.983 ? '#e8d44d' : '#d9e8c8']);
    }
    if (cz * CS < WZ21) {
      for (var wx21 = cx * CS; wx21 < cx * CS + CS; wx21++) for (var wz21 = cz * CS; wz21 < cz * CS + CS; wz21++) {
        if (wz21 >= WZ21 - 7 || Math.hypot(wx21 - CAMP21.x, wz21 - CAMP21.z) < 23) continue;
        var wh = h2(wx21, wz21, 121);
        if (wh > 0.985 && wz21 % 2 === 0) rocks.push([wx21 + 0.5, groundH19(wx21 + 0.5, wz21 + 0.5) + 0.15, wz21 + 0.5, 0.7, '#6d6a62']);
        if (wh > 0.996) {
          var ry = groundH19(wx21 + 0.5, wz21 + 0.5);
          list._ruins = list._ruins || [];
          list._ruins.push([wx21 + 0.5, ry, wz21 + 0.5]);
        }
      }
    }
    list._rocks = rocks; list._cacti = cacti; list._flowers = flowers;
    return treeMesh19(list);
  }
  function refreshTrees19() {
    if (!G || !G.chunks) return;
    Object.keys(G.chunks).forEach(function (k) {
      var ch = G.chunks[k], p = k.split(',');
      if (ch.trees19) { scene.remove(ch.trees19); ch.trees19.geometry.dispose(); }
      ch.trees19 = chunkTrees19(+p[0], +p[1]); if (ch.trees19) scene.add(ch.trees19);
    });
  }
  /* ----- fort ----- */
  function fortGen19(x0, z0, put) {
    if (x0 > FORT.x1 + 6 || x0 + CS < FORT.x0 - 6 || z0 > FORT.z1 + 6 || z0 + CS < FORT.z0 - 6) return;
    var Y = fortY19(), x, z, y;
    function P(x, y, z, id) { put(x, y, z, id); }
    for (x = FORT.x0; x <= FORT.x1; x++) for (z = FORT.z0; z <= FORT.z1; z++) {
      var edge = x === FORT.x0 || x === FORT.x1 || z === FORT.z0 || z === FORT.z1;
      if (!edge) continue;
      var gate = z === FORT.z1 && x >= 7 && x <= 9;
      var corner = (x <= FORT.x0 + 2 || x >= FORT.x1 - 2) && (z <= FORT.z0 + 2 || z >= FORT.z1 - 2);
      if (corner) continue;
      if (gate) { for (y = 1; y <= 3; y++) P(x, Y + y, z, AIR); P(x, Y + 4, z, PLANKS); continue; }
      for (y = 1; y <= 4; y++) P(x, Y + y, z, WOOD);
      if ((x + z) % 2 === 0) P(x, Y + 5, z, WOOD);
    }
    // corner watchtowers with stairs
    [[FORT.x0, FORT.z0], [FORT.x1 - 2, FORT.z0], [FORT.x0, FORT.z1 - 2], [FORT.x1 - 2, FORT.z1 - 2]].forEach(function (c) {
      for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) {
        var e = a === 0 || a === 2 || b === 0 || b === 2;
        for (var yy = 1; yy <= 7; yy++) P(c[0] + a, Y + yy, c[1] + b, e ? WOOD : AIR);
        P(c[0] + a, Y + 8, c[1] + b, e && (a + b) % 2 === 0 ? WOOD : PLANKS);
      }
      // stairs: spiral of planks inside
      var steps = [[1, 0, 1], [1, 1, 2], [0, 1, 3], [0, 0, 4], [1, 0, 5], [1, 1, 6]];
      steps.forEach(function (s) { P(c[0] + s[0], Y + s[2], c[1] + s[1], PLANKS); });
      // doorway toward inside
      var ix = c[0] === FORT.x0 ? c[0] + 2 : c[0], iz = c[1] === FORT.z0 ? c[1] + 2 : c[1];
      P(ix, Y + 1, iz, AIR); P(ix, Y + 2, iz, AIR);
    });
    function shop(hx, hz, roof, sign) {
      for (var a = 0; a < 6; a++) for (var b = 0; b < 5; b++) {
        var e = a === 0 || a === 5 || b === 0 || b === 4;
        P(hx + a, Y, hz + b, PLANKS);
        for (var h = 1; h <= 3; h++) P(hx + a, Y + h, hz + b, e ? PLANKS : AIR);
      }
      for (var r = 0; r < 3; r++) for (var a2 = r; a2 < 6 - r; a2++) for (var b2 = -1 + r; b2 < 6 - r; b2++) P(hx + a2, Y + 4 + r, hz + b2, roof);
      P(hx + 2, Y + 1, hz + 4, AIR); P(hx + 2, Y + 2, hz + 4, AIR); P(hx + 3, Y + 1, hz + 4, AIR); P(hx + 3, Y + 2, hz + 4, AIR);
      P(hx + 1, Y + 2, hz + 4, GLASS); P(hx + 4, Y + 2, hz + 4, GLASS);
      // counter
      for (var cx = 1; cx <= 4; cx++) P(hx + cx, Y + 1, hz + 2, sign);
      P(hx + 5, Y + 1, hz + 1, LANTERN);
    }
    shop(-5, -3, BRICK, WOOD); // General Store (west)
    shop(11, -3, PLANKS, BRICK); // Fletcher (east)
    // gate lanterns
    P(6, Y + 1, FORT.z1 - 1, LANTERN); P(10, Y + 1, FORT.z1 - 1, LANTERN);
  }
  var NPCS19 = [
    { id: 'store19', name: '🏪 General Store · Shopkeeper Sam', x: -2.5, z: -1.5 },
    { id: 'fletch19', name: '🏹 Fletcher Fern', x: 13.5, z: -1.5 }
  ];
  function buildNpcs19() {
    var R = rs19(); if (R.built || !scene) return; R.built = true;
    NPCS19.forEach(function (n) {
      var a = makeRemoteAvatar();
      a.beacon.visible = false; a.children.forEach(function (c) { if (c.geometry && c.geometry.type === 'TorusGeometry') c.visible = false; });
      a.tank.visible = false; a.wings.visible = false;
      a.remove(a.tag); a.tag = makeNametag(n.name); a.tag.position.y = 2.3; a.add(a.tag);
      a.position.set(n.x, fortY19() + 1, n.z); a.rotation.y = 0; scene.add(a); R.npcs.push(a);
    });
  }
  function near19() {
    var p = G.player, best = null;
    NPCS19.forEach(function (n) { if (Math.hypot(n.x - p.x, n.z - p.z) < 3.6 && Math.abs(p.y - (fortY19() + 1)) < 4) best = n; });
    return best;
  }
  function open19(n) {
    ensureRpgUI(); if (!RPG) rpgLoad();
    rpgPanel.dataset.tab = n.id; G.paused = true; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    rpgPanel.classList.add('show'); render19('');
  }
  function render19(msg) {
    var tab = rpgPanel.dataset.tab, h = '<div class="b3-rpg-card"><button type="button" class="b3-rpg-x" data-rx="close">✖</button><div class="b3-rpg-gold">🪙 ' + RPG.gold + ' gold</div>';
    if (tab === 'store19') {
      h += '<h3>🏪 General Store</h3><p>"Welcome! Supplies for builders and defenders!"</p>';
      h += '<b>Buy</b><div class="b3-shop">' + [['planks', '🟫 5 Planks', 2], ['stone', '⬜ 5 Stone', 2], ['glass', '🪟 5 Glass', 3], ['food', '🍞 Bread (+3 ❤️)', 2], ['arrows', '➶ 10 Arrows', 2], ['bsword', '🗡️ Steel Sword', 25]].map(function (s) { return '<button type="button" data-rx="s19buy" data-it="' + s[0] + '">' + s[1] + ' · ' + s[2] + ' 🪙</button>'; }).join('') + '</div>';
      h += '<b>Sell</b><div class="b3-shop"><button type="button" data-rx="s19sell" data-it="logs">🪵 Sell 1 log → 1 🪙 (' + (G.inv[WOOD] || 0) + ')</button><button type="button" data-rx="s19sell" data-it="logs5">🪵 Sell 5 logs → 6 🪙</button></div>';
      h += '<b>Trade</b><div class="b3-shop"><button type="button" data-rx="s19planks">🪵 1 log → 4 Planks</button></div>';
    } else {
      var fl = lvl('fletch'), wc = lvl('wood');
      h += '<h3>🏹 Fletcher Fern</h3><p>"Bring me logs and I\'ll make you a bow!"</p><p>Fletching level ' + fl + ' · Woodcutting level ' + wc + ' · 🪵 ' + (G.inv[WOOD] || 0) + ' logs · ➶ ' + (G.inv[ARROW] || 0) + ' arrows · Bow: ' + (RPG.bow ? bowName19(RPG.bow) : 'none') + '</p>';
      h += '<div class="b3-shop"><button type="button" data-rx="f19" data-it="short">🏹 Shortbow · 3 logs</button><button type="button" data-rx="f19" data-it="arrows">➶ 10 Arrows · 1 log</button>' +
        '<button type="button" data-rx="f19" data-it="oak"' + (fl < 5 ? ' disabled' : '') + '>🏹 Oak Bow · 4 logs' + (fl < 5 ? ' (Fletching 5)' : '') + '</button>' +
        '<button type="button" data-rx="f19" data-it="willow"' + (fl < 10 ? ' disabled' : '') + '>🏹 Willow Bow · 5 logs' + (fl < 10 ? ' (Fletching 10)' : '') + '</button></div>';
    }
    if (msg) h += '<p>' + esc(msg) + '</p>';
    h += '</div>'; rpgPanel.innerHTML = h;
  }
  function learnShop19(kind) {
    if (!global.KidsLearn || !KidsLearn.supported(opts.grade, !!opts.adult)) return '';
    return '<div class="learn-shop"><p>' + (kind === 'store' ? '🏪 Bonus challenge: help the shopkeeper with money.' : '🏹 Bonus challenge: answer a question to craft a better bow.') + '</p><button type="button" class="learn-btn" data-learn-shop="' + kind + '">' + (kind === 'store' ? '🪙 Try money challenge' : '🏹 Try bow challenge') + '</button> <small>(optional)</small></div>';
  }
  function openLearnShop19(kind) {
    var store = kind === 'store';
    KidsLearn.gameDialog({
      grade: opts.grade, kind: kind,
      title: store ? '🏪 General Store challenge' : '🏹 Fletcher challenge',
      intro: store ? 'Help the shopkeeper to earn bonus gold.' : 'Help Fern make a better bow.',
      onWin: function () {
        if (!G || !RPG) return '';
        G.learnWins = G.learnWins || { store: 0, fletcher: 0 };
        var rewarded = G.learnWins[kind] < (store ? 3 : 1), msg;
        if (store) {
          if (rewarded) { RPG.gold += 2; msg = 'You earned 2 bonus gold coins.'; }
          else msg = 'Great counting! You earned your store bonus for this visit.';
        } else {
          if (rewarded) {
            if ((RPG.bow || 0) < 3) { RPG.bow = (RPG.bow || 0) + 1; msg = 'Fern made you a ' + bowName19(RPG.bow) + '! +30 Fletching XP.'; }
            else { addInv(ARROW, 5); msg = 'Fern gave you 5 arrows! +30 Fletching XP.'; }
            addXp('fletch', 30);
          } else msg = 'Great work! You earned your Fletcher bonus for this visit.';
        }
        if (rewarded) G.learnWins[kind]++;
        rpgSave(); renderHotbar();
        return msg;
      },
      onClose: function () { if (G && rpgPanel && rpgPanel.classList.contains('show')) render19(''); }
    });
  }
  function bowName19(b) { return b >= 3 ? 'Willow Bow' : b === 2 ? 'Oak Bow' : 'Shortbow'; }
  function click19(a, b) {
    var R = rs19(), it = b.getAttribute('data-it'), msg = '';
    function logs(n) { return (G.inv[WOOD] || 0) >= n; }
    if (a === 's19buy') {
      l2buy(it, 'store'); return;
      var cost = { planks: 2, stone: 2, glass: 3, food: 2, arrows: 2, bsword: 25 }[it];
      if (RPG.gold < cost) msg = 'Not enough gold!';
      else { RPG.gold -= cost; if (it === 'planks') addInv(PLANKS, 5); if (it === 'stone') addInv(STONE, 5); if (it === 'glass') addInv(GLASS, 5); if (it === 'food') addInv(FOOD, 1); if (it === 'arrows') addInv(ARROW, 10); if (it === 'bsword') RPG.bsword = 1; msg = '🛒 Bought!'; snd('good'); }
    } else if (a === 's19sell') {
      var n = it === 'logs5' ? 5 : 1;
      if (!logs(n)) msg = 'You need ' + n + ' logs. Chop some trees!'; else { G.inv[WOOD] -= n; RPG.gold += n === 5 ? 6 : 1; msg = 'Sold!'; snd('good'); }
    } else if (a === 's19planks') {
      if (!logs(1)) msg = 'You need a log.'; else { G.inv[WOOD] -= 1; addInv(PLANKS, 4); msg = 'Made 4 planks!'; snd('good'); }
    } else if (a === 'f19') {
      l2craft(it); return;
      var need = { short: 3, arrows: 1, oak: 4, willow: 5 }[it];
      if (it === 'oak' && lvl('fletch') < 5) msg = 'Need Fletching level 5.';
      else if (it === 'willow' && lvl('fletch') < 10) msg = 'Need Fletching level 10.';
      else if (!logs(need)) msg = 'You need ' + need + ' logs. Chop some trees! 🌳';
      else {
        G.inv[WOOD] -= need;
        if (it === 'arrows') { addInv(ARROW, 10); addXp('fletch', 15); msg = '➶ Made 10 arrows!'; }
        else { var tier = it === 'willow' ? 3 : it === 'oak' ? 2 : 1; RPG.bow = Math.max(RPG.bow || 0, tier); addXp('fletch', 20 * tier); msg = '🏹 Made a ' + bowName19(tier) + '! Select the Bow in your hotbar.'; }
        snd('good');
      }
    }
    rpgSave(); renderHotbar(); render19(msg);
  }
  /* ----- combat: bow + foes ----- */
  /* ---------- BQ3D-22: charged bow and recoverable local arrows ---------- */
  var bowDraw22 = null;
  function isBow22() { return !!G && !G.tank && HOTBAR[G.sel] === BOW; }
  function bowTone22(full) {
    try {
      if (!G || G.muted) return;
      AC = AC || new (global.AudioContext || global.webkitAudioContext)();
      var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
      o.type = full ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(full ? 440 : 650, t);
      o.frequency.exponentialRampToValueAtTime(full ? 990 : 900, t + 0.12);
      g.gain.setValueAtTime(full ? 0.18 : 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (full ? 0.25 : 0.12));
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.28);
    } catch (err) {}
  }
  function beginBow22(kind, id) {
    if (!G || G.paused) return;
    if (!RPG || !RPG.bow) { notify('🏹 Make a bow at the Fletcher in the fort!'); return; }
    if (!(G.inv[ARROW] > 0)) { notify('➶ No arrows! Make some at the Fletcher.'); return; }
    cancelBow22();
    bowDraw22 = { kind: kind, id: id, start: performance.now(), full: false, game: G };
    updateBowDraw22();
  }
  function cancelBow22() {
    bowDraw22 = null;
    if (UI && UI.draw22) UI.draw22.style.display = 'none';
  }
  function updateBowDraw22() {
    if (!bowDraw22) return;
    var B = bowDraw22;
    if (!G || B.game !== G || G.paused || !isBow22()) { cancelBow22(); return; }
    var elapsed = (performance.now() - B.start) / 1000, f = Math.min(1, elapsed);
    if (!UI.draw22) {
      UI.draw22 = el('div', 'b3-draw22', '<div class="b3-draw22-track"><i></i></div><span></span>');
      UI.root.appendChild(UI.draw22);
    }
    var m = UI.draw22;
    m.style.display = 'block';
    m.querySelector('i').style.width = Math.round(f * 100) + '%';
    var label = f >= 1 ? 'Full draw!' : 'Drawing…';
    if (m.querySelector('span').textContent !== label) m.querySelector('span').textContent = label;
    m.classList.toggle('full', f >= 1);
    if (f >= 1 && !B.full) { B.full = true; bowTone22(true); }
  }
  function finishBow22(fire) {
    var B = bowDraw22;
    if (!B) return;
    cancelBow22();
    if (fire && G && B.game === G && !G.paused && isBow22()) {
      shootBow19(performance.now() - B.start >= 1000);
      G.shots8 = (G.shots8 || 0) + 1;
    }
  }
  function bowFraction22() { return bowDraw22 ? Math.min(1, (performance.now() - bowDraw22.start) / 1000) : 0; }
  function mouseUp22(e) {
    if (e.button === 0 && bowDraw22 && bowDraw22.kind === 'mouse') finishBow22(e.type !== 'pointercancel');
  }
  function blur22() { cancelBow22(); lastDown22 = 0; }

  function shootBow19(charged) {
    var R = rs19();
    if (!RPG || !RPG.bow) { notify('🏹 Make a bow at the Fletcher in the fort!'); return; }
    if (!(G.inv[ARROW] > 0)) { notify('➶ No arrows! Make some at the Fletcher.'); return; }
    charged = charged === true;
    G.inv[ARROW]--; renderHotbar();
    var p = G.player, d = lookVec();
    var mat = new THREE.MeshLambertMaterial({ color: charged ? '#ffe066' : '#c8a060' });
    var m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.9), mat);
    var feathers = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.2), new THREE.MeshLambertMaterial({ color: '#e84b3c' }));
    feathers.position.z = 0.35; m.add(feathers);
    if (charged) mat.emissive.set('#665500');
    scene.add(m);
    var sp = charged ? 26 * 1.8 : 26;
    R.arrows.push({ m: m, x: p.x + d[0], y: p.y + 1.4 + d[1], z: p.z + d[2], vx: d[0] * sp, vy: d[1] * sp + (charged ? 0.5 : 1.5), vz: d[2] * sp, t: 0, dmg: 3 + RPG.bow * 2 + (charged ? 3 : 0), charged: charged, sx: p.x, sz: p.z });
    snd('swoosh'); swing();
  }
  function removeArrow22(a) {
    if (scene) scene.remove(a.m);
    a.m.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  }
  function restArrow22(a, hit, timedOut) {
    var R = rs19(); R.resting = R.resting || [];
    var x = a.x, y = a.y, z = a.z, ground = groundAt19(x, z);
    if (hit || timedOut) {
      if (y < -5) { removeArrow22(a); return; }
      if (hit && a.hitY != null) { y = a.hitY; }
      else {
        var floor = ground;
        for (var yy = Math.floor(y); yy >= Math.floor(ground); yy--) {
          var id = getB(Math.floor(x), yy, Math.floor(z));
          if (solid(id)) { floor = Math.max(floor, yy + 1); break; }
        }
        y = floor;
      }
      y += 0.15;
      a.m.rotation.set(0, Math.atan2(a.vx, a.vz), 0);
    } else if (a.y < ground - 0.1) {
      y = ground + 0.15;
    } else {
      // Keep the shaft visible outside the block or tree it struck.
      x = a.px; y = a.py; z = a.pz;
    }
    a.x = x; a.y = y; a.z = z; a.age = 0;
    a.m.position.set(x, y, z);
    R.resting.push(a);
    R.lastRest22 = { x: x, y: y, z: z, dist: Math.hypot(x - a.sx, z - a.sz), charged: a.charged, dmg: a.dmg };
    while (R.resting.length > 60) removeArrow22(R.resting.shift());
  }
  function updateResting22(dt) {
    var R = rs19(); if (!R.resting || !G || G.paused) return;
    var p = G.player;
    for (var i = R.resting.length - 1; i >= 0; i--) {
      var a = R.resting[i]; a.age += dt;
      if (a.age >= 30) { removeArrow22(a); R.resting.splice(i, 1); continue; }
      if (Math.hypot(p.x - a.x, p.z - a.z) <= 1.5 && a.y >= p.y - 1.5 && a.y <= p.y + 2.5) {
        removeArrow22(a); R.resting.splice(i, 1);
        addInv(ARROW, 1); bowTone22(false);
        popup(p.x, p.y + 2.2, p.z, '+1 arrow', '#fff3a0');
        notify('➶ +1 arrow');
        continue;
      }
      if (a.age >= 25) {
        var opacity = Math.max(0, (30 - a.age) / 5);
        a.m.traverse(function (o) { if (o.material) { o.material.transparent = true; o.material.opacity = opacity; } });
      }
    }
  }
  function updateArrows19(dt) {
    var R = rs19();
    for (var i = R.arrows.length - 1; i >= 0; i--) {
      var a = R.arrows[i];
      var nsub = Math.max(1, Math.ceil(dt / (a.charged ? 0.01 : 0.02))), sdt = dt / nsub, gone = false, hit = false, timedOut = false;
      for (var ss = 0; ss < nsub && !gone; ss++) {
      a.px = a.x; a.py = a.y; a.pz = a.z;
      a.t += sdt; a.vy -= (a.charged ? 4 : 12) * sdt;
      a.x += a.vx * sdt; a.y += a.vy * sdt; a.z += a.vz * sdt;
      a.m.position.set(a.x, a.y, a.z); a.m.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);
      for (var j = 0; j < R.foes.length; j++) { var f = R.foes[j]; if (f.hp > 0 && Math.hypot(f.x - a.x, f.z - a.z) < 0.9 + (f.boss ? 0.6 : 0) && a.y > f.y - 0.2 && a.y < f.y + (f.boss ? 3 : 2)) { hurtFoe19(f, a.dmg); hit = true; a.hitY = f.y; break; } }
      if (!hit) { var mob = allMobs().filter(function (m) { return m.hp > 0 && Math.hypot(m.x - a.x, m.z - a.z) < 0.9 + m.size * 0.4 && Math.abs(m.y + m.size * 0.4 - a.y) < 1.2 + m.size * 0.4; })[0]; if (mob) { hitMob(mob, a.dmg); hit = true; a.hitY = mob.y; } }
      var gb = getB(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z)); R.lastArrow = [+a.x.toFixed(2), +a.y.toFixed(2), +a.z.toFixed(2), hit, a.t.toFixed(2), gb, +groundAt19(a.x, a.z).toFixed(2)];
      var blocked = a.y < groundAt19(a.x, a.z) - 0.1 || (solid(gb) && !isGround19(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z), gb));
      if (hit || a.t > 4 || blocked) { gone = true; timedOut = !hit && !blocked && a.t > 4; }
      }
      if (gone) { R.arrows.splice(i, 1); restArrow22(a, hit, timedOut); }
    }
    updateResting22(dt);
  }
  function mkFoe19(boss) {
    var g = new THREE.Group();
    var skin = boss ? '#8a5a3a' : '#6fae3a', s = boss ? 1.6 : 1;
    var body = box(0.6, 0.7, 0.35, boss ? '#6a3a8a' : '#a0402a'); body.position.y = 0.75; g.add(body);
    var head = box(0.5, 0.45, 0.45, skin); head.position.y = 1.32; g.add(head);
    [-1, 1].forEach(function (sd) { var ear = box(0.25, 0.1, 0.08, skin); ear.position.set(sd * 0.36, 1.38, 0); g.add(ear); var eye = box(0.08, 0.08, 0.04, '#fff36a'); eye.position.set(sd * 0.12, 1.36, -0.24); g.add(eye); var leg = box(0.2, 0.4, 0.22, '#3a5a2a'); leg.position.set(sd * 0.16, 0.2, 0); g.add(leg); });
    var club = box(0.12, 0.6, 0.12, '#7a5230'); club.position.set(0.45, 0.9, -0.2); g.add(club);
    g.scale.set(s, s, s);
    scene.add(g);
    return g;
  }
  function spawnWave19() {
    var R = rs19();
    if (R.phase === 'idle' || !anyWild21()) return;
    var w = R.wave, boss = w % 5 === 0;
    var n = Math.min(14, 2 + w);
    for (var i = 0; i < n + (boss ? 1 : 0); i++) {
      var isBoss = boss && i === n;
      var sp = findSpot21(CAMP21.x, CAMP21.z - 2, 9, 18);
      if (!sp) continue;
      if (isBoss && !freeSpot21({boss:true}, sp.x, sp.z)) continue;
      var hp = isBoss ? 40 + w * 6 : 6 + w;
      R.foes.push({ id: w + '-' + i + '-' + Math.floor(Math.random() * 1e5), mesh: mkFoe19(isBoss), x: sp.x, z: sp.z, y: sp.y, hp: hp, max: hp, sp: isBoss ? 1.1 : 1.3 + w * 0.12, boss: isBoss, atk: 0 });
    }
    R.phase = 'fight';
    notify('⚔️ Wave ' + w + ' is coming!' + (boss ? ' 👹 Boss!' : ''));
  }
  function hurtFoe19(f, dmg) {
    if (!f || f.hp <= 0) return;
    var R = rs19();
    if (MP && MP.role === 'client') { mpSend({ t: 'fhit19', id: f.id, d: dmg }); }
    f.hp -= dmg; popup(f.x, f.y + 2, f.z, '-' + dmg, '#ffffff'); snd('hit');
    burst(Math.floor(f.x), Math.floor(f.y + 1), Math.floor(f.z), '#b0ff70', 4, 3);
    if (f.hp <= 0) {
      scene.remove(f.mesh); R.foes.splice(R.foes.indexOf(f), 1); R.kills++;
      var gold = f.boss ? 25 : 2 + Math.floor(Math.random() * 3);
      if (RPG) { RPG.gold += gold; addXp('combat', f.boss ? 60 : 12); rpgSave(); }
      popup(f.x, f.y + 2.6, f.z, '+' + gold + ' 🪙', '#ffe14a');
    }
  }
  function foeInFront19() {
    var R = rs19(), p = G.player, d = lookVec(), best = null, bd = 4;
    R.foes.forEach(function (f) { var dx = f.x - p.x, dz = f.z - p.z, dist = Math.hypot(dx, dz); if (dist > bd + (f.boss ? 1 : 0)) return; var dot = (dx * d[0] + dz * d[2]) / (dist || 1); if (dot > 0.3 || dist < 1.6) { bd = dist; best = f; } });
    return best;
  }
  function swordHit19() {
    var f = foeInFront19(); if (!f) return false;
    var sel = HOTBAR[G.sel];
    hurtFoe19(f, sel === BSWORD || RPG && RPG.bsword && sel === SWORD ? 7 : sel === SWORD ? 4 : 2); swing(); snd('swoosh');
    return true;
  }
  function clearFoes19() { var R = rs19(); R.foes.forEach(function (f) { scene.remove(f.mesh); }); R.foes = []; }
  function resetWaves19(msg) { var R = rs19(); clearFoes19(); R.gate = R.gateMax; R.phase = 'break'; R.timer = 15; notify(msg); }
  function pausedWaves19() { return G.paused; }
  function updateWaves19(dt) {
    var R = rs19(); if (!G || !scene) return;
    buildNpcs19();
    updateArrows19(dt);
    R.treeT -= dt; if (R.treeT <= 0) { R.treeT = 5; regrow19(); }
    var client = MP && MP.role === 'client';
    if (!client && R.phase !== 'idle' && !pausedWaves19()) {
      if (R.phase === 'break') {
        R.timer -= dt;
        if (R.timer <= 0) { R.wave++; spawnWave19(); }
      } else {
        R.foes.forEach(function (f) {
          var tg = wildTarget21(f.x, f.z);
          if (tg && Math.hypot(tg.x - CAMP21.x, tg.z - CAMP21.z) < 60) {
            if (!attack21(f, tg, f.boss ? 2 : 1.4, dt)) steer21(f, tg.x, tg.z, f.sp, dt, 0.8);
          } else steer21(f, CAMP21.x, CAMP21.z, f.sp, dt, 2);
        });
        if (G.hp <= 1 && R.foes.length) { /* gentle */ }
        if (!R.foes.length && R.phase === 'fight') { R.phase = 'break'; R.timer = 20; R.gate = Math.min(R.gateMax, R.gate + 10); if (RPG) { RPG.gold += 5 + R.wave * 2; rpgSave(); } notify('🎉 Wave ' + R.wave + ' cleared! +' + (5 + R.wave * 2) + ' gold'); }
      }
    }
    if (!client) {
      if (MP && MP.role === 'host') { R.syncT -= dt; if (R.syncT <= 0) { R.syncT = 0.25; mpBroadcast({ t: 'wv19', w: R.wave, ph: R.phase, tm: Math.ceil(R.timer), g: R.gate, f: R.foes.map(function (f) { return [f.id, +f.x.toFixed(1), +f.z.toFixed(1), f.hp, f.boss ? 1 : 0]; }) }); } }
    }
    if (client && R.net) {
      var seen = {};
      R.net.f.forEach(function (a) { seen[a[0]] = 1; var f = R.foes.filter(function (q) { return q.id === a[0]; })[0]; if (!f) { f = { id: a[0], mesh: mkFoe19(!!a[4]), boss: !!a[4], hp: a[3], x: a[1], z: a[2] }; R.foes.push(f); } f.tx = a[1]; f.tz = a[2]; f.hp = a[3]; });
      for (var i = R.foes.length - 1; i >= 0; i--) if (!seen[R.foes[i].id]) { scene.remove(R.foes[i].mesh); R.foes.splice(i, 1); }
      R.foes.forEach(function (f) { f.x += (f.tx - f.x) * Math.min(1, dt * 6); f.z += (f.tz - f.z) * Math.min(1, dt * 6); });
      R.wave = R.net.w; R.phase = R.net.ph; R.timer = R.net.tm; R.gate = R.net.g;
    }
    R.foes.forEach(function (f) { f.y = (MP && MP.role === 'client') ? groundAt19(f.x, f.z) : (f.y != null && isFinite(f.y) ? f.y : groundAt19(f.x, f.z)); f.mesh.position.set(f.x, f.y, f.z); var p = G.player; f.mesh.rotation.y = Math.atan2(-(p.x - f.x), -(p.z - f.z)); });
    if (!R.hud && UI && UI.root) { R.hud = el('div', 'b3-wave19', ''); UI.root.appendChild(R.hud); }
    if (R.hud) {
      var s = R.phase === 'fight' ? '⚔️ Wave ' + R.wave + ' · ' + R.foes.length + ' left' : R.phase === 'break' ? '🛡️ Wave ' + (R.wave + 1) + ' in ' + Math.ceil(R.timer) + 's' : '';
      if (HOTBAR[G.sel] === BOW) s += (s ? ' · ' : '') + '➶ ' + (G.inv[ARROW] || 0);
      R.hud.style.display = s ? '' : 'none';
      if (R.hud.textContent !== s) R.hud.textContent = s;
    }
  }
  function applyWaveNet19(d) { rs19().net = d; }
  function hostFoeHit19(d) { var f = rs19().foes.filter(function (q) { return q.id === d.id; })[0]; if (f) hurtFoe19(f, Math.max(1, Math.min(12, d.d | 0))); }
  function snapGround19() {
    if (!G || !G.player) return;
    var p = G.player;
    var gh = groundAt19(p.x, p.z);
    // stand on placed/built blocks above ground if present
    var fy = Math.floor(p.y - 0.05);
    for (var y = Math.floor(p.y + 0.3); y >= Math.floor(gh); y--) { var id = getB(Math.floor(p.x), y, Math.floor(p.z)); if (solid(id) && !isGround19(Math.floor(p.x), y, Math.floor(p.z), id)) { gh = Math.max(gh, y + 1); break; } }
    if (p.y < gh - 0.001 && p.y > gh - 3) { p.y = gh; if (p.vy < 0) p.vy = 0; p.onGround = true; }
    else if (!p.fly && p.onGround && p.y > gh && p.y - gh < 1.0 && p.vy <= 0) { p.y = gh; }
  }


  /* ---------- BQ3D-21: safe lands, Wilderness, opt-in waves, tabbed hotbar ---------- */
  var WZ21 = -140, CAMP21 = { x: 8.5, z: -188 };
  var AXE21 = 38, PICK21 = 39;
  NAMES[AXE21] = 'Axe'; NAMES[PICK21] = 'Pickaxe';
  HOTBAR = HOTBAR.concat([AXE21, PICK21]);
  var TABS21 = [
    { id: 'weapons', name: '⚔️ Weapons', items: [SWORD, BOW, BSWORD, WAND, ROCKET] },
    { id: 'tools', name: '🛠️ Tools', items: [AXE21, PICK21, FOOD] },
    { id: 'blocks', name: '🧱 Blocks', items: [PLANKS, STONE, WOOD, BRICK, GLASS, LANTERN] }
  ];
  var ICON21 = {};
  [[SWORD,'⚔️','Sword'],[BOW,'🏹','Bow'],[BSWORD,'🗡️','Steel sword'],[WAND,'🪄','Wand'],[ROCKET,'🚀','Launcher'],
   [AXE21,'🪓','Axe'],[PICK21,'⛏️','Pickaxe'],[FOOD,'🍞','Bread'],[PLANKS,'🟫','Planks'],[STONE,'⬜','Stone'],
   [WOOD,'🪵','Logs'],[BRICK,'🧱','Bricks'],[GLASS,'🪟','Glass'],[LANTERN,'🏮','Lantern']].forEach(function (a) { ICON21[a[0]] = a; });
  function tabOf21(id) { for (var i = 0; i < TABS21.length; i++) if (TABS21[i].items.indexOf(id) >= 0) return TABS21[i]; return TABS21[0]; }
  function setTab21(id) {
    var t = TABS21.filter(function (q) { return q.id === id; })[0]; if (!t || !G) return;
    G.tabSel21 = G.tabSel21 || {};
    var cur = HOTBAR[G.sel]; G.tabSel21[tabOf21(cur).id] = cur;
    var want = G.tabSel21[id]; if (t.items.indexOf(want) < 0) want = t.items[0];
    G.sel = HOTBAR.indexOf(want); renderHotbar(); updateFireLabel(); showSlotLabel();
  }
  function cycleTab21() { var cur = tabOf21(HOTBAR[G.sel]), i = TABS21.indexOf(cur); setTab21(TABS21[(i + 1) % TABS21.length].id); }
  function renderTabs21() {
    UI.root.classList.add('b3-tabs21-on');
    if (!UI.tabs21) {
      UI.tabs21 = el('div', 'b3-tabs21', ''); UI.root.appendChild(UI.tabs21);
      UI.tabs21.addEventListener('pointerdown', function (e) {
        var b = e.target.closest('[data-ht21]'); if (!b || !G || G.paused) return;
        e.preventDefault(); e.stopPropagation(); setTab21(b.getAttribute('data-ht21'));
      });
    }
    var cur = tabOf21(HOTBAR[G.sel]);
    var key = cur.id;
    if (UI.tabs21.dataset.k !== key) {
      UI.tabs21.dataset.k = key;
      UI.tabs21.innerHTML = TABS21.map(function (t) { return '<button type="button" data-ht21="' + t.id + '" class="' + (t.id === cur.id ? 'on' : '') + '">' + t.name + '</button>'; }).join('');
    }
    UI.hotbar.innerHTML = cur.items.map(function (id, j) {
      var i = HOTBAR.indexOf(id), a = ICON21[id];
      var n = id === BOW ? (G.inv[ARROW] || 0) : id === FOOD ? (G.inv[FOOD] || 0) : null;
      var icon = cur.id === 'blocks' ? '<i class="b3-sw b3-sw-' + id + '"></i>' : '<i class="b3-emoji21">' + a[1] + '</i>';
      return '<button type="button" class="b3-slot' + (i === G.sel ? ' sel' : '') + '" data-slot="' + i + '" data-item="' + id + '" title="' + esc(NAMES[id]) + '" aria-label="' + esc(NAMES[id]) + '">' + icon + '<span>' + a[2] + '</span><b>' + (j + 1) + '</b>' + (n != null ? '<em>' + n + '</em>' : '') + '</button>';
    }).join('');
    updateFireLabel();
  }

  function inFort21(x, z) { return x >= FORT.x0 - 1 && x <= FORT.x1 + 2 && z >= FORT.z0 - 1 && z <= FORT.z1 + 2; }
  function inWild21(x, z) { return z < WZ21 && !inFort21(x, z); }
  function monsterOk21(x, z) { return z < WZ21 - 3.2 && !inFort21(x, z); }
  function bridgeX21(x) { return 8.5 + Math.round((x - 8.5) / 80) * 80; }
  function onBridge21(x) { return Math.abs(x - bridgeX21(x)) <= 2.5; }
  function northX21(z) { return 8.5; }
  function terrain21(x, z, h) {
    var cd = Math.hypot(x - CAMP21.x, z - CAMP21.z);
    if (cd < 27) {
      var R = RS19;
      if (!RS19 || RS19.campY == null) { /* computed lazily below */ }
      var cy = campY21();
      var w = cd <= 20 ? 1 : 1 - (cd - 20) / 7;
      h = h * (1 - w) + cy * w;
    }
    var d = Math.abs(z - WZ21);
    if (d < 7) {
      var bx = bridgeX21(x), bd = Math.abs(x - bx);
      var base = Math.max(SEA + 3.2, 13 + n2(x / 30, 3, 61) * 3);
      var w2 = d <= 4 ? 1 : 1 - (d - 4) / 3;
      var target = base;
      if (bd > 2.5 && d < 3) {
        var edge = Math.min(1, (bd - 2.5) / 1.0);
        target = base - 1.8 * (1 - d / 3) * edge;
      } else if (bd > 2.5 && d < 4) target = base;
      h = h * (1 - w2) + target * w2;
    }
    return h;
  }
  function campY21() {
    var R = rs19();
    if (R.campY == null) R.campY = Math.max(SEA + 2, Math.floor(rawH19(CAMP21.x, CAMP21.z)) + 1);
    return R.campY;
  }
  function players21() {
    var out = [{ x: G.player.x, y: G.player.y, z: G.player.z, me: true }];
    if (MP && MP.role === 'host') Object.keys(MP.players).forEach(function (k) { var q = MP.players[k]; if (q.has) out.push({ x: q.x, y: q.y, z: q.z, q: q }); });
    return out;
  }
  function wildTarget21(x, z) {
    var best = null, bd = Infinity;
    players21().forEach(function (p) { if (!inWild21(p.x, p.z)) return; var d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } });
    return best;
  }
  function anyWild21() { return !!wildTarget21(0, 0); }

  function obstacle21(x, y, z) { var id = getB(x, y, z); return solid(id) && !isGround19(x, y, z, id); }
  function stand21(m, x, z) {
    var r = m.king || m.boss ? 0.55 : 0.28;
    if (!monsterOk21(x, z + r)) return null;
    var gh = groundAt19(x, z), cy = isFinite(m.y) ? m.y : gh;
    if (gh > cy + 1.05) return null;
    var obs = [];
    var y0 = Math.floor(Math.min(gh, cy)), y1 = Math.ceil(Math.max(gh, cy) + 2.7);
    for (var bx = Math.floor(x - r); bx <= Math.floor(x + r); bx++) for (var bz = Math.floor(z - r); bz <= Math.floor(z + r); bz++) {
      for (var y = y0; y <= y1; y++) if (obstacle21(bx, y, bz)) obs.push(y);
    }
    var feet = gh, height = m.king || m.boss ? 2.4 : 1.6;
    for (var pass = 0; pass < 4; pass++) {
      var changed = false;
      for (var i = 0; i < obs.length; i++) {
        var oy = obs[i];
        if (oy + 1 > feet + 0.001 && oy < feet + height) {
          if (oy + 1 <= cy + 1.05 && oy + 1 > feet) { feet = oy + 1; changed = true; }
          else return null;
        }
      }
      if (!changed) break;
    }
    for (var k = 0; k < obs.length; k++) if (obs[k] + 1 > feet + 0.001 && obs[k] < feet + height) return null;
    return feet;
  }
  function tryMove21(m, mx, mz) {
    var n = Math.max(1, Math.ceil(Math.hypot(mx, mz) / 0.3)), ox = m.x, oy = m.y, oz = m.z;
    for (var i = 0; i < n; i++) {
      var nx = m.x + mx / n, nz = m.z + mz / n, yy = stand21(m, nx, nz);
      if (yy == null) { m.x = ox; m.y = oy; m.z = oz; return false; }
      m.x = nx; m.z = nz; m.y = yy;
    }
    return true;
  }
  function steer21(m, tx, tz, speed, dt, stop) {
    var dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
    if (d <= (stop || 0.15)) return true;
    if (m.give21 > 0) { m.give21 -= dt; return false; }
    var len = Math.min(d - (stop || 0), speed * dt);
    if (len <= 0) return true;
    var ang = Math.atan2(dz, dx), side = m.side21 || 1;
    // keep sliding around an obstacle for a short time
    if (m.avoid21 > 0) {
      m.avoid21 -= dt;
      var aa = ang + 1.25 * side;
      if (tryMove21(m, Math.cos(aa) * len, Math.sin(aa) * len)) return true;
      m.avoid21 = 0;
    }
    if (tryMove21(m, Math.cos(ang) * len, Math.sin(ang) * len)) { m.blocked21 = Math.max(0, (m.blocked21 || 0) - dt * 0.5); return true; }
    var opts21 = [0.65 * side, 1.25 * side, 1.57 * side, -0.65 * side, -1.25 * side, -1.57 * side, 2.2 * side];
    for (var i = 0; i < opts21.length; i++) {
      var a = ang + opts21[i];
      if (tryMove21(m, Math.cos(a) * len, Math.sin(a) * len)) {
        m.side21 = opts21[i] > 0 ? 1 : -1; m.avoid21 = 0.35;
        m.blocked21 = (m.blocked21 || 0) + dt;
        if (m.blocked21 > 8) { m.blocked21 = 0; m.give21 = 1.5; m.side21 = -m.side21; m.avoid21 = 0; }
        return true;
      }
    }
    m.blocked21 = (m.blocked21 || 0) + dt;
    if (m.blocked21 > 4) { m.blocked21 = 0; m.give21 = 1.5; }
    return false;
  }
  function sight21(m, p) {
    var d = Math.hypot(p.x - m.x, p.z - m.z), n = Math.ceil(d / 0.4);
    for (var i = 1; i < n; i++) {
      var f = i / n, x = m.x + (p.x - m.x) * f, z = m.z + (p.z - m.z) * f, y = m.y + 0.9 + (p.y - m.y) * f;
      if (obstacle21(Math.floor(x), Math.floor(y), Math.floor(z))) return false;
    }
    return true;
  }
  function attack21(m, p, range, dt) {
    m.atk21 = Math.max(0, (m.atk21 || 0) - dt);
    if (!p || !inWild21(p.x, p.z) || !monsterOk21(m.x, m.z)) return false;
    var d = Math.hypot(p.x - m.x, p.z - m.z);
    if (d > range || Math.abs(p.y - m.y) > 2.2 || !sight21(m, p)) return false;
    if (m.atk21 <= 0) {
      m.atk21 = 1.5;
      if (p.me) hurtPlayer(1);
      else if (p.q && p.q.conn) sendC(p.q.conn, { t: 'hurt', n: 1 });
    }
    return true;
  }
  function freeSpot21(m, x, z) {
    var y = groundAt19(x, z);
    return stand21({ y: y, king: m && m.king, boss: m && m.boss }, x, z) != null;
  }
  function findSpot21(cx, cz, minD, maxD) {
    for (var i = 0; i < 30; i++) {
      var a = Math.random() * Math.PI * 2, d = minD + Math.random() * (maxD - minD);
      var x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!monsterOk21(x, z)) continue;
      var ch = G.cmap.get(ckey(cdiv(Math.floor(x)), cdiv(Math.floor(z))));
      if (!ch) continue;
      if (freeSpot21(null, x, z)) return { x: x, y: groundAt19(x, z), z: z };
    }
    return null;
  }
  function removeMob21(list, i, kind) {
    var m = list[i]; scene.remove(m.g);
    if (m === G.king) G.king = null;
    list.splice(i, 1);
  }
  function enforceSafe21() {
    if (!G || !scene) return;
    (G.slimes || []).slice().forEach(function () {});
    ['slimes', 'zombies'].forEach(function (k) {
      var list = G[k] || [];
      for (var i = list.length - 1; i >= 0; i--) if (!monsterOk21(list[i].x, list[i].z)) removeMob21(list, i);
    });
    if (G.dragon && !monsterOk21(G.dragon.x, G.dragon.z)) { scene.remove(G.dragon.g); G.dragon = null; }
    var R = rs19();
    for (var j = R.foes.length - 1; j >= 0; j--) if (!monsterOk21(R.foes[j].x, R.foes[j].z)) { scene.remove(R.foes[j].mesh); R.foes.splice(j, 1); }
  }
  function moveRoam21(m, dt, speed, range) {
    var p = wildTarget21(m.x, m.z);
    var d = p ? Math.hypot(p.x - m.x, p.z - m.z) : Infinity;
    var ox = m.x, oz = m.z;
    if (p && d < range) {
      if (!attack21(m, p, (m.king ? 2.2 : 1.15), dt)) steer21(m, p.x, p.z, speed, dt, 0.8);
    } else {
      m.wander21 = (m.wander21 || 0) - dt;
      if (m.wander21 <= 0 || m.wx21 == null || Math.hypot(m.wx21 - m.x, m.wz21 - m.z) < 1) {
        m.wander21 = 3 + Math.random() * 4;
        m.wx21 = m.x + (Math.random() - 0.5) * 8; m.wz21 = Math.min(WZ21 - 5, m.z + (Math.random() - 0.5) * 8);
      }
      steer21(m, m.wx21, m.wz21, speed * 0.35, dt, 0.2);
    }
    m.dir = Math.atan2(m.z - oz, m.x - ox || 0.00001);
    if (Math.abs(m.x - ox) + Math.abs(m.z - oz) > 0.0001) m.face21 = Math.atan2(m.x - ox, m.z - oz);
  }

  function signBoard21(lines, w, h, bg, fg) {
    var c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    var x = c.getContext('2d');
    x.fillStyle = bg || '#8a5a2e'; x.fillRect(0, 0, 1024, 512);
    x.strokeStyle = '#3d2512'; x.lineWidth = 24; x.strokeRect(12, 12, 1000, 488);
    x.fillStyle = fg || '#fff4d6'; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach(function (l, i) {
      var size = i === 0 ? 112 : 64;
      x.font = 'bold ' + size + 'px Trebuchet MS, sans-serif';
      while (x.measureText(l).width > 940 && size > 20) { size -= 4; x.font = 'bold ' + size + 'px Trebuchet MS, sans-serif'; }
      x.fillText(l, 512, lines.length === 1 ? 256 : 115 + i * (282 / (lines.length - 1)));
    });
    var tex = new THREE.CanvasTexture(c);
    var mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  }
  function addBox21(g, w, h, d, col, x, y, z) { var b = box(w, h, d, col); b.position.set(x, y, z); g.add(b); return b; }
  function buildBorder21() {
    var R = rs19(), p = G.player;
    if (!R.border21) { R.border21 = {}; }
    var want = {};
    if (Math.abs(p.z - WZ21) < 150) {
      var c = bridgeX21(p.x);
      for (var i = -1; i <= 1; i++) want['b' + (c + i * 80)] = c + i * 80;
    }
    if (Math.hypot(p.x - CAMP21.x, p.z - CAMP21.z) < 150) want.camp = 'camp';
    Object.keys(R.border21).forEach(function (k) { if (!(k in want)) { scene.remove(R.border21[k]); delete R.border21[k]; } });
    Object.keys(want).forEach(function (k) {
      if (R.border21[k]) return;
      var g = new THREE.Group();
      if (k === 'camp') {
        var cy = campY21(); g.position.set(CAMP21.x, cy, CAMP21.z);
        addBox21(g, 0.22, 5, 0.22, '#5b3c22', 0, 2.5, 0);
        addBox21(g, 2.2, 1.5, 0.1, '#a8322d', 1.15, 4.1, 0);
        addBox21(g, 0.7, 0.7, 0.13, '#e8c45a', 1.15, 4.1, 0);
        // horn on a wooden stand
        addBox21(g, 1.4, 0.8, 0.7, '#6e4a2b', -2, 0.4, 1.5);
        var horn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.3, 7), new THREE.MeshLambertMaterial({ color: '#e5cf91', flatShading: true }));
        horn.rotation.z = Math.PI / 2; horn.position.set(-2, 1.15, 1.5); g.add(horn);
        [-1, 1].forEach(function (s) {
          var tent = new THREE.Mesh(new THREE.ConeGeometry(2.4, 3.2, 4), new THREE.MeshLambertMaterial({ color: s < 0 ? '#6d5a3c' : '#76503a', flatShading: true }));
          tent.rotation.y = Math.PI / 4; tent.position.set(s * 6, 1.6, -4); g.add(tent);
        });
        var label = signBoard21(['GOBLIN CAMP', 'Start goblin waves here'], 5, 2.5, '#49301d', '#ffe9b0');
        label.position.set(0, 6.2, 0); g.add(label);
      } else {
        var bx = want[k], by = groundAt19(bx, WZ21);
        g.position.set(bx, by, WZ21);
        addBox21(g, 4.6, 0.3, 9, '#8b6238', 0, 0.08, 0);
        for (var z = -4; z <= 4; z += 2) {
          addBox21(g, 4.7, 0.06, 0.12, '#5e3f22', 0, 0.25, z);
        }
        [-1, 1].forEach(function (s) {
          addBox21(g, 0.18, 0.18, 9, '#6b4726', s * 2.3, 1.05, 0);
          [-4, 0, 4].forEach(function (zz) { addBox21(g, 0.25, 1.4, 0.25, '#5b3c22', s * 2.3, 0.55, zz); });
        });
        var sy = groundAt19(bx - 6, WZ21 + 6) - by;
        addBox21(g, 0.35, 4.6, 0.35, '#5b3c22', -9.8, sy + 2.3, 6);
        addBox21(g, 0.35, 4.6, 0.35, '#5b3c22', -3.2, sy + 2.3, 6);
        var board = signBoard21(['⚠️ WILDERNESS', 'Monsters ahead!', 'Turn back to stay safe.'], 7, 3.5);
        board.position.set(-6.5, sy + 3.1, 6.19); g.add(board);
        addBox21(g, 7.1, 3.6, 0.2, '#6b4726', -6.5, sy + 3.1, 6);
      }
      scene.add(g); R.border21[k] = g;
    });
  }
  function closeWarn21(enter) {
    var R = rs19(); if (!R.warn21) return;
    R.warn21.remove(); R.warn21 = null;
    if (enter) { R.warned21 = true; try { localStorage.setItem('kidsLearningLab_bq3d_wild21_' + (opts.saveKey || 'guest_0'), '1'); } catch (e) {} }
    else { var p = G.player, bx = bridgeX21(p.x); warpTo(bx, groundAt19(bx, WZ21 + 7) + 0.05, WZ21 + 7); p.yaw = Math.PI; }
    if (!lockShown() && !(UI.team && UI.team.classList.contains('show'))) G.paused = false;
  }
  function showWarn21() {
    var R = rs19(); if (R.warn21 || !UI || !UI.root) return;
    R.warn21 = el('div', 'b3-warn21', '<div class="b3-warncard21"><h2>⚠️ Enter the Wilderness?</h2><p>Monsters live north of the ditch. South of the ditch and inside the fort are always safe.</p><p>If you lose here, you return to the fort and keep all your items.</p><div><button type="button" data-w21="enter">Enter</button><button type="button" data-w21="back">Go back</button></div></div>');
    UI.root.appendChild(R.warn21);
    R.warn21.addEventListener('click', function (e) { var b = e.target.closest('[data-w21]'); if (b) closeWarn21(b.getAttribute('data-w21') === 'enter'); });
    G.paused = true; keys = {}; stick.id = null; stick.x = stick.y = 0;
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  }

  function stopLocal21() { var R = rs19(); clearFoes19(); R.phase = 'idle'; R.wave = 0; R.timer = 0; R.starter21 = null; }
  function startWaves21(who) {
    var R = rs19();
    if (R.phase !== 'idle') return;
    R.phase = 'break'; R.wave = 0; R.timer = 5; R.starter21 = who || 'me';
    notify('📯 Goblin waves starting! Get ready at the Goblin Camp.');
  }
  function controlWaves21(action) {
    var p = G.player;
    if (action === 'start' && (!inWild21(p.x, p.z) || Math.hypot(p.x - CAMP21.x, p.z - CAMP21.z) > 8)) return;
    if (MP && MP.role === 'client') { mpSend({ t: 'wctl21', a: action }); return; }
    if (action === 'start') startWaves21('me');
    else { stopLocal21(); notify('🛑 Goblin waves stopped.'); }
  }
  function nearCamp21() { var p = G.player; return inWild21(p.x, p.z) && Math.hypot(p.x - CAMP21.x, p.z - (CAMP21.z + 1)) < 5.5; }
  function openCamp21() {
    ensureRpgUI(); if (!RPG) rpgLoad();
    var R = rs19();
    rpgPanel.dataset.tab = 'camp21'; G.paused = true;
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    rpgPanel.classList.add('show');
    rpgPanel.innerHTML = '<div class="b3-rpg-card"><button type="button" class="b3-rpg-x" data-rx="close">✖</button><h3>📯 Goblin Camp</h3><p>Start the goblin waves only when you are ready. Leave the Wilderness or tap Stop to end them.</p><div class="b3-shop">' +
      (R.phase === 'idle' ? '<button type="button" data-camp21="start">⚔️ Start Waves</button>' : '<button type="button" data-camp21="stop">🛑 Stop Waves</button>') +
      '<button type="button" data-rx="close">Close</button></div></div>';
  }

  function updateWild21(dt) {
    var R = rs19(), p = G.player;
    if (!p || !UI || !UI.root) return;
    var host = !(MP && MP.role === 'client');
    enforceSafe21();
    var wild = inWild21(p.x, p.z);
    if (wild && !R.wasWild21) {
      var seen = R.warned21;
      try { seen = seen || localStorage.getItem('kidsLearningLab_bq3d_wild21_' + (opts.saveKey || 'guest_0')) === '1'; } catch (e) {}
      if (!seen) showWarn21();
    }
    R.wasWild21 = inWild21(p.x, p.z);
    wild = R.wasWild21;
    if (!R.badge21) {
      R.badge21 = el('div', 'b3-wildbadge21', '☠️ Wilderness'); UI.root.appendChild(R.badge21);
      R.campBtn21 = el('button', 'b3-campbtn21', ''); R.campBtn21.type = 'button'; UI.root.appendChild(R.campBtn21);
      R.campBtn21.addEventListener('click', function () { if (!G.paused) openCamp21(); });
      R.stop21 = el('button', 'b3-stop21', '🛑 Stop'); R.stop21.type = 'button'; UI.root.appendChild(R.stop21);
      R.stop21.addEventListener('click', function () { if (!R.warn21) controlWaves21('stop'); });
    }
    R.badge21.style.display = wild ? 'block' : 'none';
    R.campBtn21.style.display = nearCamp21() && !G.paused ? 'block' : 'none';
    var ct = R.phase === 'idle' ? '⚔️ Start Waves' : '📯 Goblin Camp';
    if (R.campBtn21.textContent !== ct) R.campBtn21.textContent = ct;
    R.stop21.style.display = R.phase !== 'idle' ? 'block' : 'none';

    R.borderT21 = (R.borderT21 || 0) - dt;
    if (R.borderT21 <= 0) { R.borderT21 = 1; buildBorder21(); }

    if (host) {
      var active = R.phase !== 'idle';
      if (active) {
        var starterHere = false;
        if (R.starter21 && R.starter21 !== 'me' && MP && MP.role === 'host') {
          var rq = MP.players[R.starter21];
          starterHere = !!(rq && rq.has && inWild21(rq.x, rq.z));
        } else starterHere = wild;
        if (!starterHere) { stopLocal21(); notify('🏡 You left the Wilderness. The goblin waves stopped.'); }
      }
      R.roamT21 = (R.roamT21 || 0) - dt;
      if (R.roamT21 <= 0) {
        R.roamT21 = 2;
        var wp = players21().filter(function (q) { return inWild21(q.x, q.z); });
        ['slimes', 'zombies'].forEach(function (k) {
          var list = G[k] || (G[k] = []);
          for (var i = list.length - 1; i >= 0; i--) {
            var m = list[i];
            if (!wp.some(function (q) { return Math.hypot(q.x - m.x, q.z - m.z) < 65; })) removeMob21(list, i);
          }
        });
        if (!wp.length && G.dragon) { scene.remove(G.dragon.g); G.dragon = null; }
        wp.forEach(function (q) {
          var nearby = G.slimes.concat(G.zombies).filter(function (m) { return Math.hypot(m.x - q.x, m.z - q.z) < 35; }).length;
          for (var tries = 0; nearby < 4 && tries < 4; tries++) {
            var s = findSpot21(q.x, q.z, 10, 22); if (!s) break;
            if (nearby % 2 === 0) G.slimes.push(mkSlime(s.x, s.y, s.z, false));
            else G.zombies.push(mkZombie(s.x, s.y, s.z));
            nearby++;
          }
          if (!G.king && !(G.kingRespawn > 0) && q.z < WZ21 - 65) {
            var ks = findSpot21(q.x, q.z, 18, 28);
            if (ks) { G.king = mkSlime(ks.x, ks.y, ks.z, true); G.slimes.push(G.king); }
          }
        });
      }
    }
    if (UI.dboss && !G.dragon) UI.dboss.classList.remove('show');
    if (UI.boss && !G.king) UI.boss.classList.remove('show');
    enforceSafe21();
  }

  /* ---------- LEARN2: in-game learning (no quiz breaks) ---------- */
  var L2 = { ui: null, task: null, hunt: null, chest: null, tick: 0, note: null };
  function l2grade() { if (opts.adult) return 'adult'; var g = opts.grade || 'grade2'; return g === 'prek' || g === 'grade2' || g === 'grade3' ? g : 'grade2'; }
  function l2kid() { return l2grade() !== 'adult'; }
  function l2R(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function l2P(a) { return a[Math.floor(Math.random() * a.length)]; }
  function l2S(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function l2rep(s, n) { var o = []; for (var i = 0; i < n; i++) o.push(s); return o.join(' '); }
  function l2clean(t) { return String(t || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u200D]/gu, ' ').replace(/×/g, ' times ').replace(/\s+/g, ' ').trim(); }
  function l2speak(t) { try { if (!global.speechSynthesis) return; global.speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(l2clean(t)); u.lang = 'en-US'; u.rate = 0.85; global.speechSynthesis.speak(u); } catch (e) {} }
  function l2skillName(id) {
    var m = global.KidsLearn && KidsLearn.MAP, out = id;
    if (m) Object.keys(m).forEach(function (g) { m[g].forEach(function (s) { if (s.id === id) out = s.name; }); });
    return out;
  }
  function l2toast(t) {
    if (!UI || !UI.root) return;
    var e = el('div', 'l2-toast', esc(t)); UI.root.appendChild(e);
    setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 2800);
  }
  // Record an in-game learning moment in the adaptive engine (counts on the Progress page).
  function l2learn(skill, ok, label) {
    if (!l2kid() || !global.KidsLearn || !skill) return;
    var g = l2grade(), r = null;
    try { r = KidsLearn.gameResult ? KidsLearn.gameResult(g, skill, ok, label) : null; } catch (e) {}
    if (ok) l2toast(r && r.up ? '📚 Learned: +1 ' + r.name + ' (level ' + r.level + ')' : '📚 ' + l2skillName(skill) + ': nice work!');
  }
  function l2level(skill) {
    try {
      var d = KidsLearn.data(), k = Object.keys(d).filter(function (x) { return x.slice(-(l2grade().length + 1)) === '_' + l2grade(); })[0];
      var s = k && d[k].skills[skill]; return s ? s.level : 1;
    } catch (e) { return 1; }
  }
  function l2host() { return (UI && UI.root) || document.body; }
  function l2close() {
    if (L2.ui) { L2.ui.remove(); L2.ui = null; }
    L2.task = null;
    try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
    if (G && !(rpgPanel && rpgPanel.classList.contains('show'))) G.paused = false;
  }
  function l2open(html, task) {
    if (L2.ui) L2.ui.remove();
    L2.ui = el('div', 'l2-overlay', '<div class="l2-card' + (l2grade() === 'prek' ? ' l2-prek' : '') + '">' + html + '</div>');
    l2host().appendChild(L2.ui);
    L2.task = task || null;
    if (G) G.paused = true;
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    if (task && task.say && l2grade() === 'prek') setTimeout(function () { l2speak(task.say); }, 250);
  }
  function l2msg(t, bad) { var m = L2.ui && L2.ui.querySelector('.l2-msg'); if (m) { m.textContent = t; m.className = 'l2-msg' + (bad ? ' bad' : ''); } }
  function l2head(title) { return '<div class="l2-head"><h3>' + title + '</h3><button type="button" class="l2-x" data-l2="close">✖</button></div>'; }
  function l2listen(say) { return '<button type="button" class="l2-listen" data-l2="listen" data-say="' + esc(say) + '">🔊 Listen</button>'; }

  /* ----- shopping: pay with coins ----- */
  var L2ITEMS = {
    planks: { name: '5 Planks', icon: '🟫', price: 2, unit: 'pack of planks' },
    stone: { name: '5 Stone', icon: '⬜', price: 2, unit: 'pack of stone' },
    glass: { name: '5 Glass', icon: '🪟', price: 3, unit: 'pack of glass' },
    food: { name: 'Bread', icon: '🍞', price: 2, unit: 'bread' },
    arrows: { name: '10 Arrows', icon: '➶', price: 2, unit: 'bundle of arrows' },
    bsword: { name: 'Steel Sword', icon: '🗡️', price: 25, unit: 'sword' }
  };
  function l2give(it) {
    if (it === 'planks') addInv(PLANKS, 5); if (it === 'stone') addInv(STONE, 5); if (it === 'glass') addInv(GLASS, 5);
    if (it === 'food') addInv(FOOD, 1); if (it === 'arrows') addInv(ARROW, 10); if (it === 'bsword') RPG.bsword = 1;
  }
  function l2buy(it, shop) {
    var I = L2ITEMS[it]; if (!I || !RPG) return;
    if (!l2kid()) { // Dad: light shopping, unchanged
      if (RPG.gold < I.price) { render19('Not enough gold!'); return; }
      RPG.gold -= I.price; l2give(it); snd('good'); rpgSave(); renderHotbar(); render19('🛒 Bought!'); return;
    }
    var g = l2grade(), skill = g === 'prek' ? 'p_count' : g === 'grade2' ? 'g2_money' : 'g3_mul';
    var lv = l2level(skill), t = { kind: 'pay', it: it, shop: shop, skill: skill, paid: [], wrong: 0 };
    var price = I.price, text, say;
    if (g === 'prek') {
      price = Math.max(1, Math.min(5, I.price + (lv >= 3 ? 1 : 0)));
      if (I.price > 5) price = 5;
      t.price = price; t.cost = Math.min(I.price, RPG.gold);
      text = 'Price: ' + l2rep('🪙', price) + '<br><b>' + price + '</b> coins';
      say = 'The ' + I.name + ' costs ' + price + ' coins. Count ' + price + ' coins to pay.';
    } else if (g === 'grade2') {
      price = lv >= 2 ? I.price * 5 : I.price;
      if (lv >= 3 && Math.random() < 0.5) { // change making
        var paid = price + l2P([5, 10, 20]);
        t.change = paid - price; t.price = t.change; t.cost = I.price;
        text = 'Price tag: <b>' + price + ' 🪙</b><br>You pay with <b>' + paid + ' 🪙</b>. Put the change (' + paid + ' − ' + price + ') on the counter.';
        say = text;
      } else { t.price = price; t.cost = I.price; text = 'Price tag: <b>' + price + ' 🪙</b><br>Tap coins to pay exactly ' + price + '.'; say = text; }
    } else {
      var n = lv >= 2 ? l2R(2, 4) : 1;
      t.n = n; t.price = I.price * n; t.cost = I.price * n;
      if (lv >= 3 && Math.random() < 0.5) {
        var pay3 = Math.ceil((t.price + 1) / 10) * 10 + 10;
        t.change = pay3 - t.price; t.price = t.change; skill = t.skill = 'g3_addsub';
        text = n + ' × ' + I.unit + ' at <b>' + I.price + ' 🪙</b> each.<br>You pay <b>' + pay3 + ' 🪙</b>. Make the change: ' + pay3 + ' − ' + (I.price * n) + '.';
      } else text = (n > 1 ? 'You buy <b>' + n + '</b> × ' + I.unit + '. Each costs <b>' + I.price + ' 🪙</b>.<br>Pay the total: ' + n + ' × ' + I.price + '.' : 'Price tag: <b>' + I.price + ' 🪙</b>. Tap coins to pay exactly ' + I.price + '.');
      say = text;
    }
    t.say = say;
    var coins = g === 'prek' ? [[1, '🪙', '1']] : [[1, '🪙', '1'], [5, '🪙', '5'], [10, '🪙', '10']];
    l2open(l2head((shop === 'sam' ? '🛒 Sam\'s Shop' : '🏪 General Store') + ' · ' + I.icon + ' ' + I.name) +
      '<div class="l2-note">' + text + ' ' + l2listen(say) + '</div>' +
      '<div class="l2-tray" data-l2tray>Counter: (empty)</div><div class="l2-paid">On the counter: <b data-l2sum>0</b></div>' +
      '<div class="l2-coins">' + coins.map(function (c) { return '<button type="button" class="l2-coin" draggable="true" data-l2="coin" data-v="' + c[0] + '"><span>' + c[1] + '</span><b>' + c[2] + '</b></button>'; }).join('') + '</div>' +
      '<p class="l2-tip">Tap a coin to put it on the counter. Tap a coin on the counter to take it back.</p>' +
      '<div class="l2-msg"></div><button type="button" class="l2-go" data-l2="pay">💰 Pay</button>', t);
    l2drawTray();
  }
  function l2drawTray() {
    var t = L2.task; if (!t || !L2.ui) return;
    var tray = L2.ui.querySelector('[data-l2tray]'), sum = t.paid.reduce(function (a, b) { return a + b; }, 0);
    tray.innerHTML = t.paid.length ? t.paid.map(function (v, i) { return '<button type="button" class="l2-coin small" data-l2="uncoin" data-i="' + i + '">🪙<b>' + v + '</b></button>'; }).join('') : 'Counter: (empty)';
    L2.ui.querySelector('[data-l2sum]').textContent = sum;
  }
  function l2pay() {
    var t = L2.task; if (!t) return;
    var sum = t.paid.reduce(function (a, b) { return a + b; }, 0), I = L2ITEMS[t.it];
    if (sum === t.price) {
      l2learn(t.skill, t.wrong === 0, 'shop');
      var shop = t.shop, n = t.n || 1;

      RPG.gold = Math.max(0, RPG.gold - t.cost); for (var i = 0; i < n; i++) l2give(t.it); snd('good'); rpgSave(); renderHotbar();
      l2close();
      if (shop === 'sam') renderRpg(); else render19('🛒 Paid ' + sum + ' and bought ' + (n > 1 ? n + ' × ' : '') + I.name + '!');
      notify('🛒 Bought ' + I.name + '!');
    } else {
      t.wrong++; l2learn(t.skill, false, 'shop');
      var hint = sum < t.price ? 'That is ' + sum + '. You need ' + (t.price - sum) + ' more. Try again!' : 'That is ' + sum + ', which is too much. Take some coins back and try again!';
      l2msg('🙂 Almost! ' + hint, true); if (l2grade() === 'prek') l2speak('Almost! ' + hint);
    }
  }

  /* ----- crafting by reading (Fletcher) ----- */
  var L2REC = {
    short: { name: 'Shortbow', icon: '🏹', tier: 1, need: { logs: 3 } },
    arrows: { name: '10 Arrows', icon: '➶', need: { logs: 1 } },
    oak: { name: 'Oak Bow', icon: '🏹', tier: 2, fl: 5, need: { logs: 4, string: 1 } },
    willow: { name: 'Willow Bow', icon: '🏹', tier: 3, fl: 10, need: { logs: 5, string: 2 } }
  };
  var L2ING = { logs: ['🪵', 'logs'], string: ['🧵', 'string'], stone: ['⬜', 'stone'], feather: ['🪶', 'feathers'] };
  function l2adultCraft(it) {
    var Rc = L2REC[it], logs = Rc.need.logs;
    if (Rc.fl && lvl('fletch') < Rc.fl) { render19('Need Fletching level ' + Rc.fl + '.'); return; }
    if ((G.inv[WOOD] || 0) < logs) { render19('You need ' + logs + ' logs. Chop some trees!'); return; }
    G.inv[WOOD] -= logs;
    if (it === 'arrows') { addInv(ARROW, 10); addXp('fletch', 15); render19('Made 10 arrows!'); }
    else { RPG.bow = Math.max(RPG.bow || 0, Rc.tier); addXp('fletch', 20 * Rc.tier); render19('Made a ' + Rc.name + '!'); }
    snd('good'); rpgSave(); renderHotbar();
  }
  function l2craft(it) {
    var Rc = L2REC[it]; if (!Rc) return;
    if (!l2kid()) { l2adultCraft(it); return; }
    if (Rc.fl && lvl('fletch') < Rc.fl) { render19('Need Fletching level ' + Rc.fl + '.'); return; }
    var g = l2grade(), skill = g === 'prek' ? 'p_count' : g === 'grade2' ? 'g2_read' : 'g3_read';
    var t = { kind: 'craft', it: it, skill: skill, put: {}, wrong: 0 };
    var parts = Object.keys(Rc.need).map(function (k) { return Rc.need[k] + ' ' + L2ING[k][1]; });
    var card, say;
    if (g === 'prek') { card = '🏹 ' + Rc.name + '<br>Put ' + Rc.need.logs + ' logs:<br>' + l2rep('🪵', Rc.need.logs); say = 'Put ' + Rc.need.logs + ' logs to make ' + Rc.name + '.'; t.prek = true; }
    else if (g === 'grade2') { card = '📜 Recipe card<br><b>' + Rc.name + '</b>: ' + parts.join(' and ') + '.'; say = Rc.name + ' needs ' + parts.join(' and ') + '.'; }
    else { card = '📜 Recipe card<br>To craft a <b>' + Rc.name + '</b>, first gather ' + parts.join(', then add ') + '.'; say = card; }
    t.say = say;
    var keys = t.prek ? ['logs'] : ['logs', 'string', 'stone'];
    l2open(l2head('🏹 Fletcher Fern · Recipe') + '<div class="l2-note l2-recipe">' + card + ' ' + l2listen(say) + '</div>' +
      '<p>Read the recipe. Tap an ingredient to add one. Tap the table to take one back.</p>' +
      '<div class="l2-tray" data-l2table>Table: (empty)</div>' +
      '<div class="l2-coins">' + keys.map(function (k) { return '<button type="button" class="l2-coin" data-l2="ing" data-k="' + k + '"><span>' + L2ING[k][0] + '</span><b>' + L2ING[k][1] + '</b></button>'; }).join('') + '</div>' +
      '<div class="l2-msg"></div><button type="button" class="l2-go" data-l2="craft">🔨 Craft</button>', t);
  }
  function l2drawTable() {
    var t = L2.task; if (!t || !L2.ui) return;
    var ks = Object.keys(t.put).filter(function (k) { return t.put[k] > 0; });
    L2.ui.querySelector('[data-l2table]').innerHTML = ks.length ? ks.map(function (k) { return '<button type="button" class="l2-coin small" data-l2="uning" data-k="' + k + '">' + l2rep(L2ING[k][0], t.put[k]) + '</button>'; }).join(' ') : 'Table: (empty)';
  }
  function l2doCraft() {
    var t = L2.task; if (!t) return;
    var Rc = L2REC[t.it], ok = true;
    ['logs', 'string', 'stone', 'feather'].forEach(function (k) { if ((t.put[k] || 0) !== (Rc.need[k] || 0)) ok = false; });
    if (!ok) {
      t.wrong++; l2learn(t.skill, false, 'recipe');
      var want = Object.keys(Rc.need).map(function (k) { return Rc.need[k] + ' ' + L2ING[k][1]; }).join(' and ');
      l2msg('🙂 Look at the recipe again. It asks for ' + want + '.', true); if (t.prek) l2speak('Look again. Put ' + Rc.need.logs + ' logs.');
      return;
    }
    var logs = Rc.need.logs || 0;
    if ((G.inv[WOOD] || 0) < logs) { l2close(); render19('You need ' + logs + ' logs. Chop some trees! 🌳'); return; }
    l2learn(t.skill, t.wrong === 0, 'recipe');
    G.inv[WOOD] -= logs;
    if (t.it === 'arrows') { addInv(ARROW, 10); addXp('fletch', 15); }
    else { RPG.bow = Math.max(RPG.bow || 0, Rc.tier); addXp('fletch', 20 * Rc.tier); }
    snd('good'); rpgSave(); renderHotbar(); l2close();
    render19(t.it === 'arrows' ? '➶ Made 10 arrows!' : '🏹 Made a ' + Rc.name + '! Select the Bow in your hotbar.');
  }

  /* ----- building with measurement ----- */
  function l2placed() {
    var out = [];
    Object.keys(G.edits || {}).forEach(function (k) {
      var id = G.edits[k]; if (id === AIR || id == null) return;
      var p = k.split(',').map(Number); out.push({ x: p[0], y: p[1], z: p[2], id: id });
    });
    return out;
  }
  function l2measure(req) {
    var list = l2placed().filter(function (b) { return !req.brick || b.id === BRICK; });
    if (req.type === 'stack') {
      var best = 0, cols = {};
      list.forEach(function (b) { var k = b.x + ',' + b.z; (cols[k] = cols[k] || []).push(b.y); });
      Object.keys(cols).forEach(function (k) { var ys = cols[k].sort(function (a, b) { return a - b; }), run = 1; best = Math.max(best, 1); for (var i = 1; i < ys.length; i++) { run = ys[i] === ys[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); } });
      return best;
    }
    if (req.type === 'wall') {
      var best2 = 0, rows = {};
      list.forEach(function (b) { ['x', 'z'].forEach(function (ax) { var k = ax + ',' + b.y + ',' + (ax === 'x' ? b.z : b.x); (rows[k] = rows[k] || []).push(ax === 'x' ? b.x : b.z); }); });
      Object.keys(rows).forEach(function (k) { var v = rows[k].sort(function (a, b) { return a - b; }), run = 1; best2 = Math.max(best2, 1); for (var i = 1; i < v.length; i++) { if (v[i] === v[i - 1]) continue; run = v[i] === v[i - 1] + 1 ? run + 1 : 1; best2 = Math.max(best2, run); } });
      return best2;
    }
    // area: biggest filled rectangle of blocks on one level
    var best3 = 0, lv = {};
    list.forEach(function (b) { (lv[b.y] = lv[b.y] || {})[b.x + ',' + b.z] = 1; });
    Object.keys(lv).forEach(function (y) {
      var m = lv[y], ks = Object.keys(m).map(function (k) { return k.split(',').map(Number); });
      ks.forEach(function (a) { ks.forEach(function (b) {
        if (b[0] < a[0] || b[1] < a[1]) return;
        var w = b[0] - a[0] + 1, h = b[1] - a[1] + 1, full = true;
        for (var x = a[0]; x <= b[0] && full; x++) for (var z = a[1]; z <= b[1]; z++) if (!m[x + ',' + z]) { full = false; break; }
        if (full) best3 = Math.max(best3, w * h);
      }); });
    });
    return best3;
  }
  function l2buildReq() {
    var g = l2grade(), skill = g === 'prek' ? 'p_count' : g === 'grade2' ? 'g2_skip' : 'g3_area';
    var lv = l2level(skill), req;
    if (g === 'prek') { var n = lv === 1 ? 3 : lv === 2 ? 5 : 7; req = { type: 'stack', brick: true, n: n, text: '🧱 Stack ' + n + ' red blocks on top of each other.', say: 'Stack ' + n + ' red blocks. Count them as you build!' }; }
    else if (g === 'grade2') { var w = lv === 1 ? 4 : lv === 2 ? 6 : 8; req = { type: 'wall', n: w, text: '🧱 Build a wall ' + w + ' blocks long.', say: 'Build a wall ' + w + ' blocks long.' }; }
    else if (g === 'adult') { req = { type: 'wall', n: 6, text: '🧱 Build a wall 6 blocks long.', say: '' }; }
    else { var a = l2P(lv === 1 ? [6, 8] : lv === 2 ? [12, 10] : [12, 15, 16]); var f = []; for (var i = 2; i < a; i++) if (a % i === 0) f.push(i + ' by ' + (a / i)); req = { type: 'area', n: a, text: '🌻 Build a garden with area ' + a + '. Try ' + f[0] + '.', say: 'Build a garden with area ' + a + '.' }; }
    req.skill = skill; return req;
  }
  function l2openBuild() {
    var L = RPG.learn2 = RPG.learn2 || {};
    if (!L.req || L.req.done) L.req = l2buildReq();
    var r = L.req;
    l2open(l2head('🏗️ Builder\'s request') + '<div class="l2-note">' + r.text + ' ' + l2listen(r.say) + '</div><p>Build it with blocks from your hotbar, then come back and tap Check.</p>' +
      '<div class="l2-msg"></div><button type="button" class="l2-go" data-l2="checkbuild">📏 Check my build</button>', { kind: 'build', say: r.say, req: r });
  }
  function l2checkBuild() {
    var r = L2.task && L2.task.req; if (!r) return;
    var m = l2measure(r);
    if (m >= r.n && (r.type !== 'stack' || m >= r.n)) {
      l2learn(r.skill, true, 'build');
      r.done = true; RPG.gold += 6; addXp('build', 30); rpgSave(); snd('good');
      fireworks(G.player.x, G.player.y + 1, G.player.z, 3);
      l2close(); notify('🏗️ Great build! +6 🪙 and building XP');
    } else l2msg('📏 I measured ' + m + (r.type === 'area' ? ' square blocks' : ' blocks') + '. The request asks for ' + r.n + '. Keep building!', true);
  }

  /* ----- quests from reading ----- */
  var L2NPC = { lumber: 'Woody the Lumberjack', miner: 'Molly the Miner', shop: 'Sam the Shopkeeper', bank: 'Bella the Banker' };
  function l2quest() {
    var g = l2grade(), L = RPG.learn2 = RPG.learn2 || {};
    var who = l2P(['shop', 'bank', 'miner']), n = g === 'prek' ? l2R(2, 4) : l2R(3, 6);
    var text, say, skill = g === 'prek' ? 'p_words' : g === 'grade2' ? 'g2_read' : 'g3_read';
    if (g === 'prek') { text = '📜 Bring ' + l2rep('🪵', n) + '<br>(' + n + ' logs) to ' + L2NPC[who] + '.'; say = 'Bring ' + n + ' logs to ' + L2NPC[who] + '.'; }
    else if (g === 'grade2') { text = '📜 Please bring ' + n + ' logs to ' + L2NPC[who] + ' in the starter town, east of the fort.'; say = text; }
    else { text = '📜 ' + L2NPC[who] + ' needs wood. Bring ' + n + ' logs to ' + L2NPC[who] + '. Do not bring stone.'; say = text; }
    L.quest = { who: who, n: n, text: text, say: say, skill: skill, wrong: 0, done: false };
    rpgSave(); return L.quest;
  }
  function l2openNote(giver) {
    var L = RPG.learn2 = RPG.learn2 || {};
    if (!L.quest || L.quest.done) l2quest();
    var q = L.quest;
    l2open(l2head('📜 Quest note') + '<div class="l2-note l2-questnote">' + q.text + ' ' + l2listen(q.say) + '</div><p>Read the note. Go to the right person with what it asks for, and tap 📜 Deliver there.</p><div class="l2-msg"></div>', { kind: 'note', say: q.say });
  }
  function l2deliver(npc) {
    var L = RPG.learn2 || {}, q = L.quest;
    if (!q || q.done) { renderRpg(); return; }
    var have = G.inv[WOOD] || 0;
    if (npc !== q.who) { q.wrong++; l2learn(q.skill, false, 'note'); rpgSave(); notify('🙂 Read the note again. It names someone else.'); return; }
    if (have < q.n) { rpgToastMsg('🪵 You have ' + have + ' logs. The note asks for ' + q.n + '.'); return; }
    l2learn(q.skill, q.wrong === 0, 'note');
    G.inv[WOOD] -= q.n; RPG.gold += 5 + q.n; q.done = true; rpgSave(); renderHotbar(); snd('good');
    notify('📜 Quest note done! +' + (5 + q.n) + ' 🪙');
  }

  /* ----- Pre-K treasure hunt ----- */
  var L2HUNTS = [
    { skill: 'p_letters', say: 'Find the letter B!', target: 'B', items: ['B', 'D', 'P', 'R'] },
    { skill: 'p_letters', say: 'Find the letter M!', target: 'M', items: ['M', 'N', 'W', 'H'] },
    { skill: 'p_num', say: 'Find the number 3!', target: '3', items: ['3', '5', '8', '2'] },
    { skill: 'p_shapes', say: 'Find the star!', target: '⭐', items: ['⭐', '🔵', '🔺', '🟥'] },
    { skill: 'p_shapes', say: 'Find the circle!', target: '🔵', items: ['🔵', '⭐', '🔺', '🟥'] }
  ];
  function l2sprite(txt) {
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    x.fillStyle = 'rgba(255,250,210,0.92)'; x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fill();
    x.lineWidth = 8; x.strokeStyle = '#f2b632'; x.stroke();
    x.fillStyle = '#2b2b6b'; x.font = 'bold 72px Trebuchet MS, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 70);
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: true }));
    s.scale.set(1.4, 1.4, 1); return s;
  }
  function l2startHunt(force) {
    if (l2grade() !== 'prek' || !scene || !G) return;
    if (L2.hunt && !force) return;
    l2clearHunt();
    var h = l2P(L2HUNTS), spots = [[5.5, 17.5], [11.5, 17.5], [4.5, 10.5], [12.5, 10.5]];
    var items = l2S(h.items);
    L2.hunt = { h: h, list: [], wrong: 0 };
    items.forEach(function (ch, i) {
      var s = l2sprite(ch), x = spots[i][0], z = spots[i][1];
      s.position.set(x, fortY19() + 2.2, z); scene.add(s);
      L2.hunt.list.push({ s: s, ch: ch, x: x, z: z });
    });
    l2huntBanner();
    l2speak(h.say);
  }
  function l2clearHunt() { if (L2.hunt) L2.hunt.list.forEach(function (o) { scene.remove(o.s); }); L2.hunt = null; if (L2.banner) L2.banner.style.display = 'none'; }
  function l2huntBanner() {
    if (!L2.banner) { L2.banner = el('div', 'l2-hunt', ''); UI.root.appendChild(L2.banner); L2.banner.addEventListener('click', function () { if (L2.hunt) l2speak(L2.hunt.h.say); }); }
    L2.banner.style.display = L2.hunt ? 'block' : 'none';
    if (L2.hunt) L2.banner.innerHTML = '🔎 ' + esc(L2.hunt.h.say) + ' 🔊';
  }
  function l2update(dt) {
    if (!G || !scene) return;
    if (l2grade() === 'prek' && !L2.hunt && !L2.huntWait) { L2.huntWait = true; setTimeout(function () { l2startHunt(false); }, 1500); }
    if (L2.hunt) {
      var p = G.player;
      L2.hunt.list.forEach(function (o) { o.s.position.y = fortY19() + 2.2 + Math.sin((G.skyT || 0) * 2 + o.x) * 0.2; });
      for (var i = 0; i < L2.hunt.list.length; i++) {
        var o = L2.hunt.list[i];
        if (Math.hypot(o.x - p.x, o.z - p.z) < 1.2 && Math.abs(p.y - (fortY19() + 1)) < 3) {
          if (o.ch === L2.hunt.h.target) {
            var skill = L2.hunt.h.skill, wrong = L2.hunt.wrong;
            fireworks(o.x, o.y || fortY19() + 2, o.z, 5); snd('treasure');
            l2learn(skill, wrong === 0, 'hunt');
            l2speak('You found it! Great job!');
            l2clearHunt();
            l2spawnChest(o.x, o.z);
            notify('🎁 Treasure! Open the chest.');
          } else if (!o.cool || o.cool < performance.now()) { o.cool = performance.now() + 2500; L2.hunt.wrong++; l2speak('That is ' + o.ch + '. ' + L2.hunt.h.say); }
          break;
        }
      }
    }
    if (L2.chest) {
      L2.chest.t = (L2.chest.t || 0) + dt;
      var pp = G.player;
      if (Math.hypot(L2.chest.x - pp.x, L2.chest.z - pp.z) < 1.5) {
        var c = L2.chest; L2.chest = null; scene.remove(c.g);
        RPG.gold += 5; addInv(RAINBOW, 2); rpgSave(); fireworks(c.x, c.y, c.z, 4); snd('treasure');
        notify('🎁 Treasure chest! +5 🪙 +2 🌈');
      }
    }
  }
  function l2spawnChest(x, z) {
    var g = new THREE.Group();
    var b = box(0.9, 0.6, 0.7, '#9a6232'); b.position.y = 0.3; g.add(b);
    var lid = box(0.95, 0.2, 0.75, '#c08a3e'); lid.position.y = 0.7; g.add(lid);
    g.position.set(x, fortY19() + 1, z); scene.add(g);
    L2.chest = { g: g, x: x, z: z, y: fortY19() + 1 };
  }

  /* ----- Wilderness chest puzzle lock (optional) ----- */
  function l2wildLock(c) {
    var g = l2grade();
    if (!l2kid()) { openChest(c); return; }
    var t = { kind: 'lock', chest: c, wrong: 0 }, text, ans, ch, skill;
    if (g === 'prek') { var n = l2R(2, 5); skill = 'p_count'; ans = String(n); text = '🔒 ' + l2rep('⭐', n) + '<br>How many stars?'; ch = [String(n), String(n + 1), String(Math.max(1, n - 1))]; }
    else if (g === 'grade2') { var a = l2R(20, 60), b = l2R(5, 30); skill = 'g2_addsub'; ans = String(a + b); text = '🔒 Chest lock: ' + a + ' + ' + b + ' = ?'; ch = [ans, String(a + b + 1), String(a + b - 2), String(a + b + 10)]; }
    else { var m1 = l2R(3, 9), m2 = l2R(3, 9); skill = 'g3_mul'; ans = String(m1 * m2); text = '🔒 Chest lock: ' + m1 + ' × ' + m2 + ' = ?'; ch = [ans, String(m1 * m2 + m1), String(m1 * m2 - m2), String(m1 + m2)]; }
    t.ans = ans; t.skill = skill; t.say = text;
    ch = l2S(ch.filter(function (v, i, arr) { return arr.indexOf(v) === i; }));
    l2open(l2head('🎁 Locked chest') + '<div class="l2-note">' + text + ' ' + l2listen(text) + '</div><div class="l2-coins">' + ch.map(function (v) { return '<button type="button" class="l2-coin" data-l2="lock" data-v="' + v + '">' + v + '</button>'; }).join('') + '</div><div class="l2-msg"></div>', t);
  }

  /* ----- clicks ----- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-l2]'); if (!b || !L2.ui) return;
    var a = b.getAttribute('data-l2'), t = L2.task;
    if (a === 'close') { l2close(); return; }
    if (a === 'listen') { l2speak(b.getAttribute('data-say')); return; }
    if (!t) return;
    if (a === 'coin') { t.paid.push(+b.getAttribute('data-v')); l2drawTray(); }
    else if (a === 'uncoin') { t.paid.splice(+b.getAttribute('data-i'), 1); l2drawTray(); }
    else if (a === 'pay') l2pay();
    else if (a === 'ing') { var k = b.getAttribute('data-k'); t.put[k] = (t.put[k] || 0) + 1; l2drawTable(); }
    else if (a === 'uning') { var k2 = b.getAttribute('data-k'); t.put[k2] = Math.max(0, (t.put[k2] || 0) - 1); l2drawTable(); }
    else if (a === 'craft') l2doCraft();
    else if (a === 'checkbuild') l2checkBuild();
    else if (a === 'lock') {
      if (b.getAttribute('data-v') === t.ans) { var c = t.chest; l2learn(t.skill, t.wrong === 0, 'chest'); l2close(); openChest(c); }
      else { t.wrong++; l2learn(t.skill, false, 'chest'); l2msg('🙂 Not yet. Try another answer!', true); }
    }
  }, true);
  // drag a coin onto the counter
  document.addEventListener('dragstart', function (e) { var b = e.target.closest && e.target.closest('[data-l2="coin"]'); if (b && e.dataTransfer) e.dataTransfer.setData('text/plain', b.getAttribute('data-v')); });
  document.addEventListener('dragover', function (e) { if (e.target.closest && e.target.closest('[data-l2tray]')) e.preventDefault(); });
  document.addEventListener('drop', function (e) { var tr = e.target.closest && e.target.closest('[data-l2tray]'); if (tr && L2.task && L2.task.kind === 'pay') { e.preventDefault(); L2.task.paid.push(+e.dataTransfer.getData('text/plain') || 1); l2drawTray(); } });

  /* ---------- UI ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var noteT = null;
  function notify(text) { if (!UI) return; chat15(text); UI.note.textContent = text; UI.note.classList.add('show'); clearTimeout(noteT); noteT = setTimeout(function () { UI.note.classList.remove('show'); }, 2200); }
  function buildUI(root) {
    root.innerHTML = '';
    UI = { root: root };
    UI.cross = el('div', 'b3-cross', '+'); root.appendChild(UI.cross);
    UI.top = el('div', 'b3-top');
    UI.clock = el('div', 'b3-clock', '⏱️'); UI.top.appendChild(UI.clock);
    UI.where = el('div', 'b3-where', '🌲 Forest · 0, 0'); UI.top.appendChild(UI.where);
    UI.flyTag = el('div', 'b3-flytag', '🦋 Flying'); UI.top.appendChild(UI.flyTag);
    UI.dayBtn = el('button', 'b3-icon b3-day', '☀️'); UI.dayBtn.setAttribute('aria-label', 'Day / night'); UI.top.appendChild(UI.dayBtn);
    UI.viewBtn = el('button', 'b3-icon b3-view', '🎥'); UI.viewBtn.setAttribute('aria-label', 'Third-person view'); UI.top.appendChild(UI.viewBtn);
    UI.tankBtn = el('button', 'b3-icon b3-tank', '🛡️'); UI.tankBtn.setAttribute('aria-label', 'Tank'); UI.top.appendChild(UI.tankBtn);
    UI.mpBtn = el('button', 'b3-icon b3-mp', '👥'); UI.mpBtn.setAttribute('aria-label', 'Family World'); UI.top.appendChild(UI.mpBtn);
    UI.teamClock = el('div', 'b3-teamclock', '⏱️ Team time 10:00'); UI.teamClock.style.display = 'none'; UI.top.appendChild(UI.teamClock);
    UI.hearts = el('div', 'b3-hearts', ''); root.appendChild(UI.hearts);
    UI.hurt = el('div', 'b3-hurt'); root.appendChild(UI.hurt);
    UI.radar = el('canvas', 'b3-radar'); UI.radar.width = 160; UI.radar.height = 160; UI.radar.setAttribute('aria-label', 'Mini radar'); root.appendChild(UI.radar);
    UI.slotLabel = el('div', 'b3-slotlabel'); root.appendChild(UI.slotLabel);
    UI.boost = el('div', 'b3-boostpill', '⚡ Brain Boost'); UI.boost.style.display = 'none'; root.appendChild(UI.boost);
    UI.dboss = el('div', 'b3-boss b3-dboss', '<span>🐉 Sky Crystal Dragon</span><div class="b3-boss-bar"><i></i></div><button type="button" class="b3-strike" data-dstrike>⚡ Brain Strike!</button>'); root.appendChild(UI.dboss);
    UI.muteBtn = el('button', 'b3-icon b3-mute', '🔊'); UI.muteBtn.setAttribute('aria-label', 'Mute sounds'); UI.top.appendChild(UI.muteBtn);
    UI.fsBtn = el('button', 'b3-icon b3-fs', '⛶'); UI.fsBtn.setAttribute('aria-label', 'Fullscreen'); UI.top.appendChild(UI.fsBtn);
    var help = el('button', 'b3-icon', '❓'); help.setAttribute('aria-label', 'Help and menu'); UI.top.appendChild(help);
    var home = el('button', 'b3-icon', '🏠'); home.setAttribute('aria-label', 'Home'); UI.top.appendChild(home);
    root.appendChild(UI.top);
    // BQ3D-8 declutter: one status pill + 3 buttons, everything else in the gear drawer
    UI.pill = el('div', 'b3-pill'); UI.top.insertBefore(UI.pill, UI.top.firstChild);
    UI.pill.appendChild(UI.clock); UI.pill.appendChild(UI.hearts);
    UI.teamClock.style.display = 'none';
    UI.gearBtn = el('button', 'b3-icon b3-gear', '⚙️'); UI.gearBtn.setAttribute('aria-label', 'Quick menu'); UI.top.appendChild(UI.gearBtn);
    UI.gear = el('div', 'b3-gearpanel'); root.appendChild(UI.gear);
    UI.gearWhere = el('div', 'b3-gearwhere', '🌲 Forest · 0, 0'); UI.gear.appendChild(UI.gearWhere);
    [UI.dayBtn, UI.viewBtn, UI.muteBtn, help, home].forEach(function (b) { UI.gear.appendChild(b); });
    UI.radarBtn = el('button', 'b3-icon b3-radarbtn', '🧭 Radar'); UI.gear.appendChild(UI.radarBtn);
    UI.flyMenuBtn = el('button', 'b3-icon b3-flymenu', '🦋 Fly'); UI.gear.appendChild(UI.flyMenuBtn);
    UI.tankBtn.style.display = ''; UI.tankBtn.textContent = '🛡️ Tank'; UI.gear.appendChild(UI.tankBtn);
    UI.warpMoonBtn = el('button', 'b3-icon b3-warpmoon', '🪐 Warp to Moon'); UI.gear.appendChild(UI.warpMoonBtn);
    UI.warpCaveBtn = el('button', 'b3-icon b3-warpcave', '🕳️ Warp to Cave'); UI.gear.appendChild(UI.warpCaveBtn);
    UI.warpMoonBtn.addEventListener('click', function () { warpMoon(); UI.gear.classList.remove('show'); });
    UI.warpCaveBtn.addEventListener('click', function () { warpCave(); UI.gear.classList.remove('show'); });
    UI.where.style.display = 'none'; UI.flyTag.style.display = 'none';
    UI.gearBtn.addEventListener('click', function () { UI.gear.classList.toggle('show'); syncGear(); });
    UI.radarBtn.addEventListener('click', function () { UI.root.classList.toggle('b3-radar-on'); UI.root.classList.toggle('b3-radar-off'); syncGear(); });
    UI.flyMenuBtn.addEventListener('click', function () { toggleFly(); syncGear(); });
    UI.gear.addEventListener('click', function (e) { if (e.target.closest('button') && !e.target.closest('.b3-radarbtn') && !e.target.closest('.b3-flymenu') && !e.target.closest('.b3-day') && !e.target.closest('.b3-view') && !e.target.closest('.b3-mute')) UI.gear.classList.remove('show'); setTimeout(syncGear, 0); });
    help.addEventListener('click', function () { toggleMenu(); });
    UI.muteBtn.addEventListener('click', function () { toggleMute(); });
    UI.dboss.addEventListener('click', function (e) { if (e.target.closest('[data-dstrike]')) brainStrike(); });
    UI.dayBtn.addEventListener('click', function () { G.nightLock = G.nightLock === 2 ? 1 : 2; });
    UI.viewBtn.addEventListener('click', function () { toggleView(); });
    UI.tankBtn.addEventListener('click', function () { toggleTank(); });
    UI.mpBtn.addEventListener('click', function () { UI.mpPanel.classList.add('show'); renderMpPanel(); });
    UI.mpPanel = el('div', 'b3-mppanel'); root.appendChild(UI.mpPanel);
    UI.team = el('div', 'bq-lock b3-team'); root.appendChild(UI.team);
    UI.mpPanel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]') || e.target === UI.mpPanel) { UI.mpPanel.classList.remove('show'); return; }
      var wb = e.target.closest('[data-warp]'); if (wb) { warpTeammate(wb.getAttribute('data-warp')); return; }
      if (e.target.closest('[data-spawn]')) { warpSpawn(); return; }
      if (e.target.closest('[data-solo]')) { famPlaySolo(); return; }
      if (e.target.closest('[data-rejoin]')) { famRejoin(); return; }
      if (e.target.closest('[data-reconnect]')) { mpReconnectNow(); return; }
      if (e.target.closest('[data-custom]')) {
        var inp = UI.mpPanel.querySelector('.b3-mp-code'); var code = inp ? inp.value.replace(/[^a-z0-9]/gi, '').toLowerCase() : '';
        if (code.length < 2) return;
        famSolo = true; clearTimeout(famTimer); if (MP) mpLeave(true);
        mpFamily(false, 'bq3d-room-' + code);
        UI.mpPanel.classList.remove('show');
      }
    });
    UI.team.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tq]'); if (!b || !teamQ || teamQ.done) return;
      var pick = teamQ.q.ch[+b.getAttribute('data-tq')];
      if (pick === teamQ.q.a) {
        teamQ.n++; teamQ.wrong = ''; snd('good');
        if (teamQ.n >= TEAM_NEED) { teamQ.done = true; if (global.KidsLearn) KidsLearn.endRound(teamQ.q); } else teamQ.q = quizQ();
        if (MP && MP.role === 'host') teamProgress(0, teamQ.n);
        else mpSend({ t: 'tqp', n: teamQ.n });
        if (teamQ) renderTeam();
      } else { teamQ.wrong = 'Almost! ' + (teamQ.q.hint || '') + ' Try again!'; renderTeam(); }
    });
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
    UI.btns.innerHTML = '<button type="button" class="b3-btn b3-break" data-b="break">⛏️<span>Mine</span></button>' +
      '<button type="button" class="b3-btn b3-place" data-b="place">🧱<span>Build</span></button>' +
      '<button type="button" class="b3-btn b3-jump" data-b="jump">⬆️<span>Jump</span></button>' +
      '<button type="button" class="b3-btn b3-fly" data-b="fly">🦋<span>Fly</span></button>' +
      '<button type="button" class="b3-btn b3-down" data-b="down">⬇️<span>Down</span></button>' +
      '<button type="button" class="b3-btn b3-tankb" data-b="tank">🛡️<span>Tank</span></button>';
      '<button type="button" class="b3-btn b3-place" data-b="place">🧱<span>Place</span></button>' +
      '<button type="button" class="b3-btn b3-jump" data-b="jump">⤒<span>Jump</span></button>' +
      '<button type="button" class="b3-btn b3-fly" data-b="fly">🦋<span>Fly</span></button>' +
      '<button type="button" class="b3-btn b3-down" data-b="down">⤓<span>Down</span></button>' +
      '<button type="button" class="b3-btn b3-tankb" data-b="tank">🛡️<span>Tank</span></button>';
    root.appendChild(UI.btns);
    UI.btns.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('[data-b]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      var a = b.getAttribute('data-b');
      if (a === 'break') { startFire(e); return; } else if (a === 'place') { if (G.tank) toggleTank(false); else placeBlock(); } else if (a === 'fly') toggleFly();
      else if (a === 'tank') toggleTank();
      else if (a === 'exit') toggleTank(false);
      else if (a === 'jump') {
        jumpPid = e.pointerId;
        G.btnUp = true;
        var now = performance.now();
        if (now - lastJumpTap < 320) { toggleFly(); lastJumpTap = 0; } else lastJumpTap = now;
      } else if (a === 'down') { G.btnDown = true; tapDown22(); }
    });
    var release = function (e) {
      if (G) {
        if (!e || e.pointerId === jumpPid || e.type !== 'pointerup' || true) { G.btnUp = false; G.btnDown = false; }
      }
      if (e) endFire(e);
    };
    UI.btns.addEventListener('pointerup', release); UI.btns.addEventListener('pointercancel', release);
    UI.btns.addEventListener('pointermove', function (e) { moveFire(e); });
    global.addEventListener('pointerup', function (e) { endFire(e); if (G && jumpPid != null && e.pointerId === jumpPid) { G.btnUp = false; G.btnDown = false; jumpPid = null; } });
    global.addEventListener('pointercancel', function (e) { endFire(e); });
    global.addEventListener('pointermove', function (e) { moveFire(e); });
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
        startBrainBoost();
        if (opts.onStars) opts.onStars(2);
      } else renderVault('Almost! ' + q.hint + ' Try again!');
    });
    UI.lock.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lq]'); if (b) { answerLock(+b.getAttribute('data-lq')); return; }
      if (e.target.closest('[data-home]')) exitGame();
    });
    UI.menu.addEventListener('click', function (e) {
      if (e.target.closest('[data-resume]') || e.target === UI.menu) { toggleMenu(false); return; }
      if (e.target.closest('[data-reset]')) { if (G && G.world15) { G.edits = {}; G.times = {}; saveWorld15(); } else { try { localStorage.removeItem(saveKey()); } catch (err) {} } toggleMenu(false); start(opts); return; }
      if (e.target.closest('[data-home]')) exitGame();
    });
    renderHotbar();
  }
  function renderHotbar() {
    if (!UI || !G) return;
    renderTabs21();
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
    if (k === 'e') { if (rpgNear && rpgPanel && !rpgPanel.classList.contains('show')) { if (rpgNear.id === 'villager') openVillager18(rpgNear.vil); else if (rpgNear.id === 'camp21') openCamp21(); else if (rpgNear.id === 'store19' || rpgNear.id === 'fletch19') open19(rpgNear); else openRpg(rpgNear.id); } else placeBlock(); return; }
    if ((k === 'tab' || k === 'q') && !G.paused) { e.preventDefault(); if (!e.repeat) cycleTab21(); return; }
    if (/^[0-9]$/.test(k)) { var si = k === '0' ? 9 : +k - 1, ti21 = tabOf21(HOTBAR[G.sel]).items; if (si < ti21.length) { G.sel = HOTBAR.indexOf(ti21[si]); renderHotbar(); showSlotLabel(); } return; }
    if (k === ' ') {
      var now = performance.now();
      if (now - lastSpace < 300) { toggleFly(); lastSpace = 0; } else lastSpace = now;
    }
    if ((k === 'shift' || k === 'c') && !e.repeat && !keys[k]) tapDown22();
    keys[k] = true;
  }
  function onKeyUp(e) { keys[e.key.toLowerCase()] = false; }
  var lastDown22 = 0;
  function tapDown22() {
    if (!G || G.paused || !G.player.fly) { lastDown22 = 0; return; }
    var now = performance.now();
    if (lastDown22 && now - lastDown22 <= 350) {
      lastDown22 = 0;
      toggleFly(false);
      G.btnDown = false; keys.shift = false; keys.c = false;
      notify('Flying off');
    } else lastDown22 = now;
  }
  function toggleFly(v) {
    if (!G || G.paused) return G && G.player.fly;
    lastDown22 = 0;
    var p = G.player; p.fly = v == null ? !p.fly : !!v; p.vy = 0;
    UI.flyTag.classList.toggle('show', p.fly); UI.root.classList.toggle('b3-flying', p.fly);
    UI.btns.querySelector('.b3-fly').classList.toggle('on', p.fly);
    notify(p.fly ? '🦋 Flying! Look up and soar!' : 'Landed!');
    return p.fly;
  }
  function bindPointer(cv) {
    document.addEventListener('pointerup', mouseUp22);
    document.addEventListener('pointercancel', mouseUp22);
    global.addEventListener('blur', blur22);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    UI.root.addEventListener('pointerdown', unlockAudio, true);
    UI.root.addEventListener('keydown', unlockAudio, true);
    UI.root.addEventListener('pointerdown', function (e) {
      if (!G || G.paused) return;
      if (e.target.closest('button') || e.target.closest('.b3-hotbar') || e.target.closest('.b3-top')) return;
      var r = UI.root.getBoundingClientRect();
      if (e.pointerType === 'touch' || touch) {
        if (e.clientX - r.left < r.width * 0.42 && e.clientY - r.top > r.height * 0.35 && stick.id == null) {
          stick.id = e.pointerId; snapStick(e, r); moveStick(e);
        } else if (look.id == null) { if (e.pointerType === 'touch') { pinch15 = {}; pinchUsed15 = false; pinch15[e.pointerId] = { x: e.clientX, y: e.clientY }; } look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; look.sx = e.clientX; look.sy = e.clientY; look.t = performance.now(); look.moved = 0; look.right = e.clientX - r.left >= r.width * 0.42; }
        else if (e.pointerType === 'touch' && G.third && Object.keys(pinch15).length === 1) {
          pinch15[e.pointerId] = { x: e.clientX, y: e.clientY }; pinchD15 = pinchDist15(); pinchUsed15 = true;
          try { e.preventDefault(); } catch (err) {}
        }
      } else {
        if (e.button === 0 && e.target === cv && isBow22()) beginBow22('mouse', e.pointerId);
        if (document.pointerLockElement !== cv && !drag) { try { var pr = cv.requestPointerLock && cv.requestPointerLock(); if (pr && pr.catch) pr.catch(function () {}); } catch (err) {} }
        drag = { x: e.clientX, y: e.clientY, moved: 0, btn: e.button, bow22: isBow22() };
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
      if (e.button === 0) { if (!isBow22() && !(bowDraw22 && bowDraw22.kind === 'mouse')) breakBlock(); } else if (e.button === 2) placeBlock();
    });
    cv.addEventListener('wheel', function (e) { if (!G || G.paused) return; e.preventDefault(); if (G.third && !e.shiftKey) { zoom15(e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0); return; } var wt21 = tabOf21(HOTBAR[G.sel]).items, wi21 = wt21.indexOf(HOTBAR[G.sel]); G.sel = HOTBAR.indexOf(wt21[(wi21 + (e.deltaY > 0 ? 1 : wt21.length - 1)) % wt21.length]); renderHotbar(); showSlotLabel(); }, { passive: false });
    UI.hotbar.addEventListener('pointerdown', function (e) { var b = e.target.closest('[data-slot]'); if (b && G) { G.sel = +b.getAttribute('data-slot'); renderHotbar(); showSlotLabel(); } });
  }
  function turn(dx, dy) { var p = G.player; p.yaw -= dx * 0.0032; p.pitch -= dy * 0.0032; p.pitch = Math.max(-1.5, Math.min(1.5, p.pitch)); }
  function snapStick(e, r) {
    // CODM-style floating stick: move the ring centre right under the thumb
    var half = UI.stick.offsetWidth / 2 || 55;
    var cx = Math.max(r.left + half * 0.6, Math.min(e.clientX, r.left + r.width * 0.42 - half * 0.4));
    var cy = Math.max(r.top + r.height * 0.3, Math.min(e.clientY, r.bottom - half * 0.6));
    stick.cx = cx; stick.cy = cy;
    UI.stick.classList.add('active'); UI.stick.classList.remove('sprint');
    UI.stick.style.transition = 'none';
    UI.stick.style.left = (cx - r.left - half) + 'px'; UI.stick.style.top = (cy - r.top - half) + 'px'; UI.stick.style.bottom = 'auto';
  }
  function resetStick() {
    stick.id = null; stick.x = stick.y = 0;
    if (!UI || !UI.stick) return;
    UI.stick.firstChild.style.transform = '';
    UI.stick.classList.remove('active', 'sprint');
    UI.stick.style.transition = '';
    UI.stick.style.left = ''; UI.stick.style.top = ''; UI.stick.style.bottom = '';
  }
  function moveStick(e) {
    var dx = e.clientX - stick.cx, dy = e.clientY - stick.cy, m = Math.hypot(dx, dy), max = 44;
    if (m > max) { dx *= max / m; dy *= max / m; }
    stick.x = dx / max; stick.y = dy / max;
    UI.stick.firstChild.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    UI.stick.classList.toggle('sprint', stick.y < -0.92 && Math.abs(stick.x) < 0.45);
  }
  function onPointerMove(e) {
    if (!G) return;
    if (e.pointerId === stick.id) { moveStick(e); return; }
    if (pinch15[e.pointerId]) {
      pinch15[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (Object.keys(pinch15).length >= 2) {
        var pd = pinchDist15();
        if (pinchD15 > 0 && pd > 0) zoom15((pinchD15 - pd) * 0.035);
        pinchD15 = pd;
        if (e.pointerId === look.id) { look.x = e.clientX; look.y = e.clientY; }
        return;
      }
    }
    if (e.pointerId === look.id) { turn(e.clientX - look.x, e.clientY - look.y); look.moved = (look.moved || 0) + Math.abs(e.clientX - look.x) + Math.abs(e.clientY - look.y); look.x = e.clientX; look.y = e.clientY; return; }
    if (drag && G && !G.paused && document.pointerLockElement !== renderer.domElement) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; turn(dx, dy);
    }
  }
  function onPointerUp(e) {
    if (e.pointerId === stick.id) resetStick();
    if (pinch15[e.pointerId]) {
      delete pinch15[e.pointerId];
      var rest = Object.keys(pinch15);
      if (rest.length === 1) {
        var rid = +rest[0]; look.id = rid; look.x = pinch15[rid].x; look.y = pinch15[rid].y;
        pinchD15 = 0;
        if (!drag || e.pointerType === 'touch') return;
      } else { pinchD15 = 0; pinchUsed15 = false; }
    }
    if (e.pointerId === look.id) { look.id = null; }
    if (drag) {
      if (G && !G.paused && document.pointerLockElement !== renderer.domElement && drag.moved < 6 && e.target === renderer.domElement) { if (drag.btn === 2) placeBlock(); else if (!(drag.bow22 || isBow22())) breakBlock(); }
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
    scene.fog = new THREE.Fog('#8fd0ff', 90, 420);
    camera = new THREE.PerspectiveCamera(75, 1, 0.1, 900);
    camera.rotation.order = 'YXZ';
    G.hemi = new THREE.HemisphereLight('#ffffff', '#6b8f5a', 1.0); scene.add(G.hemi);
    var sun = new THREE.DirectionalLight('#fff6d8', 1.1); sun.position.set(30, 60, 20); scene.add(sun); G.sunL = sun;
    var sunBall = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 18), new THREE.MeshBasicMaterial({ color: '#fff2a0', fog: false }));
    sunBall.position.set(300, 330, -200); scene.add(sunBall); sunBallRef = sunBall;
    var sunGlow = new THREE.Mesh(new THREE.SphereGeometry(104, 24, 18), new THREE.MeshBasicMaterial({ color: '#ffd35a', transparent: true, opacity: 0.22, fog: false, depthWrite: false }));
    sunBall.add(sunGlow);
    var atlas = makeAtlas();
    loadCC0Textures();
    G.matSolid = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
    G.matWater = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false });
    G.partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    G.hl = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.005, 1.005, 1.005)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }));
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
    if (!G.paused) {
      {
        updatePlayer(dt); updateFuses(dt); updateRings(dt); updateSlimes(dt); updateZombies(dt); updateCombat(dt); updateHearts(dt); updateFun(dt); updateFire8(dt); updateFireLabel(); updateRpg(dt); updateVillagers18(dt); updateWild21(dt); updateWaves19(dt); l2update(dt);
      }
    }
    updateParts(dt); updateBolts(dt); updateSky(dt); updateHeld(dt);
    var p = G.player;
    camera.rotation.set(p.pitch, p.yaw, 0);
    updateCameraView(dt);
    updateAvatar(dt);
    mpTick(dt);
    streamChunks(3);
    updateWhere();
    if (G.stars) G.stars.position.set(p.x - 40, 0, p.z - 40);
    if (G.moon) G.moon.position.set(p.x - 50, 60, p.z + 70);
    if (G.shake > 0) { G.shake -= dt; camera.position.x += (Math.random() - 0.5) * G.shake * 0.4; camera.position.y += (Math.random() - 0.5) * G.shake * 0.4; }
    var t = G.paused ? null : raycast(6);
    if (t) { G.hl.visible = true; G.hl.position.set(t.x + 0.5, t.y + 0.5, t.z + 0.5); } else G.hl.visible = false;
    if (UI.clock) UI.clock.style.display = 'none';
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
    scene.background = c; scene.fog.color.copy(c).lerp(new THREE.Color('#ffe2b8'), 0.35 * (1 - night));
    G.hemi.intensity = 1.0 - night * 0.35; G.sunL.intensity = 1.1 - night * 0.6;
    var space = G.player ? Math.max(0, Math.min(1, (G.player.y - 38) / 30)) : 0;
    G.space = space;
    if (space > 0) {
      c = c.clone().lerp(new THREE.Color('#03040f'), space);
      scene.background = c; scene.fog.color.copy(c);
      scene.fog.near = 90 + space * 110; scene.fog.far = 420 + space * 300;
    } else { scene.fog.near = 90; scene.fog.far = 420; }
    if (G.player && G.player.z < WZ21 + 5 && G.player.y < 60) {
      var sk21 = Math.min(1, Math.max(0, (WZ21 + 5 - G.player.z) / 15));
      c = c.clone().lerp(new THREE.Color('#595b55'), 0.72 * sk21);
      scene.background = c; scene.fog.color.lerp(new THREE.Color('#4d4c43'), 0.75 * sk21);
    }
    G.stars.material.opacity = Math.max(night, space);
    G.moon.visible = night > 0.2 && space < 0.5;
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
    G.slimes = []; G.king = null;
  }
  function groundY(x, z, fromY) {
    for (var y = Math.min(SY - 1, Math.floor(fromY)); y >= 0; y--) if (solid(getB(Math.floor(x), y, Math.floor(z)))) return y + 1;
    return 0;
  }
  function updateSlimes(dt) {
    var p = G.player;
    if (MP && MP.role === 'client') {
      for (var ci = G.slimes.length - 1; ci >= 0; ci--) {
        var cm = G.slimes[ci];
        if (cm.hp <= 0) { scene.remove(cm.g); if (cm.king) G.king = null; G.slimes.splice(ci, 1); continue; }
        cm.g.position.set(cm.x, cm.y, cm.z);
        if (cm.hurt > 0) { cm.hurt -= dt; cm.body.material.emissive = new THREE.Color('#ff2020'); } else cm.body.material.emissive = new THREE.Color('#000000');
      }
      if (UI.boss) { var kk = G.king, nr = kk && Math.hypot(p.x - kk.x, p.y - kk.y, p.z - kk.z) < 22; UI.boss.classList.toggle('show', !!nr); if (nr) UI.boss.querySelector('i').style.width = Math.max(0, kk.hp / kk.maxhp * 100) + '%'; }
      return;
    }
    for (var i = G.slimes.length - 1; i >= 0; i--) {
      var m = G.slimes[i];
      if (m.hp <= 0) {
        scene.remove(m.g); G.slimes.splice(i, 1);
        burst(Math.floor(m.x), Math.floor(m.y), Math.floor(m.z), m.king ? '#ffd23a' : '#5fd35f', m.king ? 40 : 10, m.king ? 8 : 4);
        if (m.king) { fireworks(m.x, m.y, m.z, 6); G.king = null; G.kingRespawn = 25; RB.forEach(function (c) { burst(Math.floor(m.x), Math.floor(m.y + 1), Math.floor(m.z), c, 10, 9); }); popup(m.x, m.y + 3, m.z, '👑 DEFEATED!', '#ffe14a'); addInv(RAINBOW, 10); snd('good'); notify('👑 King Slime defeated! +10 Rainbow blocks 🌈 +5 ⭐'); if (opts.onStars) opts.onStars(5); }
        else { snd('good'); if (Math.random() < 0.5) addInv(RAINBOW, 1); }
        continue;
      }
      m.t -= dt;
      moveRoam21(m, dt, m.king ? 2.2 : 1.8, m.king ? 18 : 12);
      var gy = m.y;
      m.vy = Math.sin(Date.now() / 180 + m.size) > 0 ? 1 : 0;
      var sq = m.vy > 0.5 ? 1.15 : (m.y <= gy + 0.01 ? 0.9 : 1);
      m.g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      m.g.position.set(m.x, m.y, m.z);
      if (m.face21 != null) m.g.rotation.y = m.face21;
      if (m.hurt > 0) { m.hurt -= dt; m.body.material.emissive = new THREE.Color(m.hurt > 0 ? '#ff2020' : '#000000'); }
      // gentle bump: small knockback, no damage (kid friendly)
      var pd = Math.hypot(p.x - m.x, p.z - m.z);
      if (inWild21(p.x, p.z) && pd < m.size * 0.6 + 0.3 && Math.abs(p.y - m.y) < m.size && m.bumpT == null) { p.vx += (p.x - m.x) * 6; p.vz += (p.z - m.z) * 6; p.vy = Math.max(p.vy, 4); m.bumpT = 1; }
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
      var mobsW = allMobs(); for (var i = 0; i < mobsW.length; i++) { var m = mobsW[i]; if (Math.hypot(x - m.x, y - (m.y + m.size * 0.4), z - m.z) < m.size * 0.65 + 0.2) { s = m; break; } }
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
      var u0 = tt[0] / 512, u1 = (tt[0] + 64) / 512, v1 = 1 - tt[1] / 256, v0 = 1 - (tt[1] + 64) / 256;
      // BoxGeometry uv: 4 verts per face
      for (var f = 0; f < 6; f++) { uv.setXY(f * 4, u0, v1); uv.setXY(f * 4 + 1, u1, v1); uv.setXY(f * 4 + 2, u0, v0); uv.setXY(f * 4 + 3, u1, v0); }
      uv.needsUpdate = true;
    }
    var p = G.player, moving = Math.hypot(p.vx, p.vz) > 0.5;
    if (moving) G.bob += dt * 9;
    var sw = 0; if (G.swingT > 0) { G.swingT -= dt; sw = Math.sin((1 - G.swingT / 0.25) * Math.PI); }
    G.held.position.set(0.42 - sw * 0.12 + Math.sin(G.bob) * 0.015, -0.36 + Math.abs(Math.cos(G.bob)) * 0.02 - sw * 0.1, -0.8 - sw * 0.15);
    G.held.rotation.set(0.2 - sw * 0.9, -0.5 + sw * 0.3, 0.1);
    updateBowDraw22();
    var draw22 = bowFraction22();
    if (bowDraw22) {
      G.held.position.x -= 0.12 * draw22;
      G.held.position.y += 0.06 * draw22;
      G.held.position.z += 0.25 * draw22;
      G.held.rotation.x += 0.25 * draw22;
    }
  }


  /* ---------- BQ3D-3: combat, weapons, tank, third-person ---------- */
  function lookVec() { var p = G.player, cp = Math.cos(p.pitch); return [-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp]; }
  function mobInFront(range, minDot) {
    var p = G.player, d = lookVec(), best = null, bs = -1;
    var ox = p.x, oy = p.y + EYE * 0.8, oz = p.z;
    allMobs().forEach(function (m) {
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
  function hitMob(m, dmg, fromNet) {
    if (!m || m.hp <= 0) return;
    if (!fromNet && MP && MP.role === 'client') { mpSend({ t: 'hit', id: m.nid, d: dmg }); if (m.zombie) m.mine = true; }
    if (!fromNet) dmg = dmg * dmgMul();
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
        setB(bx, by, bz, AIR);
        if (Math.random() < 0.3) burst(bx, by, bz, BLOCK_COL[id] || '#999', 2, 6);
      }
      rebuildAll(); G.dirty = true;
    }
    burst(Math.floor(x), Math.floor(y), Math.floor(z), '#ffb13a', 16, 8);
    RB.forEach(function (c) { burst(Math.floor(x), Math.floor(y), Math.floor(z), c, 2, 7); });
    snd('boom'); G.shake = 0.4;
    allMobs().slice().forEach(function (m) { if (Math.hypot(m.x - x, m.y + m.size * 0.4 - y, m.z - z) < radius + m.size * 0.5) hitMob(m, dmg); });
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
      var mobsP = allMobs(); for (var j = 0; j < mobsP.length; j++) { var m = mobsP[j]; if (Math.hypot(nx - m.x, ny - (m.y + m.size * 0.4), nz - m.z) < m.size * 0.7 + 0.3) { hit = m; break; } }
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
      if (G.kingRespawn <= 0) { G.kingRespawn = 0; }
    }
    updatePops(dt);
  }

  /* Brain Strike */
  function brainStrike() {
    if (!G || G.paused || (!G.king && !G.dragon)) return;
    var q = null;
    try { if (global.BlocksGame && BlocksGame.quizQuestion) q = BlocksGame.quizQuestion(opts.grade, !!opts.adult); } catch (e) {}
    if (!q) q = { q: 'What is 2 + 3?', a: '5', ch: ['4', '5', '6'], hint: 'Count up!' };
    G.vault = { t: null, q: q, strike: true }; G.paused = true;
    renderVault(''); UI.vault.classList.add('show');
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  }
  function doBrainStrike() {
    var k = G.king; if (!k && G.dragon) { dragonStrike(); return; } if (!k) return;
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
  function camSolid(x, y, z) {
    var id = getB(Math.floor(x), Math.floor(y), Math.floor(z));
    return solid(id);
  }
  function updateCameraView(dt) {
    var p = G.player;
    var hx = p.x, hy = p.y + EYE, hz = p.z;
    if (!G.third) { camera.position.set(hx, hy, hz); G.camDist = 0; return; }
    var d = lookVec();
    var zoom = Math.max(3, Math.min(14, G.zoom15 || 7));
    var elev = Math.max(-1.35, Math.min(1.4, 0.46 - (p.pitch + 0.08)));
    var up = 1, side = 0;
    var ax = hx, ay = p.y + 1.65, az = hz;
    var tx = ax + Math.sin(p.yaw) * Math.cos(elev) * zoom;
    var ty = ay + Math.sin(elev) * zoom;
    var tz = az + Math.cos(p.yaw) * Math.cos(elev) * zoom;
    // ray-step from shoulder anchor toward desired camera position
    var vx = tx - ax, vy = ty - ay, vz = tz - az, len = Math.hypot(vx, vy, vz) || 1;
    var allowed = len, steps = Math.ceil(len / 0.1);
    for (var i = 1; i <= steps; i++) {
      var f = i / steps;
      if (camSolid(ax + vx * f, ay + vy * f, az + vz * f)) { allowed = Math.max(0.3, len * (i - 1) / steps - 0.35); break; }
    }
    if (G.camLen == null || Math.abs(G.camLen - allowed) > 6) G.camLen = allowed;
    if (allowed < G.camLen) G.camLen = allowed; // pull in immediately
    else G.camLen += (allowed - G.camLen) * Math.min(1, (dt || 0.016) * 6); // ease back out
    var k = G.camLen / len;
    camera.position.set(ax + vx * k, ay + vy * k, az + vz * k);
    G.camDist = G.camLen;
    G.camClipped = allowed < len - 0.01;
    if (side > 0 || up > 0) {
      // look at the point the crosshair ray from the eyes hits (or far ahead) so aim matches the crosshair
      var hit = raycastEye(40), far = 40;
      var lx = hx + d[0] * far, ly = hy + d[1] * far, lz = hz + d[2] * far;
      if (hit) {
        var tt = rayBoxEntry(hx, hy, hz, d[0], d[1], d[2], hit);
        if (tt > 1.2) { tt += 0.02; lx = hx + d[0] * tt; ly = hy + d[1] * tt; lz = hz + d[2] * tt; }
      }
      camera.lookAt(lx, ly, lz);
    }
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
      if (bowDraw22) { var pull22 = bowFraction22(); a.armR.rotation.x = -1.5 + 0.45 * pull22; a.armL.rotation.x = -1.5; }
      a.wings.visible = !!p.fly;
      if (p.fly) a.wings.children.forEach(function (w) { w.rotation.y = Math.sin(G.time2 = (G.time2 || 0) + dt * 0.5) * 0.4 * w.userData.sd; });
      var id = HOTBAR[G.sel];
      a.sword.visible = id === SWORD; a.wand.visible = id === WAND; a.launcher.visible = id === ROCKET;
      a.block.visible = !(id === SWORD || id === WAND || id === ROCKET);
      if (a.block.visible && G.avatarSel !== id) {
        G.avatarSel = id;
        var tile = faceTiles(id)[2], tt = TILE[tile], uv = a.block.geometry.getAttribute('uv');
        var u0 = tt[0] / 512, u1 = (tt[0] + 64) / 512, v1 = 1 - tt[1] / 256, v0 = 1 - (tt[1] + 64) / 256;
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

  /* ---------- BQ3D-4: zombies, hearts, Family World multiplayer, team quiz ---------- */
  var MP = null, mpToken = 0, peerLoading = null;
  var famSilent = false, famConnecting = false, famSolo = false, famTimer = null, famRunning = false;
  var FAMILY3D_ID = 'bq3d-family-coray-world-1';
  var TEAM_TIME = 600, TEAM_NEED = 3;
  var mobSeq = 1, netApplying = false, netOut = [];
  function myName() { return String(opts.playerName || 'Player').slice(0, 16); }
  function myAv() { return String(opts.playerAvatar || '').slice(0, 4); }
  function isNightNow() {
    var t = G.nightLock === 2 ? 0.75 : G.nightLock === 1 ? 0.2 : G.dayT;
    return t > 0.62 && t < 0.97;
  }
  function inCave() {
    var p = G.player, h = heightAt(Math.floor(p.x), Math.floor(p.z));
    if (p.y + 1 > h - 2) return false;
    for (var y = Math.floor(p.y + 2); y < SY; y++) if (solid(getB(Math.floor(p.x), y, Math.floor(p.z)))) return true;
    return false;
  }
  function mkZombie(x, y, z) {
    var g = new THREE.Group();
    var skin = new THREE.MeshLambertMaterial({ color: '#6fd15a' });
    var head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), skin); head.position.y = 1.55; g.add(head);
    var eyeM = new THREE.MeshBasicMaterial({ color: '#ff2a2a' });
    [-1, 1].forEach(function (sd) { var e = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.04), eyeM); e.position.set(sd * 0.12, 1.58, -0.26); g.add(e); });
    var torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.3), new THREE.MeshLambertMaterial({ color: '#2fd0d0' })); torso.position.y = 0.95; g.add(torso);
    var armL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.7), skin); armL.position.set(-0.38, 1.2, -0.4); g.add(armL);
    var armR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.7), skin); armR.position.set(0.38, 1.2, -0.4); g.add(armR);
    var legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.6, 0.26), new THREE.MeshBasicMaterial({ color: '#3450b0' })); legL.geometry.translate(0, -0.3, 0); legL.position.set(-0.15, 0.6, 0); g.add(legL);
    var legR = legL.clone(); legR.position.x = 0.15; g.add(legR);
    g.position.set(x, y, z); scene.add(g);
    return { zombie: true, nid: mobSeq++, g: g, body: torso, head: head, legL: legL, legR: legR, x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, size: 1.6, hp: 8, maxhp: 8, hurt: 0, walk: Math.random() * 6, dir: 0, atk: 0 };
  }
  function removeZombieMesh(z) { if (z && z.g) scene.remove(z.g); }
  function spawnZombieNear() {
    if (!inWild21(G.player.x, G.player.z)) return;
    var p = G.player, a = Math.random() * Math.PI * 2, d = 9 + Math.random() * 7;
    var x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    var y = inCave() ? groundY(x, z, p.y + 1) : heightAt(Math.floor(x), Math.floor(z)) + 1;
    if (y < 1) return;
    G.zombies.push(mkZombie(x, y, z));
  }
  function nearestTarget(x, z) {
    var best = { x: G.player.x, y: G.player.y, z: G.player.z, me: true }, bd = Math.hypot(G.player.x - x, G.player.z - z);
    if (MP && MP.role === 'host') Object.keys(MP.players).forEach(function (k) { var q = MP.players[k]; if (!q.has) return; var d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = { x: q.x, y: q.y, z: q.z, q: q }; } });
    return best;
  }
  function hurtPlayer(n) {
    if (!G || G.hp <= 0) return;
    if (!G.player || !inWild21(G.player.x, G.player.z)) return;
    if (G.invuln > 0) return;
    G.hp = Math.max(0, G.hp - n); G.invuln = 1.2; G.regenT = 0;
    snd('hit'); G.shake = 0.3;
    if (UI.hurt) { UI.hurt.classList.add('show'); setTimeout(function () { if (UI && UI.hurt) UI.hurt.classList.remove('show'); }, 250); }
    if (G.hp <= 0) {
      var sp = spawnPoint(); G.player.x = sp.x; G.player.y = sp.y; G.player.z = sp.z; G.player.vx = G.player.vy = G.player.vz = 0;
      G.hp = 10; G.invuln = 2;
      controlWaves21('stop'); notify('🏡 You fell in the Wilderness! You are safe at the fort and kept all your items.');
    }
  }
  function updateHearts(dt) {
    if (G.invuln > 0) G.invuln -= dt;
    if (G.hp < maxHp()) { G.regenT = (G.regenT || 0) + dt; if (G.regenT > 4) { G.regenT = 0; G.hp = Math.min(maxHp(), G.hp + 1); } }
    if (UI.hearts) {
      var s = '❤️ ' + G.hp;
      if (UI.hearts.dataset.s !== s) { UI.hearts.dataset.s = s; UI.hearts.textContent = s; }
      UI.hearts.classList.toggle('hurt', G.invuln > 0.8);
    }
  }
  function updateZombies(dt) {
    if (!G.zombies) G.zombies = [];
    var hostOrSolo = !(MP && MP.role === 'client');
    if (hostOrSolo) {
    var p = G.player;
    for (var i = G.zombies.length - 1; i >= 0; i--) {
      var z = G.zombies[i];
      if (z.hp <= 0) {
        removeZombieMesh(z); G.zombies.splice(i, 1);
        burst(Math.floor(z.x), Math.floor(z.y + 1), Math.floor(z.z), '#ffe14a', 14, 6); burst(Math.floor(z.x), Math.floor(z.y + 1), Math.floor(z.z), '#5fae4a', 10, 5);
        popup(z.x, z.y + 2.2, z.z, '⭐ Zombie popped!', '#ffe14a');
        if (hostOrSolo || z.mine) { addInv(RAINBOW, 1); if (opts.onStars) opts.onStars(1); if (RPG) { RPG.gold += 5; questEvent('zomb'); addXp('combat', 30); rpgSave(); popup(z.x, z.y + 3, z.z, '+5 🪙', '#ffe14a'); } }
        snd('good');
        continue;
      }
      if (hostOrSolo) {
        moveRoam21(z, dt, 2.0, 16);
        z.dir = z.face21 || 0;
      } else {
        var k = Math.min(1, dt * 10);
        z.x += ((z.tx == null ? z.x : z.tx) - z.x) * k; z.y += ((z.ty == null ? z.y : z.ty) - z.y) * k; z.z += ((z.tz == null ? z.z : z.tz) - z.z) * k;
        if (inWild21(p.x, p.z) && sight21(z, p) && Math.hypot(p.x - z.x, p.z - z.z) < 1.0 && Math.abs(p.y - z.y) < 1.8 && G.invuln <= 0) { hurtPlayer(1); p.vx += (p.x - z.x) * 5; p.vz += (p.z - z.z) * 5; }
      }
      z.walk += dt * 7;
      z.legL.rotation.x = Math.sin(z.walk) * 0.6; z.legR.rotation.x = -Math.sin(z.walk) * 0.6;
      z.g.position.set(z.x, z.y, z.z);
      z.g.rotation.y = z.dir || 0;
      if (z.hurt > 0) { z.hurt -= dt; z.body.material.emissive = new THREE.Color('#ff2020'); z.head.material.emissive = new THREE.Color('#ff2020'); }
      else { z.body.material.emissive = new THREE.Color('#000000'); z.head.material.emissive = new THREE.Color('#000000'); }
    }
    }
    if (MP && MP.role === 'host') Object.keys(MP.players).forEach(function (k) { var q = MP.players[k]; if (q.hurtCd > 0) q.hurtCd -= dt; });
  }
  function allMobs() { var a = (G.slimes || []).concat(G.zombies || []); if (G.dragon) a.push(G.dragon); return a; }

  /* remote edits */
  function noteEdit(x, y, z, id) {
    if (G && G.world15 && !netApplying) {
      var k = x + ',' + y + ',' + z;
      G.times[k] = Math.max(Date.now(), (G.times[k] || 0) + 1);
      queueWorldSave15();
      if (MP) netOut.push(x, y, z, id, G.times[k]);
      return;
    }
    if (netApplying || !MP) return;
    netOut.push(x, y, z, id);
  }
  function flushEdits() {
    if (!MP || !netOut.length) return;
    var list = netOut; netOut = [];
    for (var k = 0; k < list.length; k += 800) {
      var chunk = list.slice(k, k + 800);
      if (G && G.world15) {
        var msg15 = { t: 'ws', w: G.world15, l: chunk };
        if (MP.role === 'host') mpBroadcast(msg15); else mpSend(msg15);
        continue;
      }
      if (MP.role === 'host') mpBroadcast({ t: 'e', l: chunk });
      else mpSend({ t: 'e', l: chunk });
    }
  }
  function applyEdits(l) {
    if (!Array.isArray(l)) return;
    netApplying = true;
    for (var i = 0; i + 3 < l.length; i += 4) {
      var ex = l[i] | 0, ey = l[i + 1] | 0, ez = l[i + 2] | 0, id = l[i + 3] | 0;
      if (ey < 0 || ey >= SY) continue;
      G.edits[ex + ',' + ey + ',' + ez] = id;
      var cx = cdiv(ex), cz = cdiv(ez), c = G.cmap.get(ckey(cx, cz));
      if (c) c.data[lidx(ex - cx * CS, ey, ez - cz * CS)] = id;
    }
    netApplying = false;
    rebuildAll(); G.dirty = true;
  }
  function worldEditList() { return editKeyList(); }

  /* networking */
  function PeerCtor() { return global.Peer || (global.peerjs && global.peerjs.Peer) || null; }
  function loadPeerLib() {
    if (PeerCtor()) return Promise.resolve(PeerCtor());
    if (peerLoading) return peerLoading;
    var srcs = ['https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'];
    peerLoading = new Promise(function (res, rej) {
      var i = 0;
      function next() {
        if (i >= srcs.length) { peerLoading = null; rej(new Error('cdn')); return; }
        var s = document.createElement('script'); s.src = srcs[i++]; s.async = true;
        s.onload = function () { if (PeerCtor()) res(PeerCtor()); else next(); };
        s.onerror = function () { next(); };
        document.head.appendChild(s);
      }
      next();
    });
    return peerLoading;
  }
  function peerOpts() {
    var o = { debug: 0, pingInterval: 5000, config: { iceServers: [
      { urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.relay.metered.ca:80' },
      { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
      { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
      { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
    ] } };
    try {
      var q = new URLSearchParams(global.location.search).get('peerhost');
      if (q && /^(localhost|127\.0\.0\.1):\d{2,5}$/.test(q)) { var hp = q.split(':'); o.host = hp[0]; o.port = +hp[1]; o.path = '/'; o.secure = false; }
    } catch (e) {}
    return o;
  }
  function sendC(conn, msg) {
    if (!conn) return;
    if (conn.open) { try { conn.send(msg); } catch (e) {} return; }
    if (!conn._bqQ) {
      conn._bqQ = [];
      conn.on('open', function () { var q = conn._bqQ || []; conn._bqQ = null; for (var i = 0; i < q.length; i++) { try { if (conn.open) conn.send(q[i]); } catch (e) {} } });
    }
    if (conn._bqQ.length < 60) conn._bqQ.push(msg);
  }
  function mpSend(msg) { if (MP && MP.role === 'client') sendC(MP.conn, msg); }
  function mpBroadcast(msg, except) { if (MP && MP.role === 'host') Object.keys(MP.players).forEach(function (k) { var q = MP.players[k]; if (q !== except) sendC(q.conn, msg); }); }
  function mpCount() { return MP ? 1 + Object.keys(MP.players).length : 0; }
  function famSoloParam() { try { return new URLSearchParams(global.location.search).get('solo') === '1'; } catch (e) { return false; } }
  function famWanted() { return famRunning && !famSolo && !famSoloParam() && !!G; }
  function famSchedule(ms) { clearTimeout(famTimer); if (!famWanted()) return; famTimer = setTimeout(famAuto, ms == null ? 300 : ms); }
  function famAuto() {
    if (!famWanted() || MP || famConnecting) return;
    if (lockShown()) { famSchedule(1500); return; }
    mpFamily(true);
  }
  function famFail() { famConnecting = false; if (famWanted()) famSchedule(6000 + Math.random() * 3000); }
  function famRetryLater() { if (famWanted()) famSchedule(1500 + Math.random() * 1500); }
  function famPlaySolo() {
    famSolo = true; clearTimeout(famTimer); mpToken++; famConnecting = false;
    if (MP) mpLeave(true);
    notify('🏠 Playing solo. Tap 👥 to rejoin the Family World.');
    renderMpPanel();
  }
  function mpReconnectNow() {
    famSolo = false;
    if (MP) mpLeave(true);
    mpToken++; famConnecting = false;
    notify('🔄 Reconnecting to the 3D Family World…');
    famSchedule(50); renderMpPanel();
  }
  function mpHealthCheck() {
    if (!famWanted()) return;
    if (!MP) { if (!famConnecting) famSchedule(50); return; }
    var peer = MP.peer;
    try { if (peer && peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) {}
    if (MP.role === 'client' && MP.conn && !MP.conn.open) { mpClientLost(); return; }
    if (MP.role === 'client') MP.lastHost = performance.now();
  }
  function famRejoin() { famSolo = false; famSchedule(50); renderMpPanel(); }
  function familyId() { return MP.customId || FAMILY3D_ID; }
  function mpFamily(silent, customId) {
    if (MP || !G || lockShown()) return;
    var tok = ++mpToken, rounds = 0;
    var targetId = customId || FAMILY3D_ID;
    famSilent = !!silent; famConnecting = true;
    loadPeerLib().then(function () { if (tok !== mpToken || !G) return; tryJoin(); }).catch(function () { if (tok === mpToken) famFail(); });
    function alive() { return tok === mpToken && !!G && !MP; }
    function tryJoin() {
      if (!alive()) return;
      rounds++;
      if (rounds > 5) { famFail(); return; }
      var peer, conn = null, done = false, over = false, to = null;
      try { peer = new Peer(peerOpts()); } catch (e) { famFail(); return; }
      function cleanup() { clearTimeout(to); try { peer.destroy(); } catch (e) {} }
      function next(fn, ms) { if (over) return; over = true; cleanup(); setTimeout(fn, ms || 0); }
      to = setTimeout(function () { if (!done) next(tryHost, 100); }, 2500);
      peer.on('open', function () {
        if (over || !alive()) { if (!over) { over = true; cleanup(); } return; }
        conn = peer.connect(targetId, { reliable: true, serialization: 'json' });
        conn.on('open', function () { sendC(conn, { t: 'hi', n: myName(), a: myAv(), w: G && G.world15 }); });
        conn.on('data', function (d) {
          if (!d || typeof d !== 'object' || (over && !done)) return;
          if (done) { if (MP && MP.conn === conn) mpClientRecv(d); return; }
          if (d.t === 'w') { if (!alive() || lockShown()) { over = true; cleanup(); return; } done = true; over = true; clearTimeout(to); mpStartClient(peer, conn, d, targetId); }
          else if (d.t === 'full') { over = true; cleanup(); famFail(); }
        });
        conn.on('close', function () { if (!done) next(tryJoin, 700); else if (MP && MP.conn === conn) mpClientLost(); });
      });
      peer.on('error', function (err) {
        var t = err && err.type;
        if (done) { if (MP && MP.peer === peer && t !== 'peer-unavailable') return; return; }
        if (over) return;
        if (t === 'peer-unavailable') next(tryHost, 50);
        else if (t === 'unavailable-id') next(tryJoin, 300);
        else next(function () { famFail(); });
      });
    }
    function tryHost() {
      if (!alive()) return;
      var peer, opened = false, dead = false, to = null;
      try { peer = new Peer(targetId, peerOpts()); } catch (e) { famFail(); return; }
      to = setTimeout(function () { if (!opened) { dead = true; try { peer.destroy(); } catch (e) {} if (tok === mpToken) famFail(); } }, 20000);
      peer.on('open', function () {
        if (dead) return; opened = true; clearTimeout(to);
        if (!alive()) { try { peer.destroy(); } catch (e) {} return; }
        MP = { role: 'host', peer: peer, players: {}, myId: 0, family: !customId, customId: customId || null, team: { left: sharedCarry != null ? sharedCarry : TEAM_TIME, quiz: false, prog: {} }, snapT: 0, sendT: 0 };
        peer.on('connection', mpOnConn);
        famConnecting = false;
        updateMpHud();
      });
      peer.on('error', function (err) {
        var t = err && err.type;
        if (opened || dead) return;
        dead = true; clearTimeout(to); try { peer.destroy(); } catch (e) {}
        if (t === 'unavailable-id') setTimeout(tryJoin, 400 + Math.random() * 600); else if (tok === mpToken) famFail();
      });
      peer.on('disconnected', function () { setTimeout(function () { try { if (MP && MP.peer === peer && !peer.destroyed) peer.reconnect(); } catch (e) {} }, 1500); });
    }
  }
  function mpOnConn(conn) {
    if (!MP || MP.role !== 'host') { try { conn.close(); } catch (e) {} return; }
    conn.on('data', function (d) { mpHostRecv(conn, d); });
    conn.on('close', function () { mpDropConn(conn); });
    conn.on('error', function () { mpDropConn(conn); });
  }
  function rosterRows() {
    var a = [[0, myName(), myAv()]];
    Object.keys(MP.players).forEach(function (k) { var q = MP.players[k]; a.push([q.id, q.name, q.av]); });
    return a;
  }
  function mpHostRecv(conn, d) {
    if (!MP || MP.role !== 'host' || !G || !d || typeof d !== 'object') return;
    var q = conn._bqId != null ? MP.players[conn._bqId] : null;
    if (d.t === 'probe') { sendC(conn, { t: 'count', n: mpCount() }); return; }
    if (d.t === 'hi') {
      if (q) return;
      if (G.world15 && d.w !== G.world15) { try { conn.close(); } catch (e) {} return; }
      if (mpCount() >= 4) { sendC(conn, { t: 'full' }); return; }
      var id = 1; while (MP.players[id]) id++;
      conn._bqId = id;
      q = MP.players[id] = { id: id, name: String(d.n || 'Friend').slice(0, 16), av: String(d.a || '').slice(0, 4), conn: conn, has: false, x: 0, y: 0, z: 0, yaw: 0, fly: false, tank: false, moving: false };
      sendC(conn, { t: 'w', you: id, host: myName(), night: G.nightLock || 0, dayT: G.dayT, hp: [G.player.x, G.player.y, G.player.z], tl: MP.team ? MP.team.left : TEAM_TIME, qb: MP.team && MP.team.quiz ? 1 : 0 });
      if (!G.world15) {
        var e = worldEditList();
        for (var k = 0; k < e.length; k += 800) sendC(conn, { t: 'e', l: e.slice(k, k + 800) });
      }
      sendC(conn, { t: 'r' });
      mpBroadcast({ t: 'ro', l: rosterRows() });
      notify('👋 ' + q.name + ' logged in.');
      mpBroadcast({ t: 'login15', n: q.name }, q);
      updateMpHud();
      return;
    }
    if (!q) return;
    q.seen = performance.now();
    if (d.t === 'wq') { recvWorld15(conn, d); return; }
    if (d.t === 'ws') {
      if (G.world15 && d.w === G.world15 && Array.isArray(d.l)) {
        applyWorld15(d.l);
        mpBroadcast({ t: 'ws', w: G.world15, l: d.l }, q);
      }
      return;
    }
    if (d.t === 'p' && Array.isArray(d.r)) setRemoteRow(q, d.r);
    else if (d.t === 'e' && Array.isArray(d.l)) { if (!G.world15) { applyEdits(d.l); mpBroadcast({ t: 'e', l: d.l }, q); } }
    else if (d.t === 'wv19') applyWaveNet19(d);
    else if (d.t === 'fhit19') { if (MP.role === 'host') hostFoeHit19(d); }
    else if (d.t === 'wctl21') { if (MP.role === 'host') { if (d.a === 'start') { if (q.has && inWild21(q.x, q.z) && Math.hypot(q.x - CAMP21.x, q.z - CAMP21.z) < 10) { var sk21 = Object.keys(MP.players).filter(function (k) { return MP.players[k] === q; })[0]; if (sk21 != null) startWaves21(sk21); } } else if (d.a === 'stop') stopLocal21(); } }
    else if (d.t === 'hit') {
      var m = findMob(d.id | 0);
      if (m) { var before = m.hp; hitMob(m, Math.max(1, Math.min(15, d.d | 0)), true); if (m.zombie) m.mine = false; }
    }
    else if (d.t === 'tqp') teamProgress(q.id, d.n | 0);
    else if (d.t === 'lvl') { rpgToastMsg('🎉 ' + String(d.m || '').slice(0, 60)); mpBroadcast({ t: 'lvl', m: d.m }, q); }
    else if (d.t === 'bye') mpDropConn(conn);
  }
  function mpDropConn(conn) {
    if (!MP || MP.role !== 'host' || conn._bqId == null) return;
    var q = MP.players[conn._bqId]; if (!q || q.conn !== conn) return;
    delete MP.players[conn._bqId];
    removeRemoteMesh(q);
    if (MP.team) { delete MP.team.prog[q.id]; if (MP.team.quiz) setTimeout(teamCheckDone, 0); }
    mpBroadcast({ t: 'ro', l: rosterRows() });
    updateMpHud();
  }
  function findMob(id) {
    var all = allMobs();
    for (var i = 0; i < all.length; i++) if (all[i].nid === id) return all[i];
    return null;
  }
  function setRemoteRow(q, r) {
    q.x = +r[1] || 0; q.y = +r[2] || 0; q.z = +r[3] || 0; q.yaw = +r[4] || 0; q.pitch = +r[5] || 0;
    q.fly = !!r[6]; q.tank = !!r[7]; q.moving = !!r[8]; q.sel = r[9] | 0; if (r.length > 10) q.lv = r[10] | 0; q.has = true;
    q.posAt = performance.now();
  }
  function myRow() {
    var p = G.player;
    return [MP.myId, Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.z * 100) / 100, Math.round(p.yaw * 100) / 100, Math.round(p.pitch * 100) / 100, p.fly ? 1 : 0, G.tank ? 1 : 0, Math.hypot(p.vx, p.vz) > 0.5 ? 1 : 0, G.sel | 0, RPG ? totalLvl() : 1];
  }
  function mpStartClient(peer, conn, w, targetId) {
    MP = { role: 'client', peer: peer, conn: conn, players: {}, myId: w.you | 0, family: targetId === FAMILY3D_ID, teamLeft: typeof w.tl === 'number' ? w.tl : TEAM_TIME, lastHost: performance.now(), sendT: 0 };
    MP.players[0] = { id: 0, name: String(w.host || 'Host').slice(0, 16), av: '', has: false, x: 0, y: 0, z: 0 };
    if (typeof w.dayT === 'number') G.dayT = w.dayT;
    if (w.night != null) G.nightLock = w.night | 0;
    if (lockShown()) { UI.lock.classList.remove('show'); G.paused = false; }
    if (w.qb) setTimeout(function () { if (MP && MP.role === 'client') teamShowQuiz(true); }, 50);
    if (Array.isArray(w.hp)) {
      // spawn the new player right next to the host so you see each other immediately
      var spx = +w.hp[0] + 3, spz = +w.hp[2] - 4;
      warpTo(spx, +w.hp[1], spz);
      var hp2 = G.player; hp2.yaw = Math.atan2(-( (+w.hp[0]) - hp2.x), -((+w.hp[2]) - hp2.z));
    }
    famConnecting = false;
    conn.on('close', function () { if (MP && MP.conn === conn) mpClientLost(); });
    updateMpHud();
    if (G.world15) {
      MP.wok17 = false;
      sendWorld15(conn);
      setTimeout(function () {
        if (MP && MP.role === 'client' && MP.conn === conn && G && G.world15 && !MP.wok17) sendWorld15(conn);
      }, 6000);
    }
  }
  function mpClientRecv(d) {
    if (!MP || MP.role !== 'client' || !G || !d) return;
    MP.lastHost = performance.now();
    if (d.t === 'wok') { MP.wok17 = true; return; }
    if (d.t === 'ws' || d.t === 'wq') recvWorld15(MP.conn, d);
    else if (d.t === 'login15') notify('👋 ' + String(d.n || 'Friend').slice(0, 16) + ' logged in.');
    else if (d.t === 'e') { if (!G.world15) applyEdits(d.l); }
    else if (d.t === 'r') { notify(G.world15 ? '👨‍👩‍👧‍👦 Joined ' + world15(G.world15).name + "'s World!" : '👨‍👩‍👧‍👦 Joined 3D Family World!'); updateMpHud(); }
    else if (d.t === 'ro' && Array.isArray(d.l)) {
      var keep = {};
      d.l.forEach(function (r) {
        var pid = r[0] | 0; if (pid === MP.myId) return; keep[pid] = 1;
        var q = MP.players[pid]; if (!q) q = MP.players[pid] = { id: pid, name: '', av: '', has: false, x: 0, y: 0, z: 0 };
        q.name = String(r[1] || 'Friend').slice(0, 16); q.av = String(r[2] || '').slice(0, 4);
      });
      Object.keys(MP.players).forEach(function (k) { if (!keep[k]) { removeRemoteMesh(MP.players[k]); delete MP.players[k]; } });
      updateMpHud();
    }
    else if (d.t === 's') {
      if (typeof d.dayT === 'number') G.dayT = d.dayT;
      if (d.night != null) G.nightLock = d.night | 0;
      if (typeof d.tt === 'number') MP.teamLeft = d.tt;
      if (d.qb && !(UI.team && UI.team.classList.contains('show'))) teamShowQuiz(true);
      if (!d.qb && UI.team && UI.team.classList.contains('show') && MP.quizSeen17) { teamFinish(); }
      if (d.qb) MP.quizSeen17 = true; else MP.quizSeen17 = false;
      if (Array.isArray(d.p)) d.p.forEach(function (r) {
        var pid = r[0] | 0; if (pid === MP.myId) return;
        var q = MP.players[pid]; if (!q) q = MP.players[pid] = { id: pid, name: 'Friend', av: '', has: false };
        setRemoteRow(q, r);
      });
      if (Array.isArray(d.m)) syncMobs(d.m);
      if (Array.isArray(d.z)) syncZombies(d.z);
    }
    else if (d.t === 'hurt') hurtPlayer(Math.max(1, Math.min(3, d.n | 0)));
    else if (d.t === 'lvl') rpgToastMsg('🎉 ' + String(d.m || '').slice(0, 60));
    else if (d.t === 'tq') {
      teamView.list = Array.isArray(d.l) ? d.l.map(function (r) { return { id: r[0] | 0, name: String(r[1] || ''), av: String(r[2] || ''), n: r[3] | 0 }; }) : [];
      if (d.on) { if (!(UI.team && UI.team.classList.contains('show'))) teamShowQuiz(true); else renderTeam(); }
    }
    else if (d.t === 'tqd') { MP.teamLeft = d.left | 0; if (UI.team && UI.team.classList.contains('show')) teamFinish(); }
    else if (d.t === 'end') mpClientLost();
  }
  function syncMobs(rows) {
    var seen = {};
    rows.forEach(function (r) {
      var id = r[0] | 0; seen[id] = 1;
      var m = null;
      for (var i = 0; i < G.slimes.length; i++) if (G.slimes[i].nid === id) m = G.slimes[i];
      if (!m) { m = mkSlime(+r[2], +r[3], +r[4], !!r[1]); m.nid = id; G.slimes.push(m); if (r[1]) G.king = m; }
      m.x = +r[2]; m.y = +r[3]; m.z = +r[4]; m.hp = r[5]; m.maxhp = r[6] || m.maxhp;
      if (r[7]) m.hurt = Math.max(m.hurt, 0.15);
      m.g.position.set(m.x, m.y, m.z);
    });
    for (var j = G.slimes.length - 1; j >= 0; j--) {
      var s = G.slimes[j];
      if (!seen[s.nid]) { scene.remove(s.g); if (s.king) G.king = null; G.slimes.splice(j, 1); }
    }
  }
  function syncZombies(rows) {
    if (!G.zombies) G.zombies = [];
    var seen = {};
    rows.forEach(function (r) {
      var id = r[0] | 0; seen[id] = 1;
      var z = null;
      for (var i = 0; i < G.zombies.length; i++) if (G.zombies[i].nid === id) z = G.zombies[i];
      if (!z) { z = mkZombie(+r[1], +r[2], +r[3]); z.nid = id; G.zombies.push(z); }
      z.tx = +r[1]; z.ty = +r[2]; z.tz = +r[3]; z.hp = r[4]; z.dir = +r[5] || 0;
      if (r[6]) z.hurt = Math.max(z.hurt, 0.15);
    });
    for (var j = G.zombies.length - 1; j >= 0; j--) if (!seen[G.zombies[j].nid]) { removeZombieMesh(G.zombies[j]); G.zombies.splice(j, 1); }
  }
  function mpClientLost() {
    if (!MP || MP.role !== 'client') return;
    if (MP.teamLeft != null) sharedCarry = MP.teamLeft;
    var m = MP; MP = null; mpToken++;
    try { m.conn.close(); } catch (e) {}
    try { m.peer.destroy(); } catch (e) {}
    Object.keys(m.players).forEach(function (k) { removeRemoteMesh(m.players[k]); });
    if (UI.team && UI.team.classList.contains('show')) { UI.team.classList.remove('show'); G.paused = false; }
    if (m.family && famWanted()) { notify('📡 Reconnecting to the 3D Family World…'); famRetryLater(); }
    updateMpHud();
  }
  function mpLeave(silent) {
    if (!MP) return;
    var m = MP; MP = null; mpToken++;
    if (m.role === 'host') {
      Object.keys(m.players).forEach(function (k) { sendC(m.players[k].conn, { t: 'end' }); removeRemoteMesh(m.players[k]); });
      setTimeout(function () { Object.keys(m.players).forEach(function (k) { try { m.players[k].conn.close(); } catch (e) {} }); try { m.peer.destroy(); } catch (e) {} }, 300);
    } else {
      sendC(m.conn, { t: 'bye' });
      Object.keys(m.players).forEach(function (k) { removeRemoteMesh(m.players[k]); });
      setTimeout(function () { try { m.conn.close(); } catch (e) {} try { m.peer.destroy(); } catch (e) {} }, 250);
    }
    if (UI.team && UI.team.classList.contains('show')) { UI.team.classList.remove('show'); if (G) G.paused = false; }
    updateMpHud();
  }
  function mpShutdown() {
    famRunning = false; clearTimeout(famTimer); famConnecting = false; mpToken++;
    if (MP) mpLeave(true);
  }

  /* remote avatars */
  function makeNametag(text) {
    var c = document.createElement('canvas'); c.width = 256; c.height = 64;
    var x = c.getContext('2d');
    x.fillStyle = 'rgba(10,20,40,0.72)'; x.fillRect(8, 8, 240, 48);
    x.strokeStyle = '#ffe14a'; x.lineWidth = 4; x.strokeRect(8, 8, 240, 48);
    x.fillStyle = '#ffffff'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String(text || 'Friend').slice(0, 14), 128, 34);
    var tex = new THREE.CanvasTexture(c);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    sp.scale.set(2.2, 0.55, 1);
    return sp;
  }
  function makeRemoteAvatar() {
    var a = new THREE.Group();
    var skin = '#f1c27d', shirt = '#e07a2f', pants = '#3b3f8f';
    var head = box(0.5, 0.5, 0.5, skin); head.position.y = 1.5; a.add(head);
    var hair = box(0.54, 0.16, 0.54, '#3a2414'); hair.position.y = 1.72; a.add(hair);
    [-1, 1].forEach(function (sd) { var e = box(0.09, 0.1, 0.04, '#1a1a2a'); e.position.set(sd * 0.12, 1.52, -0.26); a.add(e); });
    var torso = box(0.55, 0.7, 0.3, shirt); torso.position.y = 0.9; a.add(torso);
    a.armL = box(0.2, 0.65, 0.22, shirt); a.armL.geometry.translate(0, -0.28, 0); a.armL.position.set(-0.38, 1.22, 0); a.add(a.armL);
    a.armR = box(0.2, 0.65, 0.22, shirt); a.armR.geometry.translate(0, -0.28, 0); a.armR.position.set(0.38, 1.22, 0); a.add(a.armR);
    a.legL = box(0.24, 0.6, 0.26, pants); a.legL.geometry.translate(0, -0.3, 0); a.legL.position.set(-0.15, 0.6, 0); a.add(a.legL);
    a.legR = box(0.24, 0.6, 0.26, pants); a.legR.geometry.translate(0, -0.3, 0); a.legR.position.set(0.15, 0.6, 0); a.add(a.legR);
    a.wings = new THREE.Group();
    [-1, 1].forEach(function (sd) {
      var w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.05), new THREE.MeshBasicMaterial({ color: '#b8f4ff', transparent: true, opacity: 0.85 }));
      w.position.set(sd * 0.65, 1.15, 0.2); w.rotation.z = sd * 0.3; a.wings.add(w);
    });
    a.add(a.wings);
    a.tank = new THREE.Group();
    var hull = box(2.2, 0.7, 3.0, '#2f6b3a'); hull.position.y = 0.75; a.tank.add(hull);
    var trim = box(2.3, 0.15, 3.1, '#39d0d8', true); trim.position.y = 1.12; a.tank.add(trim);
    [-1, 1].forEach(function (sd) { var tr = box(0.5, 0.7, 3.3, '#2a2a2a'); tr.position.set(sd * 1.3, 0.35, 0); a.tank.add(tr); });
    var tur = box(1.4, 0.6, 1.5, '#3d8a4a'); tur.position.y = 1.5; a.tank.add(tur);
    var bar = box(0.28, 0.28, 2.2, '#444a55'); bar.position.set(0, 1.55, -1.6); a.tank.add(bar);
    a.add(a.tank);
    a.tag = makeNametag('Friend'); a.tag.position.y = 2.35; a.add(a.tag);
    var beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 40, 6), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.45, fog: false, depthWrite: false }));
    beacon.position.y = 22; a.add(beacon); a.beacon = beacon;
    var halo = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 6, 24), new THREE.MeshBasicMaterial({ color: '#4ff0ff', fog: false }));
    halo.rotation.x = Math.PI / 2; halo.position.y = 0.08; a.add(halo);
    scene.add(a);
    return a;
  }
  function removeRemoteMesh(q) { if (q && q.mesh) { scene.remove(q.mesh); q.mesh = null; } }
  function updateRemotes(dt) {
    if (!MP) return;
    Object.keys(MP.players).forEach(function (k) {
      var q = MP.players[k];
      if (!q.has) { if (q.mesh) q.mesh.visible = false; return; }
      if (!q.mesh) { q.mesh = makeRemoteAvatar(); q.tagName = ''; }
      var a = q.mesh;
      if (q.posAt && performance.now() - q.posAt > 10000) { a.visible = false; return; }
      a.visible = true;
      if (a.userData.ix == null || Math.hypot(q.x - a.userData.ix, q.y - a.userData.iy, q.z - a.userData.iz) > 12) { a.userData.ix = q.x; a.userData.iy = q.y; a.userData.iz = q.z; }
      var kk = Math.min(1, (dt || 0.016) * 12);
      a.userData.ix += (q.x - a.userData.ix) * kk; a.userData.iy += (q.y - a.userData.iy) * kk; a.userData.iz += (q.z - a.userData.iz) * kk;
      a.position.set(a.userData.ix, a.userData.iy, a.userData.iz); a.rotation.y = q.yaw || 0;
      var label = (q.av ? q.av + ' ' : '') + (q.name || 'Friend') + (q.lv ? ' · Lv ' + q.lv : '');
      if (q.tagName !== label) { q.tagName = label; a.remove(a.tag); a.tag = makeNametag(label); a.tag.position.y = q.tank ? 2.8 : 2.35; a.add(a.tag); }
      a.tank.visible = !!q.tank;
      a.wings.visible = !!q.fly && !q.tank;
      [a.armL, a.armR, a.legL, a.legR].forEach(function (m) { m.visible = !q.tank; });
      a.children.forEach(function (c) { if (c !== a.tank && c !== a.tag && c !== a.wings) c.visible = !q.tank; });
      if (q.moving) q.walk = (q.walk || 0) + dt * 10; 
      var amp = q.moving ? 0.7 : 0;
      a.legL.rotation.x = Math.sin(q.walk || 0) * amp; a.legR.rotation.x = -Math.sin(q.walk || 0) * amp;
      a.armL.rotation.x = -Math.sin(q.walk || 0) * amp; a.armR.rotation.x = Math.sin(q.walk || 0) * amp;
    });
  }

  function mobSnapshot() {
    var m = [], z = [];
    (G.slimes || []).forEach(function (s) { if (!s.nid) s.nid = mobSeq++; m.push([s.nid, s.king ? 1 : 0, r2(s.x), r2(s.y), r2(s.z), s.hp, s.maxhp, s.hurt > 0 ? 1 : 0]); });
    (G.zombies || []).forEach(function (s) { if (!s.nid) s.nid = mobSeq++; z.push([s.nid, r2(s.x), r2(s.y), r2(s.z), s.hp, r2(s.dir || 0), s.hurt > 0 ? 1 : 0]); });
    return { m: m, z: z };
  }
  function r2(v) { return Math.round(v * 100) / 100; }
  function mpTick(dt) {
    if (!G) return;
    drainRemesh17();
    if (!MP) { updateMpHud(); return; }
    flushEdits();
    if (MP.role === 'host') {
      teamTick(dt);
      var nowMs = performance.now();
      Object.keys(MP.players).forEach(function (k) { var q = MP.players[k]; if (q.seen && nowMs - q.seen > 20000) mpDropConn(q.conn); });
      if ((MP.snapT -= dt) <= 0) {
        MP.snapT = 1 / 10;
        var rows = [myRow()];
        Object.keys(MP.players).forEach(function (k) { var q = MP.players[k]; if (q.has) rows.push([q.id, r2(q.x), r2(q.y), r2(q.z), r2(q.yaw), r2(q.pitch || 0), q.fly ? 1 : 0, q.tank ? 1 : 0, q.moving ? 1 : 0, q.sel | 0]); });
        var ms = mobSnapshot();
        mpBroadcast({ t: 's', p: rows, m: ms.m, z: ms.z, dayT: G.dayT, night: G.nightLock || 0, tt: Math.ceil(MP.team ? MP.team.left : TEAM_TIME), qb: MP.team && MP.team.quiz ? 1 : 0 });
      }
    } else {
      if ((MP.sendT -= dt) <= 0) { MP.sendT = 1 / 12; mpSend({ t: 'p', r: myRow() }); }
      if (performance.now() - MP.lastHost > 12000) mpClientLost();
    }
    updateRemotes(dt);
    updateMpHud();
  }
  function updateMpHud() {
    if (!UI || !UI.mpBtn) return;
    var txt = '👥';
    if (MP) txt = '👥 ' + mpCount();
    else if (famConnecting) txt = '👥 …';
    if (UI.mpBtn.textContent !== txt) UI.mpBtn.textContent = txt;
    if (UI.teamClock) {
      UI.teamClock.style.display = 'none';
      var show = false;
      if (MP) {
        var left = MP.role === 'host' ? (MP.team ? MP.team.left : TEAM_TIME) : (MP.teamLeft == null ? TEAM_TIME : MP.teamLeft);
        left = Math.max(0, Math.ceil(left));
        UI.teamClock.textContent = '⏱️ Team time ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
        if (UI.clock) UI.clock.textContent = '⏱️ ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      }
    }
    if (UI.mpPanel && UI.mpPanel.classList.contains('show')) { var sig = (MP ? MP.role + ':' + Object.keys(MP.players).map(function (k) { return k + MP.players[k].name; }).join(',') : 'none') + famSolo; if (sig !== UI.mpSig) { UI.mpSig = sig; renderMpPanel(); } }
  }
  function renderMpPanel() {
    if (!UI || !UI.mpPanel) return;
    var html = '<div class="b3-mp-card"><h2>👥 3D Family World</h2>';
    if (MP) {
      html += '<p class="b3-mp-status">' + (mpCount() > 1 ? '🟢 ' : '🟡 ') + (MP.role === 'host' ? 'Hosting' : 'Connected') + ' · ' + mpCount() + ' player' + (mpCount() === 1 ? '' : 's') + (mpCount() === 1 ? ' — waiting for family to join…' : ' — look for the gold beacon!') + '</p><ul>';
      html += '<li>' + esc(myAv() + ' ' + myName()) + ' (you)</li>';
      Object.keys(MP.players).forEach(function (k) { var q = MP.players[k]; html += '<li class="b3-mp-mate"><span>' + esc((q.av || '') + ' ' + (q.name || 'Friend')) + '</span><button type="button" class="b3-mp-btn b3-warp" data-warp="' + esc(k) + '">✨ Warp</button></li>'; });
      html += '</ul>';
    } else html += '<p class="b3-mp-status">' + (famSolo ? 'Playing solo.' : '🟡 Connecting…') + '</p>';
    html += '<button type="button" class="b3-mp-btn b3-reconnect" data-reconnect>🔄 Reconnect</button>';
    if (famSolo) html += '<button type="button" class="b3-mp-btn" data-rejoin>👨‍👩‍👧‍👦 Rejoin Family World</button>';
    else html += '<button type="button" class="b3-mp-btn" data-solo>🏠 Play solo</button>';
    html += '<details><summary>Custom room code</summary><input class="b3-mp-code" maxlength="8" placeholder="code"><button type="button" class="b3-mp-btn" data-custom>Join code</button></details>';
    html += '<button type="button" class="b3-mp-btn b3-spawnbtn" data-spawn>🏠 Spawn</button>';
    html += '<button type="button" class="b3-mp-btn" data-close>Close</button></div>';
    UI.mpPanel.innerHTML = html;
  }

  /* team quiz */
  var teamQ = null, teamView = { list: [] };
  function teamList() {
    var t = MP.team, list = [{ id: 0, name: myName(), av: myAv(), n: t.prog[0] || 0 }];
    Object.keys(MP.players).forEach(function (k) { var q = MP.players[k]; list.push({ id: q.id, name: q.name, av: q.av, n: t.prog[q.id] || 0 }); });
    return list.sort(function (a, b) { return a.id - b.id; });
  }
  function teamBroadcast() {
    if (!MP || MP.role !== 'host' || !MP.team) return;
    mpBroadcast({ t: 'tq', on: MP.team.quiz ? 1 : 0, left: Math.ceil(MP.team.left), l: teamList().map(function (p) { return [p.id, p.name, p.av, p.n]; }) });
  }
  function teamTick(dt) {
    return;
    if (!MP || MP.role !== 'host') return;
    if (!MP.team) MP.team = { left: TEAM_TIME, quiz: false, prog: {} };
    var t = MP.team;
    if (t.quiz) return;
    if (mpCount() < 2) return;
    if (lockShown()) { UI.lock.classList.remove('show'); G.paused = false; }
    t.left -= dt;
    if (t.left <= 0) { t.left = 0; teamStartQuiz(); }
  }
  function teamStartQuiz() {
    var t = MP.team; t.quiz = true; t.prog = {};
    teamBroadcast(); teamView.list = teamList(); teamShowQuiz(true);
  }
  function teamCheckDone() {
    if (!MP || MP.role !== 'host' || !MP.team || !MP.team.quiz) return;
    var all = teamList().every(function (p) { return p.n >= TEAM_NEED; });
    if (all) {
      MP.team.quiz = false; MP.team.left = TEAM_TIME;
      mpBroadcast({ t: 'tqd', left: TEAM_TIME });
      teamFinish();
    } else teamBroadcast();
  }
  function teamProgress(id, n) {
    if (!MP || !MP.team || !MP.team.quiz) return;
    MP.team.prog[id] = Math.max(MP.team.prog[id] || 0, Math.max(0, Math.min(TEAM_NEED, n | 0)));
    teamCheckDone();
  }
  function quizQ() {
    try { if (global.BlocksGame && BlocksGame.quizQuestion) return BlocksGame.quizQuestion(opts.grade, !!opts.adult); } catch (e) {}
    return { q: 'What is 2 + 3?', a: '5', ch: ['4', '5', '6'], hint: 'Count up!' };
  }
  function teamShowQuiz(fresh) {
    return;
    if (!UI.team) return;
    if (fresh || !teamQ) teamQ = { n: 0, q: quizQ(), wrong: '', done: false };
    G.paused = true;
    UI.team.classList.add('show');
    renderTeam();
  }
  function teamFinish() {
    teamQ = null;
    if (UI.team) UI.team.classList.remove('show');
    if (G) G.paused = false;
    snd('good'); notify('🎉 Team Quiz Complete! +10:00!');
    if (G) fireworks(G.player.x, G.player.y, G.player.z, 6);
  }
  function renderTeam() {
    if (!UI.team || !teamQ) return;
    var list = (MP && MP.role === 'host' && MP.team) ? teamList() : teamView.list.length ? teamView.list : [{ id: 0, name: myName(), av: myAv(), n: teamQ.n }];
    var html = '<div class="b3-team-card"><div style="font-size:2.4rem">🧠</div><h2>Team Quiz Break!</h2>';
    if (!teamQ.done) {
      html += '<p>Question <b>' + Math.min(TEAM_NEED, teamQ.n + 1) + ' of ' + TEAM_NEED + '</b> · everyone answers 3 to keep playing together!</p>';
      html += '<div class="b3-quiz-q">' + esc(teamQ.q.q) + '</div>' + (teamQ.wrong ? '<div>' + esc(teamQ.wrong) + '</div>' : '');
      html += '<div class="b3-quiz-ch">' + teamQ.q.ch.map(function (c, i) { return '<button type="button" data-tq="' + i + '">' + esc(c) + '</button>'; }).join('') + '</div>';
    } else html += '<p>✅ You finished 3/3! Waiting for your teammates…</p>';
    html += '<div class="b3-team-list"><b>Waiting for teammates:</b> ' + list.map(function (p) {
      return '<span class="b3-team-row' + (p.n >= TEAM_NEED ? ' ok' : '') + '">' + esc(p.name) + ' ' + (p.n >= TEAM_NEED ? '✅' : Math.min(TEAM_NEED, p.n) + '/' + TEAM_NEED) + '</span>';
    }).join('') + '</div><small>No one plays again until everyone finishes!</small></div>';
    UI.team.innerHTML = html;
  }


  /* ---------- BQ3D-12: caves & planets ---------- */
  var CAVE_FLOOR = 4;
  function caveSystems() {
    if (caveSystems.cache) return caveSystems.cache;
    var list = [];
    // guaranteed spawn caves: mouths ~20-30 blocks from spawn (8, 8)
    list.push({ ex: 8, ez: 32, cx: 8, cz: 22, key: 'spawnA' });
    list.push({ ex: -14, ez: -6, cx: -4, cz: 0, key: 'spawnB' });
    caveSystems.cache = list; caveSystems.cells = {};
    return list;
  }
  function caveSystemsNear(x0, z0) {
    var list = caveSystems().slice(), cell = 64;
    for (var gx = Math.floor((x0 - 40) / cell); gx <= Math.floor((x0 + CS + 40) / cell); gx++) for (var gz = Math.floor((z0 - 40) / cell); gz <= Math.floor((z0 + CS + 40) / cell); gz++) {
      if (h2(gx, gz, 121) < 0.45) continue;
      var ex = gx * cell + 8 + ((h2(gx, gz, 122) * 44) | 0), ez = gz * cell + 8 + ((h2(gx, gz, 123) * 44) | 0);
      if (Math.hypot(ex - 8, ez - 8) < 48) continue;
      var ang = h2(gx, gz, 124) * Math.PI * 2;
      list.push({ ex: ex, ez: ez, cx: Math.round(ex + Math.cos(ang) * 11), cz: Math.round(ez + Math.sin(ang) * 11), key: 'c' + gx + ',' + gz });
    }
    return list;
  }
  function genCaves12(x0, z0, put, at) {
    var systems = caveSystemsNear(x0, z0);
    systems.forEach(function (cv) {
      var eh = heightAt(cv.ex, cv.ez);
      var dxs = cv.cx - cv.ex, dzs = cv.cz - cv.ez, L = Math.hypot(dxs, dzs) || 1;
      var ux = dxs / L, uz = dzs / L, px = -uz, pz = ux;
      function inChunkArea(x, z, m) { return x >= x0 - m && x < x0 + CS + m && z >= z0 - m && z < z0 + CS + m; }
      if (!inChunkArea(cv.cx, cv.cz, 30) && !inChunkArea(cv.ex, cv.ez, 30)) return;
      var x, y, z;
      // entrance: walkable staircase trench from the surface down to the cave floor, framed by a stone arch
      var outTop = heightAt(Math.round(cv.ex - ux * 4), Math.round(cv.ez - uz * 4));
      var Lr = Math.max(6, outTop - CAVE_FLOOR + 3);
      var sAt = function (t) { return Math.round(cv.ex + ux * t), Math.round(cv.ez + uz * t); };
      for (var t = -Lr; t <= 3; t++) {
        var prog = (t + Lr) / (Lr + 1);
        var fy = t >= 0 ? CAVE_FLOOR : Math.round(outTop - (outTop - CAVE_FLOOR) * prog);
        fy = Math.max(CAVE_FLOOR, fy);
        for (var w = -3; w <= 3; w++) {
          x = Math.round(cv.ex + ux * t + px * w); z = Math.round(cv.ez + uz * t + pz * w);
          var aw = Math.abs(w), top = heightAt(x, z);
          if (aw <= 1) {
            put(x, fy, z, STONE);
            for (y = fy + 1; y <= Math.max(top + 6, fy + 5); y++) put(x, y, z, AIR);
          } else if (aw === 2 && t >= -1) {
            for (y = fy + 1; y <= fy + 4; y++) put(x, y, z, AIR);
          }
          if (aw === 3 && t >= -2 && t <= 1) { // stone side walls of the arch rising above ground
            for (y = fy + 1; y <= Math.max(top + 3, fy + 5); y++) put(x, y, z, STONE);
            put(x, Math.max(top + 3, fy + 5) + 1, z, CRYSTAL);
          }
        }
      }
      // clear trees / leaves above the trench and around the arch so the cave mouth is easy to spot
      for (var tc = -Lr - 3; tc <= 5; tc++) for (var wc = -5; wc <= 5; wc++) {
        var cx2 = Math.round(cv.ex + ux * tc + px * wc), cz2 = Math.round(cv.ez + uz * tc + pz * wc);
        var base = heightAt(cx2, cz2);
        for (y = base + 1; y <= base + 14; y++) { var cid = at(cx2, y, cz2); if (cid === WOOD || cid === LEAVES || cid === PINE) put(cx2, y, cz2, AIR); }
      }
      // arch lintel across the mouth + lanterns
      var lintelY = Math.max(heightAt(cv.ex, cv.ez) + 3, CAVE_FLOOR + 6);
      for (var w3 = -3; w3 <= 3; w3++) { var lx = Math.round(cv.ex + px * w3), lz = Math.round(cv.ez + pz * w3); put(lx, lintelY, lz, STONE); }
      put(Math.round(cv.ex), lintelY + 1, Math.round(cv.ez), LANTERN);
      [-2, 2].forEach(function (w) { var sx = Math.round(cv.ex + px * w + ux), sz = Math.round(cv.ez + pz * w + uz); put(sx, CAVE_FLOOR + 1, sz, LANTERN); });
      // final pass: keep the staircase + mouth tunnel clear with >= 3 blocks headroom (later carves can refill)
      for (var tf = -Lr; tf <= L + 1; tf++) {
        var pf = tf < 0 ? (tf + Lr) / (Lr + 1) : 1;
        var ff = tf < 0 ? Math.max(CAVE_FLOOR, Math.round(outTop - (outTop - CAVE_FLOOR) * pf)) : CAVE_FLOOR;
        for (var wf = -1; wf <= 1; wf++) {
          var xf = Math.round(cv.ex + ux * tf + px * wf), zf = Math.round(cv.ez + uz * tf + pz * wf);
          if (at(xf, ff, zf) === AIR) put(xf, ff, zf, STONE);
          for (y = ff + 1; y <= ff + 3; y++) { var idf = at(xf, y, zf); if (idf !== LANTERN && idf !== CRYSTAL) put(xf, y, zf, AIR); }
        }
      }
      // winding descending tunnel from mouth to cavern
      var steps = Math.ceil(L * 2);
      for (var i = 0; i <= steps; i++) {
        var f = i / steps;
        var wob = Math.sin(f * Math.PI * 2) * 1.5;
        var tx = cv.ex + dxs * f + px * wob, tz = cv.ez + dzs * f + pz * wob;
        var fy = Math.round(eh - 1 + (CAVE_FLOOR - (eh - 1)) * Math.min(1, f * 1.4));
        fy = Math.max(CAVE_FLOOR, fy);
        for (x = Math.floor(tx - 3); x <= tx + 3; x++) for (z = Math.floor(tz - 3); z <= tz + 3; z++) {
          var d = Math.hypot(x + 0.5 - tx, z + 0.5 - tz); if (d > 1.9) continue;
          put(x, fy, z, STONE);
          for (y = fy + 1; y <= fy + 4; y++) put(x, y, z, AIR);
        }
      }
      // spacious vaulted cavern
      var R = 8, RY = 4;
      for (x = cv.cx - R - 1; x <= cv.cx + R + 1; x++) for (z = cv.cz - R - 1; z <= cv.cz + R + 1; z++) {
        var hd = Math.hypot(x - cv.cx, z - cv.cz);
        if (hd > R + 0.5) continue;
        put(x, CAVE_FLOOR, z, STONE);
        var hgt = Math.floor(RY + 3 * Math.sqrt(Math.max(0, 1 - (hd / R) * (hd / R))));
        for (y = CAVE_FLOOR + 1; y <= CAVE_FLOOR + hgt; y++) put(x, y, z, AIR);
        // ceiling shell
        put(x, CAVE_FLOOR + hgt + 1, z, at(x, CAVE_FLOOR + hgt + 1, z) === AIR ? STONE : at(x, CAVE_FLOOR + hgt + 1, z));
      }
      // side chamber
      var s2x = cv.cx + Math.round(px * 10), s2z = cv.cz + Math.round(pz * 10);
      for (x = s2x - 5; x <= s2x + 5; x++) for (z = s2z - 5; z <= s2z + 5; z++) {
        if (Math.hypot(x - s2x, z - s2z) > 4.5) continue;
        put(x, CAVE_FLOOR, z, STONE);
        for (y = CAVE_FLOOR + 1; y <= CAVE_FLOOR + 5; y++) put(x, y, z, AIR);
      }
      for (i = 0; i <= 20; i++) { var fx = cv.cx + (s2x - cv.cx) * i / 20, fz = cv.cz + (s2z - cv.cz) * i / 20; for (x = Math.floor(fx - 2); x <= fx + 2; x++) for (z = Math.floor(fz - 2); z <= fz + 2; z++) { if (Math.hypot(x + 0.5 - fx, z + 0.5 - fz) > 1.6) continue; put(x, CAVE_FLOOR, z, STONE); for (y = CAVE_FLOOR + 1; y <= CAVE_FLOOR + 4; y++) put(x, y, z, AIR); } }
      // decorations: crystals on walls/ceiling, lanterns, pillars, pool, chest pedestal marker
      for (x = cv.cx - R - 12; x <= cv.cx + R + 12; x++) for (z = cv.cz - R - 12; z <= cv.cz + R + 12; z++) {
        if (x < x0 || x >= x0 + CS || z < z0 || z >= z0 + CS) continue;
        for (y = CAVE_FLOOR + 1; y <= CAVE_FLOOR + 8; y++) {
          if (at(x, y, z) !== AIR) continue;
          var nearWall = at(x + 1, y, z) === STONE || at(x - 1, y, z) === STONE || at(x, y, z + 1) === STONE || at(x, y, z - 1) === STONE;
          var ceil = at(x, y + 1, z) === STONE;
          var r = h2(x * 3 + y, z * 7 - y, 131);
          if ((nearWall || ceil) && r > 0.9) put(x, y, z, CRYSTAL);
          else if (ceil && r < 0.05) { put(x, y, z, STONE); if (r < 0.025) put(x, y - 1, z, STONE); }
        }
        if (at(x, CAVE_FLOOR + 1, z) === AIR && at(x, CAVE_FLOOR, z) === STONE) {
          var rr = h2(x, z, 132), dd = Math.hypot(x - cv.cx, z - cv.cz);
          if (dd > 3 && dd < R - 1 && rr > 0.965) { put(x, CAVE_FLOOR + 1, z, STONE); put(x, CAVE_FLOOR + 2, z, STONE); }
          else if (rr < 0.03) put(x, CAVE_FLOOR + 1, z, LANTERN);
        }
      }
      // glowing pool in the cavern
      for (x = cv.cx - 2; x <= cv.cx + 2; x++) for (z = cv.cz + 3; z <= cv.cz + 6; z++) if (Math.hypot(x - cv.cx, z - cv.cz - 4.5) < 2.2) put(x, CAVE_FLOOR, z, h2(cv.cx, cv.cz, 133) > 0.5 ? WATER : LANTERN);
    });
  }
  function caveChestSpots(px, pz) {
    return caveSystemsNear(Math.floor(px) - 8, Math.floor(pz) - 8).concat(caveSystemsNear(Math.floor(px) + 8, Math.floor(pz) + 8)).filter(function (c, i, arr) { return arr.findIndex(function (q) { return q.key === c.key; }) === i; }).map(function (c) {
      return [c.cx + 2, c.cz - 2, 'cave' + c.key, true, CAVE_FLOOR + 1];
    });
  }
  var SPAWN_PLANETS = [
    { x: 62, y: 104, z: -58, r: 30, kind: 'moon' },
    { x: -72, y: 116, z: -50, r: 32, kind: 'mars' },
    { x: 84, y: 126, z: 66, r: 26, kind: 'saturn' },
    { x: -66, y: 110, z: 74, r: 28, kind: 'alien' }
  ];
  function planetsNear(x0, z0, m) {
    var out = SPAWN_PLANETS.filter(function (p) { return p.x + 48 >= x0 - m && p.x - 48 <= x0 + CS + m && p.z + 48 >= z0 - m && p.z - 48 <= z0 + CS + m; });
    var cell = 96;
    for (var gx = Math.floor((x0 - 20) / cell); gx <= Math.floor((x0 + CS + 20) / cell); gx++) for (var gz = Math.floor((z0 - 20) / cell); gz <= Math.floor((z0 + CS + 20) / cell); gz++) {
      if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1 && !(gx === 1 && gz === 1) && !(gx === -1 && gz === -1) && false) continue;
      var pcx = gx * cell + 20 + ((h2(gx, gz, 141) * 56) | 0), pcz = gz * cell + 20 + ((h2(gx, gz, 142) * 56) | 0);
      if (Math.hypot(pcx - 8, pcz - 8) < 90) continue;
      if (h2(gx, gz, 143) < 0.3) continue;
      var kinds = ['moon', 'mars', 'saturn', 'alien'];
      out.push({ x: pcx, y: 48 + ((h2(gx, gz, 144) * 10) | 0), z: pcz, r: 6.5 + h2(gx, gz, 145) * 2, kind: kinds[(h2(gx, gz, 146) * 4) | 0], far: true });
    }
    return out;
  }
  function planetTop(p) { return p.y + Math.floor(p.r * 0.92); }
  function genPlanets12(x0, z0, put) {
    planetsNear(x0, z0, 0).forEach(function (p) {
      var R = p.r, ext = p.kind === 'saturn' ? Math.max(14, Math.ceil(R * 1.75)) : Math.ceil(R) + 1;
      var xa = Math.max(x0, Math.floor(p.x - ext)), xb = Math.min(x0 + CS - 1, Math.ceil(p.x + ext));
      var za = Math.max(z0, Math.floor(p.z - ext)), zb = Math.min(z0 + CS - 1, Math.ceil(p.z + ext));
      var base = p.kind === 'moon' ? MOONROCK : p.kind === 'mars' ? MARSROCK : p.kind === 'saturn' ? RINGROCK : ALIENROCK;
      for (var x = xa; x <= xb; x++) for (var z = za; z <= zb; z++) {
        var dx = x + 0.5 - p.x, dz = z + 0.5 - p.z, hd = Math.hypot(dx, dz);
        for (var y = p.y - Math.ceil(R) - 1; y <= p.y + Math.ceil(R) + 6; y++) {
          var dy = y + 0.5 - p.y;
          var d = Math.sqrt(dx * dx + dy * dy * 1.15 + dz * dz);
          if (d <= R) {
            var id = base;
            var n = h2(x * 5 + y, z * 3 - y, 151);
            if (p.kind === 'moon' && n > 0.93) id = MOONCRYSTAL;
            if (p.kind === 'mars' && n > 0.92) id = GOLD;
            if (p.kind === 'alien' && n > 0.9) id = CRYSTAL;
            if (p.kind === 'saturn' && n > 0.94) id = ICE;
            put(x, y, z, id);
          }
        }
        // craters: carve shallow bowls on the upper hemisphere
        if (p.kind === 'saturn' && hd >= (p.far ? 10 : 33) && hd <= (p.far ? 13.5 : 44)) put(x, p.y, z, (p.far ? (hd > 12.6 || hd < 10.6) : (hd > 42.5 || hd < 34.5)) ? ICE : RINGROCK);
      }
      // craters
      var craters = p.kind === 'moon' ? 5 : p.kind === 'mars' ? 4 : 2;
      for (var c = 0; c < craters; c++) {
        var ca = h2(p.x + c, p.z, 161) * Math.PI * 2, cd = 2 + h2(p.x, p.z + c, 162) * (R - 4);
        var ccx = p.x + Math.cos(ca) * cd, ccz = p.z + Math.sin(ca) * cd;
        var ccy = p.y + Math.sqrt(Math.max(0, R * R - cd * cd) / 1.15);
        for (var x2 = Math.max(x0, Math.floor(ccx - 3)); x2 <= Math.min(x0 + CS - 1, ccx + 3); x2++) for (var z2 = Math.max(z0, Math.floor(ccz - 3)); z2 <= Math.min(z0 + CS - 1, ccz + 3); z2++) for (var y2 = Math.floor(ccy - 1); y2 <= ccy + 4; y2++) {
          if (Math.hypot(x2 + 0.5 - ccx, (y2 + 0.5 - ccy) * 1.3, z2 + 0.5 - ccz) < 2.1 && y2 + 0.5 > ccy - 1.2) put(x2, y2, z2, AIR);
        }
      }
      // surface features on top
      var tx = Math.floor(p.x), tz = Math.floor(p.z);
      var topY = p.y + Math.round(R / Math.sqrt(1.15));
      // find actual top
      var surf = p.y;
      for (var yy = p.y + Math.ceil(R) + 1; yy >= p.y; yy--) { var dd = Math.abs(yy + 0.5 - p.y) * Math.sqrt(1.15); if (dd <= R && Math.hypot(tx + 0.5 - p.x, tz + 0.5 - p.z) < R - dd) { surf = yy; break; } }
      if (tx >= x0 && tx < x0 + CS && tz >= z0 && tz < z0 + CS) {
        if (p.kind === 'moon') { for (var fy = 1; fy <= 3; fy++) put(tx, surf + fy, tz, WOOD); put(tx + 1, surf + 3, tz, RAINBOW); put(tx + 1, surf + 2, tz, GLASS); }
        if (p.kind === 'alien') { put(tx, surf + 1, tz, CRYSTAL); put(tx + 1, surf + 1, tz, LANTERN); put(tx - 1, surf + 1, tz, CRYSTAL); }
        if (p.kind === 'mars') { put(tx, surf + 1, tz, LANTERN); }
        if (p.kind === 'saturn') { put(tx, surf + 1, tz, LANTERN); }
      }
    });
  }
  function planetChestSpots() {
    return SPAWN_PLANETS.map(function (p) { return [Math.floor(p.x) + 2, Math.floor(p.z) + 1, 'planet' + p.kind, true, planetSurfY(p, Math.floor(p.x) + 2, Math.floor(p.z) + 1) + 1]; });
  }
  function planetSurfY(p, x, z) {
    for (var y = p.y + Math.ceil(p.r) + 6; y >= p.y - Math.ceil(p.r) - 1; y--) if (solid(getB(x, y, z)) && !solid(getB(x, y + 1, z))) return y;
    return p.y;
  }

  /* ---------- BQ3D-5: infinite seeded streaming chunk world ---------- */
  var WORLD_SEED = 20261225, VIEW_R = 4, KEEP_R = 6;
  function ckey(cx, cz) { return cx + ',' + cz; }
  function cdiv(v) { return Math.floor(v / CS); }
  function lidx(lx, y, lz) { return (y * CS + lz) * CS + lx; }
  function h2(x, z, s) { return hash(x + WORLD_SEED * 0.013 + SDX15, z - WORLD_SEED * 0.007 + SDZ15, s + (WORLD_SEED % 97)); }
  function n2(x, z, s) {
    var xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    var a = h2(xi, zi, s), b = h2(xi + 1, zi, s), c = h2(xi, zi + 1, s), d = h2(xi + 1, zi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function n3(x, y, z, s) {
    var a = n2(x + y * 0.37, z - y * 0.21, s), b = n2(x - y * 0.19 + 31, z + y * 0.43 + 17, s + 5);
    return (a + b) * 0.5;
  }
  function biomeWeights(x, z) {
    var t = n2(x / 110, z / 110, 11), m = n2(x / 95 + 40, z / 95 - 20, 12), w = n2(x / 48, z / 48, 13);
    var desert = Math.max(0, Math.min(1, (0.40 - t) * 6));
    var snow = Math.max(0, Math.min(1, (m - 0.62) * 6));
    var lake = Math.max(0, Math.min(1, (0.34 - w) * 7));
    // BQ3D-20: green grassland in every world around the fort, blending out beyond 160 blocks
    var gd = Math.hypot(x - 8, z - 8), gw = Math.max(0, Math.min(1, (gd - 160) / 70));
    gw = gw * gw * (3 - 2 * gw);
    desert *= gw; snow *= gw; lake *= gw;
    return { desert: desert, snow: snow, lake: lake, t: t, m: m };
  }
  function biomeAt(x, z) {
    var b = biomeWeights(x, z);
    if (b.lake > 0.55) return 'lake';
    if (b.desert > b.snow && b.desert > 0.5) return 'desert';
    if (b.snow > 0.5) return 'snow';
    return 'forest';
  }
  function heightAt(x, z) {
    x = Math.floor(x); z = Math.floor(z);
    var b = biomeWeights(x, z);
    var base = 12 + n2(x / 18, z / 18, 1) * 6 + n2(x / 6, z / 6, 2) * 2;
    var desert = 11 + n2(x / 10, z / 10, 5) * 4;
    var snow = 15 + n2(x / 12, z / 12, 6) * 13 + n2(x / 4, z / 4, 7) * 2;
    var h = base * (1 - b.desert) + desert * b.desert;
    h = h * (1 - b.snow) + snow * b.snow;
    if (b.lake > 0) h = h * (1 - b.lake) + (5 + (1 - b.lake) * 3) * b.lake;
    var sd = Math.hypot(x - 8, z - 8);
    if (sd < 18) { var f = Math.max(0, (sd - 8) / 10); h = 12 + (h - 12) * f; }
    return Math.max(3, Math.min(SY - 12, Math.floor(h)));
  }
  function biomeLabel(b) {
    return b === 'desert' ? '🏜️ Desert' : b === 'snow' ? '🏔️ Snowy Peaks' : b === 'lake' ? '🌊 Lake' : '🌲 Forest';
  }

  function chunkData(cx, cz, create) {
    var k = ckey(cx, cz), c = G.cmap.get(k);
    if (!c && create !== false) { c = genChunk(cx, cz); G.cmap.set(k, c); }
    return c;
  }
  function getB(x, y, z) {
    if (y < 0) return STONE;
    if (y >= SY) return AIR;
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    var cx = cdiv(x), cz = cdiv(z);
    var c = chunkData(cx, cz, true);
    return c.data[lidx(x - cx * CS, y, z - cz * CS)];
  }
  function inW(x, y, z) { return y >= 0 && y < SY; }

  function genChunk(cx, cz) {
    var data = new Uint8Array(CS * SY * CS);
    var x0 = cx * CS, z0 = cz * CS;
    function put(x, y, z, id, onlyAir) {
      if (y < 0 || y >= SY) return;
      if (x < x0 || x >= x0 + CS || z < z0 || z >= z0 + CS) return;
      var i = lidx(x - x0, y, z - z0);
      if (onlyAir && data[i] !== AIR) return;
      data[i] = id;
    }
    function at(x, y, z) {
      if (y < 0 || y >= SY) return AIR;
      if (x < x0 || x >= x0 + CS || z < z0 || z >= z0 + CS) return -1;
      return data[lidx(x - x0, y, z - z0)];
    }
    var H = {}, x, y, z, dx, dz, dy;
    for (x = x0; x < x0 + CS; x++) for (z = z0; z < z0 + CS; z++) {
      var h = groundTop19(x, z), bm = biomeAt(x, z);
      H[(x - x0) + ',' + (z - z0)] = h;
      for (y = 0; y <= h; y++) {
        var id = STONE;
        if (bm === 'desert') id = y === h ? SAND : (y > h - 4 ? SAND : SANDSTONE);
        else if (bm === 'snow') id = y === h ? SNOW : (y > h - 3 ? DIRT : STONE);
        else if (y === h) id = (h <= SEA + 1 || bm === 'lake') ? SAND : GRASS;
        else if (y > h - 3) id = (h <= SEA + 1 || bm === 'lake') ? SAND : DIRT;
        if (y > 1 && y < h - 1 && id === STONE) { var r = h2(x * 3 + y, z * 5 - y, 21); if (r > 0.982) id = CRYSTAL; else if (r > 0.965) id = DIAMOND; else if (r > 0.93) id = GOLD; }
        put(x, y, z, id);
      }
      for (y = h + 1; y <= SEA; y++) put(x, y, z, (bm === 'snow' && y === SEA) ? ICE : WATER);
    }
    // BQ3D-20 vegetation: invisible collision blocks match the low-poly trees; flowers and cacti are meshes only
    for (x = x0 - 3; x < x0 + CS + 3; x++) for (z = z0 - 3; z < z0 + CS + 3; z++) {
      var tr = treeAt19(x, z); if (!tr) continue;
      var th = tr.th, tt = tr.top;
      for (y = th + 1; y <= tt; y++) put(x, y, z, WOOD);
      if (tr.kind === 'pine') {
        for (var ly = th + 3; ly <= tt + 1; ly++) {
          var lr = ly >= tt ? 0 : (ly % 2 === 0 ? 2 : 1);
          for (dx = -lr; dx <= lr; dx++) for (dz = -lr; dz <= lr; dz++) { if (Math.abs(dx) + Math.abs(dz) > lr) continue; put(x + dx, ly, z + dz, PINE, true); }
        }
        put(x, tt + 1, z, PINE, true);
      } else {
        for (dx = -2; dx <= 2; dx++) for (dz = -2; dz <= 2; dz++) for (dy = -2; dy <= 1; dy++) {
          if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 4) continue;
          put(x + dx, tt + dy, z + dz, LEAVES, true);
        }
      }
    }
    // floating sky islands on a deterministic grid
    var cell = 72;
    var gx0 = Math.floor((x0 - 8) / cell), gx1 = Math.floor((x0 + CS + 8) / cell);
    var gz0 = Math.floor((z0 - 8) / cell), gz1 = Math.floor((z0 + CS + 8) / cell);
    for (var gx = gx0; gx <= gx1; gx++) for (var gz = gz0; gz <= gz1; gz++) {
      if (h2(gx, gz, 81) < 0.42 && !(gx === 0 && gz === 0)) continue;
      var ix = gx * cell + 16 + ((h2(gx, gz, 82) * 36) | 0);
      var iz = gz * cell + 16 + ((h2(gx, gz, 83) * 36) | 0);
      if (gx === 0 && gz === 0) { ix = 8; iz = -22; }
      var iy = 29 + ((h2(gx, gz, 84) * 3) | 0);
      var snowy = biomeAt(ix, iz) === 'snow';
      for (dx = -6; dx <= 6; dx++) for (dz = -6; dz <= 6; dz++) {
        var d = Math.hypot(dx, dz); if (d > 6) continue;
        var depth = Math.max(1, Math.floor(4 - d * 0.55));
        for (var k = 0; k < depth; k++) put(ix + dx, iy - k, iz + dz, k === 0 ? (snowy ? SNOW : GRASS) : (k < depth - 1 ? DIRT : STONE));
      }
      put(ix, iy + 1, iz, VAULT);
      put(ix + 3, iy + 1, iz - 2, RAINBOW);
      put(ix - 3, iy + 1, iz + 2, JUMPPAD);
      put(ix + 2, iy + 1, iz + 3, LANTERN);
      for (y = iy + 1; y <= iy + 3; y++) put(ix - 2, y, iz - 3, WOOD);
      for (dx = -1; dx <= 1; dx++) for (dz = -1; dz <= 1; dz++) put(ix - 2 + dx, iy + 4, iz - 3 + dz, LEAVES, true);
    }
    // starter clearing features near spawn (8, 8)
    function surf(sx, sz, id) { var hh = heightAt(sx, sz); put(sx, hh + 1, sz, id, true); }
    surf(12, 8, VAULT); surf(8, 13, VAULT);
    surf(5, 11, JUMPPAD); surf(11, 11, JUMPPAD); surf(8, 4, JUMPPAD);
    surf(4, 6, LANTERN); surf(12, 6, LANTERN);

    // ---- BQ3D-12: rich explorable caves + flyable voxel planets ----
    // BQ3D-19: caves removed (no digging)
    genPlanets12(x0, z0, put);

    townGen(x0, z0, put);
    fortGen19(x0, z0, put);
    villageGen18(x0, z0, put);

    // player edits
    if (G.edits) {
      for (var ek in G.edits) {
        var pp = ek.split(','), ex = +pp[0], ey = +pp[1], ez = +pp[2];
        if (ex >= x0 && ex < x0 + CS && ez >= z0 && ez < z0 + CS && ey >= 0 && ey < SY) { var di = lidx(ex - x0, ey, ez - z0); if (G.edits[ek] === AIR && GROUND_IDS19.indexOf(data[di]) >= 0 && ey <= groundTop19(ex, ez)) continue; data[di] = G.edits[ek]; }
      }
    }
    c12Max(data);
    return { data: data, maxY: c12Max.v };
  }
  function c12Max(data) {
    var m = 0;
    for (var y = SY - 1; y >= 0 && m === 0; y--) for (var i = y * CS * CS; i < (y + 1) * CS * CS; i++) if (data[i] !== AIR) { m = y; break; }
    c12Max.v = m;
  }

  function buildChunk(cx, cz) {
    var key = ckey(cx, cz), ch = G.chunks[key];
    if (ch) { [ch.terrain19, ch.twater19, ch.trees19].forEach(function (m) { if (m) { scene.remove(m); m.geometry.dispose(); } }); scene.remove(ch.solid); scene.remove(ch.water); ch.solid.geometry.dispose(); ch.water.geometry.dispose(); delete G.chunks[key]; }
    chunkData(cx, cz, true);
    chunkData(cx - 1, cz, true); chunkData(cx + 1, cz, true); chunkData(cx, cz - 1, true); chunkData(cx, cz + 1, true);
    var out = { solid: { p: [], n: [], u: [], c: [], i: [] }, water: { p: [], n: [], u: [], c: [], i: [] } };
    var yTop = 0;
    [[cx, cz], [cx - 1, cz], [cx + 1, cz], [cx, cz - 1], [cx, cz + 1]].forEach(function (c) { var cd = chunkData(c[0], c[1], true); if (cd.maxY == null) c12Max(cd.data), cd.maxY = c12Max.v; yTop = Math.max(yTop, cd.maxY); });
    yTop = Math.min(SY - 1, yTop + 1);
    for (var x = cx * CS; x < cx * CS + CS; x++) for (var z = cz * CS; z < cz * CS + CS; z++) for (var y = 0; y <= yTop; y++) {
      var id = getB(x, y, z); if (id === AIR) continue;
      if (id === WATER || isGround19(x, y, z, id) || isTreeBlock19(x, y, z, id)) continue; // BQ3D-19 smooth terrain + low-poly trees
      var tiles = faceTiles(id), isW = id === WATER;
      for (var f = 0; f < 6; f++) {
        var F = FACES[f], nx = x + F.d[0], ny = y + F.d[1], nz = z + F.d[2], nb = getB(nx, ny, nz);
        if (ny < 0) continue;
        if (isW ? (nb !== AIR) : (solid(nb) && !(nb === LEAVES && id !== LEAVES) ? true : nb === id && id === LEAVES)) continue;
        if (!isW && nb === LEAVES && id === LEAVES) continue;
        var o = isW ? out.water : out.solid, base = o.p.length / 3;
        var tile = tiles[f === 2 ? 0 : f === 3 ? 1 : 2], tt = TILE[tile];
        var u0 = tt[0] / 512 + 0.0005, v1 = 1 - tt[1] / 256 - 0.0005, u1 = (tt[0] + 64) / 512 - 0.0005, v0 = 1 - (tt[1] + 64) / 256 + 0.0005;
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
    var tm = buildTerrain19(cx, cz); ch.terrain19 = tm.t; scene.add(tm.t); if (tm.w) { ch.twater19 = tm.w; scene.add(tm.w); }
    ch.trees19 = chunkTrees19(cx, cz); if (ch.trees19) scene.add(ch.trees19);
    maybeIslandRing(cx, cz);
  }
  function disposeChunkMesh(key) {
    var ch = G.chunks[key]; if (!ch) return;
    [ch.terrain19, ch.twater19, ch.trees19].forEach(function (m) { if (m) { scene.remove(m); m.geometry.dispose(); } });
    scene.remove(ch.solid); scene.remove(ch.water); ch.solid.geometry.dispose(); ch.water.geometry.dispose();
    delete G.chunks[key];
  }
  function rebuildAll() {
    Object.keys(G.chunks).forEach(function (k) { var p = k.split(','); buildChunk(+p[0], +p[1]); });
  }
  function rebuildAround(x, z) {
    var cx = cdiv(x), cz = cdiv(z);
    var lx = x - cx * CS, lz = z - cz * CS;
    var list = [[cx, cz]];
    if (lx === 0) list.push([cx - 1, cz]);
    if (lx === CS - 1) list.push([cx + 1, cz]);
    if (lz === 0) list.push([cx, cz - 1]);
    if (lz === CS - 1) list.push([cx, cz + 1]);
    list.forEach(function (c) { if (G.chunks[ckey(c[0], c[1])]) buildChunk(c[0], c[1]); });
  }
  function setB(x, y, z, id, record) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= SY) return;
    var cx = cdiv(x), cz = cdiv(z);
    var c = chunkData(cx, cz, true);
    c.data[lidx(x - cx * CS, y, z - cz * CS)] = id;
    if (id !== AIR && y > (c.maxY || 0)) c.maxY = y; else if (id === AIR && y === c.maxY) { c12Max(c.data); c.maxY = c12Max.v; }
    if (record !== false) { G.edits[x + ',' + y + ',' + z] = id; G.dirty = true; noteEdit(x, y, z, id); }
    rebuildAround(x, z);
  }
  function streamChunks(budget) {
    if (!G || !G.player || !G.cmap) return;
    var pcx = cdiv(Math.floor(G.player.x)), pcz = cdiv(Math.floor(G.player.z));
    var todo = [];
    for (var dx = -VIEW_R; dx <= VIEW_R; dx++) for (var dz = -VIEW_R; dz <= VIEW_R; dz++) {
      var cx = pcx + dx, cz = pcz + dz;
      if (!G.chunks[ckey(cx, cz)]) todo.push([dx * dx + dz * dz, cx, cz]);
    }
    todo.sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 0; i < todo.length && i < budget; i++) buildChunk(todo[i][1], todo[i][2]);
    Object.keys(G.chunks).forEach(function (k) {
      var p = k.split(','), cx = +p[0], cz = +p[1];
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_R) disposeChunkMesh(k);
    });
    G.cmap.forEach(function (c, k) {
      var p = k.split(','), cx = +p[0], cz = +p[1];
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_R + 1) G.cmap.delete(k);
    });
    if (G.rings) {
      for (var r = G.rings.length - 1; r >= 0; r--) {
        var R = G.rings[r];
        if (Math.hypot(R.x - G.player.x, R.z - G.player.z) > (KEEP_R + 2) * CS) { scene.remove(R.g); G.rings.splice(r, 1); if (G.ringKeys) delete G.ringKeys[R.key]; }
      }
    }
  }
  function maybeIslandRing(cx, cz) {
    if (!G.rings || !scene) return;
    if (!G.ringKeys) G.ringKeys = {};
    var cell = 72, x0 = cx * CS, z0 = cz * CS;
    var gx0 = Math.floor((x0 - 8) / cell), gx1 = Math.floor((x0 + CS + 8) / cell);
    var gz0 = Math.floor((z0 - 8) / cell), gz1 = Math.floor((z0 + CS + 8) / cell);
    for (var gx = gx0; gx <= gx1; gx++) for (var gz = gz0; gz <= gz1; gz++) {
      if (h2(gx, gz, 81) < 0.42 && !(gx === 0 && gz === 0)) continue;
      var key = gx + ',' + gz;
      if (G.ringKeys[key]) continue;
      var ix = gx * cell + 16 + ((h2(gx, gz, 82) * 36) | 0);
      var iz = gz * cell + 16 + ((h2(gx, gz, 83) * 36) | 0);
      if (gx === 0 && gz === 0) { ix = 8; iz = -22; }
      var iy = 29 + ((h2(gx, gz, 84) * 3) | 0);
      if (cdiv(ix) !== cx || cdiv(iz) !== cz) continue;
      G.ringKeys[key] = 1;
      var grp = new THREE.Group();
      for (var b = 0; b < 6; b++) {
        var m = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.16, 6, 28, Math.PI / 3), new THREE.MeshBasicMaterial({ color: RB[b] }));
        m.rotation.z = b * Math.PI / 3; grp.add(m);
      }
      grp.position.set(ix + 0.5, iy + 4, iz + 0.5);
      scene.add(grp);
      G.rings.push({ g: grp, x: ix + 0.5, y: iy + 4, z: iz + 0.5, cool: 0, key: key });
    }
  }
  function editKeyList() {
    var e = [];
    for (var k in G.edits) { var p = k.split(','); e.push(+p[0], +p[1], +p[2], G.edits[k]); }
    return e;
  }

  function locationLabel12() {
    var p = G.player;
    var best = null, bd = 1e9;
    planetsNear(Math.floor(p.x) - 8, Math.floor(p.z) - 8, 20).concat(planetsNear(Math.floor(p.x) + 8, Math.floor(p.z) + 8, 20)).forEach(function (q) {
      var d = Math.hypot(p.x - q.x, (p.y - q.y) * 0.8, p.z - q.z);
      if (d < bd) { bd = d; best = q; }
    });
    if (best && p.y >= 42 && bd < best.r + 12) {
      return best.kind === 'moon' ? '🌕 Moon · Low Gravity' : best.kind === 'mars' ? '🔴 Mars · Low Gravity' : best.kind === 'saturn' ? '🪐 Ring World · Low Gravity' : '🌌 Alien Planet · Low Gravity';
    }
    if (p.y > 40) return '🚀 Space';
    if (inCave()) return '🕳️ Crystal Cave';
    return null;
  }
  function updateWhere() {
    if (!UI || !UI.where || !G || !G.player) return;
    var x = Math.floor(G.player.x), z = Math.floor(G.player.z);
    var txt = biomeLabel(biomeAt(x, z)) + ' · ' + x + ', ' + z;
    var loc = locationLabel12();
    if (loc) txt = loc;
    if (UI.where.textContent !== txt) UI.where.textContent = txt;
    if (UI.gearWhere && UI.gearWhere.textContent !== txt) UI.gearWhere.textContent = txt;
  }

  /* ---------- BQ3D-7: radar, warp, living world, animals, chests, dragon, brain boost ---------- */
  function boostOn() { return G && G.brainBoost > 0; }
  function dmgMul() { return boostOn() ? 2 : 1; }

  function fireworks(x, y, z, n) {
    for (var i = 0; i < (n || 5); i++) {
      var c = RB[i % RB.length];
      burst(Math.floor(x + (Math.random() - 0.5) * 8), Math.floor(y + 4 + Math.random() * 6), Math.floor(z + (Math.random() - 0.5) * 8), c, 16, 9);
    }
    snd('fanfare');
  }

  /* clouds */
  function buildClouds() {
    G.clouds = [];
    for (var i = 0; i < 10; i++) {
      var g = new THREE.Group();
      var mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.88, fog: false });
      [[0, 0, 0, 6, 1.6, 3.4], [3.2, 0.4, 0.6, 3.4, 1.4, 2.6], [-3.4, 0.2, -0.4, 3.2, 1.2, 2.4], [0.6, 0.9, 0, 3, 1.2, 2.2]].forEach(function (b) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(b[3], b[4], b[5]), mat); m.position.set(b[0], b[1], b[2]); g.add(m);
      });
      g.position.set((Math.random() - 0.5) * 160, 36 + Math.random() * 6, (Math.random() - 0.5) * 160);
      scene.add(g); G.clouds.push(g);
    }
    G.sunBall = null;
  }
  function updateClouds(dt) {
    if (!G.clouds) return;
    var p = G.player;
    G.clouds.forEach(function (c) {
      c.position.x += dt * 1.2;
      if (c.position.x - p.x > 90) c.position.x -= 180;
      if (c.position.x - p.x < -90) c.position.x += 180;
      if (c.position.z - p.z > 90) c.position.z -= 180;
      if (c.position.z - p.z < -90) c.position.z += 180;
    });
    if (G.stars) {
      G.stars.material.size = 1.2 + Math.sin((G.skyT = (G.skyT || 0) + dt) * 3) * 0.5;
      G.stars.rotation.y += dt * 0.01;
    }
  }

  /* animals */
  function mkAnimal(x, y, z, pig) {
    var g = new THREE.Group();
    var bodyCol = pig ? '#f2a0b0' : '#f4f1e8';
    var body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 1.2), new THREE.MeshLambertMaterial({ color: bodyCol })); body.position.y = 0.62; g.add(body);
    var head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.45), new THREE.MeshLambertMaterial({ color: pig ? '#f2a0b0' : '#e8e0d0' })); head.position.set(0, 0.85, -0.75); g.add(head);
    var snout = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.12), new THREE.MeshBasicMaterial({ color: pig ? '#d8708a' : '#f6c6d0' })); snout.position.set(0, 0.76, -1.0); g.add(snout);
    [-1, 1].forEach(function (sd) { var e = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), new THREE.MeshBasicMaterial({ color: '#1a1a2a' })); e.position.set(sd * 0.14, 0.92, -0.98); g.add(e); });
    [[-0.28, -0.38], [0.28, -0.38], [-0.28, 0.38], [0.28, 0.38]].forEach(function (q) { var l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.2), new THREE.MeshLambertMaterial({ color: pig ? '#e08a9c' : '#d8d0c0' })); l.position.set(q[0], 0.17, q[1]); g.add(l); });
    g.position.set(x, y, z); scene.add(g);
    return { g: g, x: x, y: y, z: z, pig: pig, dir: Math.random() * 6.28, t: Math.random() * 3, hop: 0, vy: 0 };
  }
  function updateAnimals(dt) {
    if (!G.animals) G.animals = [];
    var p = G.player;
    G.animalT = (G.animalT || 0) - dt;
    if (G.animalT <= 0) {
      G.animalT = 2;
      for (var i = G.animals.length - 1; i >= 0; i--) if (Math.hypot(G.animals[i].x - p.x, G.animals[i].z - p.z) > 70) { scene.remove(G.animals[i].g); G.animals.splice(i, 1); }
      if (G.animals.length < 6) {
        var a = Math.random() * 6.28, d = 8 + Math.random() * 18;
        var x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        var bm = biomeAt(Math.floor(x), Math.floor(z));
        var h = heightAt(Math.floor(x), Math.floor(z));
        if (bm === 'forest' && h > SEA + 1) G.animals.push(mkAnimal(x, h + 1, z, Math.random() < 0.5));
      }
    }
    G.animals.forEach(function (an) {
      an.t -= dt;
      if (an.t <= 0) { an.t = 2 + Math.random() * 3; an.dir += (Math.random() - 0.5) * 2.5; an.moving = Math.random() > 0.3; }
      if (an.moving) {
        var nx = an.x + Math.sin(an.dir) * 1.1 * dt, nz = an.z + Math.cos(an.dir) * 1.1 * dt;
        var gy = groundY(nx, nz, an.y + 1.2);
        if (gy <= an.y + 1.1 && gy > SEA) { an.x = nx; an.z = nz; an.y += (gy - an.y) * Math.min(1, dt * 8); }
        else an.dir += 1.5;
      }
      if (an.hop > 0) { an.hop -= dt; an.vy -= 16 * dt; }
      var bob = an.hop > 0 ? Math.max(0, Math.sin(an.hop * 6)) * 0.5 : 0;
      an.g.position.set(an.x, an.y + bob, an.z);
      an.g.rotation.y = an.dir;
    });
  }
  function petAnimalNear() {
    var p = G.player, best = null, bd = 4.5;
    (G.animals || []).forEach(function (an) { var d = Math.hypot(an.x - p.x, an.y - p.y, an.z - p.z); if (d < bd) { bd = d; best = an; } });
    if (!best) return false;
    best.hop = 0.6; snd('boing');
    burst(Math.floor(best.x), Math.floor(best.y + 1), Math.floor(best.z), '#ff6ad5', 6, 3);
    popup(best.x, best.y + 1.6, best.z, '💖', '#ff6ad5');
    return true;
  }

  /* treasure chests (mesh entities) */
  function mkChest(x, y, z, key) {
    var g = new THREE.Group();
    var base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.7), new THREE.MeshLambertMaterial({ color: '#9a5a22', emissive: '#5a3208' })); base.position.y = 0.28; g.add(base);
    var lid = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.28, 0.74), new THREE.MeshLambertMaterial({ color: '#c47a2a', emissive: '#6a3c08' })); lid.position.y = 0.68; g.add(lid);
    var lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.08), new THREE.MeshBasicMaterial({ color: '#ffe14a' })); lock.position.set(0, 0.5, -0.38); g.add(lock);
    var glow = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 0.95), new THREE.MeshBasicMaterial({ color: '#ffe98a', transparent: true, opacity: 0.18 })); glow.position.y = 0.5; g.add(glow);
    g.position.set(x, y, z); scene.add(g);
    return { g: g, lid: lid, x: x, y: y, z: z, key: key, open: false };
  }
  function chestSpotsNear(px, pz) {
    var out = [];
    // starter chest near spawn
    out.push([14, 12, 'spawn']);
    caveChestSpots(px, pz).forEach(function (c) { out.push(c); });
    planetChestSpots().forEach(function (c) { out.push(c); });
    var cell = 72;
    var gx0 = Math.floor((px - 90) / cell), gx1 = Math.floor((px + 90) / cell);
    var gz0 = Math.floor((pz - 90) / cell), gz1 = Math.floor((pz + 90) / cell);
    for (var gx = gx0; gx <= gx1; gx++) for (var gz = gz0; gz <= gz1; gz++) {
      if (h2(gx, gz, 81) < 0.42 && !(gx === 0 && gz === 0)) continue;
      var ix = gx * cell + 16 + ((h2(gx, gz, 82) * 36) | 0), iz = gz * cell + 16 + ((h2(gx, gz, 83) * 36) | 0);
      if (gx === 0 && gz === 0) { ix = 8; iz = -22; }
      out.push([ix + 2, iz + 2, 'isl' + gx + ',' + gz, true, 29 + ((h2(gx, gz, 84) * 3) | 0) + 1]);
    }
    var cc = 48;
    for (var cx = Math.floor((px - 80) / cc); cx <= Math.floor((px + 80) / cc); cx++) for (var cz = Math.floor((pz - 80) / cc); cz <= Math.floor((pz + 80) / cc); cz++) {
      if (h2(cx, cz, 91) < 0.5) continue;
      out.push([cx * cc + 8 + ((h2(cx, cz, 92) * 30) | 0), cz * cc + 8 + ((h2(cx, cz, 93) * 30) | 0), 'c' + cx + ',' + cz]);
    }
    return out;
  }
  function updateChests(dt) {
    if (!G.chests) G.chests = [];
    if (!G.openedChests) G.openedChests = {};
    var p = G.player;
    G.chestT = (G.chestT || 0) - dt;
    if (G.chestT <= 0) {
      G.chestT = 1.5;
      var spots = chestSpotsNear(p.x, p.z), want = {};
      spots.forEach(function (s) {
        want[s[2]] = 1;
        if (G.chests.some(function (c) { return c.key === s[2]; }) || G.openedChests[s[2]]) return;
        var x = s[0], z = s[1];
        var y = s[3] ? s[4] : heightAt(x, z) + 1;
        if (!s[3] && heightAt(x, z) <= SEA) return;
        G.chests.push(mkChest(x + 0.5, y, z + 0.5, s[2]));
      });
      for (var i = G.chests.length - 1; i >= 0; i--) {
        var c = G.chests[i];
        if (!want[c.key] || Math.hypot(c.x - p.x, c.z - p.z) > 110) { scene.remove(c.g); G.chests.splice(i, 1); }
      }
    }
    G.chests.forEach(function (c) { c.g.rotation.y = Math.sin((G.skyT || 0) * 0.8 + c.x) * 0.05; });
  }
  function chestInFront() {
    var p = G.player, d = lookVec(), best = null, bd = 5.5;
    (G.chests || []).forEach(function (c) {
      if (c.open) return;
      var vx = c.x - p.x, vy = c.y + 0.5 - (p.y + 1.4), vz = c.z - p.z, dist = Math.hypot(vx, vy, vz);
      if (dist > bd) return;
      var dot = (vx * d[0] + vy * d[1] + vz * d[2]) / (dist || 1);
      if (dot < 0.55 && dist > 1.8) return;
      bd = dist; best = c;
    });
    return best;
  }
  function openChest(c) {
    if (!c || c.open) return;
    c.open = true; G.openedChests[c.key] = 1;
    c.lid.position.y += 0.25; c.lid.rotation.x = -0.9;
    addInv(RAINBOW, 3);
    if (RPG) { var cg = 8 + Math.floor(Math.random() * 8); RPG.gold += cg; rpgSave(); popup(c.x, c.y + 2.4, c.z, '+' + cg + ' 🪙', '#ffe14a'); }
    fireworks(c.x, c.y, c.z, 4);
    snd('treasure');
    popup(c.x, c.y + 1.6, c.z, '🎁 Treasure! +3 🌈', '#ffe14a');
    notify('🎁 Treasure Chest opened! +3 Rainbow blocks + stars ⭐');
    if (opts.onStars) opts.onStars(3);
    G.chestsOpened = (G.chestsOpened || 0) + 1;
    var cc = c;
    setTimeout(function () { if (cc.g) scene.remove(cc.g); }, 2500);
  }

  /* Sky Crystal Dragon */
  function mkDragon(x, y, z) {
    var g = new THREE.Group();
    var bodyM = new THREE.MeshLambertMaterial({ color: '#7a3fd6', emissive: '#2a1060' });
    var body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 3.2), bodyM); g.add(body);
    var head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.2), new THREE.MeshLambertMaterial({ color: '#4fe0ff', emissive: '#0a4a66' })); head.position.set(0, 0.4, -2.0); g.add(head);
    [-1, 1].forEach(function (sd) {
      var e = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), new THREE.MeshBasicMaterial({ color: '#fff36a' })); e.position.set(sd * 0.3, 0.55, -2.62); g.add(e);
      var horn = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.18), new THREE.MeshBasicMaterial({ color: '#ffffff' })); horn.position.set(sd * 0.35, 1.05, -1.9); g.add(horn);
    });
    g.wings = [];
    [-1, 1].forEach(function (sd) {
      var w = new THREE.Group(); w.position.set(sd * 0.7, 0.4, 0);
      var m = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.8), new THREE.MeshBasicMaterial({ color: '#b58cff', transparent: true, opacity: 0.9 })); m.position.x = sd * 1.6; w.add(m);
      var m2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 1.0), new THREE.MeshBasicMaterial({ color: '#4fe0ff', transparent: true, opacity: 0.85 })); m2.position.set(sd * 3.4, 0, 0.3); w.add(m2);
      w.userData.sd = sd; g.add(w); g.wings.push(w);
    });
    var tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 2.2), bodyM); tail.position.set(0, 0, 2.5); g.add(tail);
    var gem = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: '#ff6ad5' })); gem.position.set(0, 0.8, 0); g.add(gem);
    g.position.set(x, y, z); scene.add(g);
    return { dragon: true, nid: mobSeq++, g: g, body: body, x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, size: 3.2, hp: 40, maxhp: 40, hurt: 0, a: 0, cx: x, cz: z };
  }
  function dragonHome() {
    return { x: 35.5, z: WZ21 - 110, y: 36 };
  }
  function updateDragon(dt) {
    var p = G.player;
    if (!anyWild21()) {
      if (G.dragon) { scene.remove(G.dragon.g); G.dragon = null; }
      if (UI.dboss) UI.dboss.classList.remove('show');
      return;
    }
    if (!G.dragon && !(G.dragonRespawn > 0)) {
      var h = dragonHome();
      if (Math.hypot(p.x - h.x, p.z - h.z) < 90) G.dragon = mkDragon(h.x + 10, h.y, h.z);
    }
    if (!G.dragon && G.dragonRespawn > 0) {
      G.dragonRespawn -= dt;
      if (G.dragonRespawn <= 0) { var h2m = dragonHome(); G.dragon = mkDragon(h2m.x + 10, h2m.y, h2m.z); notify('🐉 The Sky Crystal Dragon returned!'); }
    }
    var d = G.dragon; if (!d) { if (UI.dboss) UI.dboss.classList.remove('show'); return; }
    if (d.hp <= 0) {
      scene.remove(d.g); G.dragon = null; G.dragonRespawn = 40;
      fireworks(d.x, d.y, d.z, 8);
      popup(d.x, d.y + 2, d.z, '🐉 DRAGON DEFEATED! +15 ⭐', '#4fe0ff');
      notify('🐉 Sky Crystal Dragon defeated! +15 ⭐ 🎆');
      if (opts.onStars) opts.onStars(15);
      if (RPG) { RPG.gold += 40; addXp('combat', 120); rpgSave(); }
      addInv(RAINBOW, 8);
      return;
    }
    d.a += dt * 0.45;
    var tx = d.cx + Math.cos(d.a) * 12, tz = d.cz + Math.sin(d.a) * 12, ty = 35 + Math.sin(d.a * 2) * 1.5;
    var ox = d.x, oz = d.z;
    d.x += (tx - d.x) * Math.min(1, dt * 2); d.z += (tz - d.z) * Math.min(1, dt * 2); d.y += (ty - d.y) * Math.min(1, dt * 2);
    d.g.position.set(d.x, d.y, d.z);
    d.g.rotation.y = Math.atan2(-(d.x - ox), -(d.z - oz));
    d.wings = d.g.wings;
    d.g.wings.forEach(function (w) { w.rotation.z = Math.sin((G.skyT || 0) * 7) * 0.55 * w.userData.sd; });
    if (Math.random() < dt * 8) burst(Math.floor(d.x), Math.floor(d.y - 1), Math.floor(d.z + 2), '#b58cff', 1, 1);
    if (d.hurt > 0) { d.hurt -= dt; d.body.material.emissive = new THREE.Color('#ff2020'); } else d.body.material.emissive = new THREE.Color('#2a1060');
    if (UI.dboss) {
      var near = Math.hypot(p.x - d.x, p.y - d.y, p.z - d.z) < 40;
      UI.dboss.classList.toggle('show', near);
      if (near) UI.dboss.querySelector('i').style.width = Math.max(0, d.hp / d.maxhp * 100) + '%';
    }
  }
  function dragonStrike() {
    var d = G.dragon; if (!d) return;
    var pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#4fe0ff', transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    pillar.position.set(d.x, d.y + 16, d.z); scene.add(pillar); G.bolts.push({ l: pillar, t: 0.6 });
    fireworks(d.x, d.y, d.z, 3);
    hitMob(d, 15); G.strikes = (G.strikes || 0) + 1;
    notify('⚡ BRAIN STRIKE! 15 damage to the dragon!');
  }

  /* brain boost */
  function startBrainBoost() {
    G.brainBoost = 60;
    notify('⚡ Brain Boost! Faster flight + double weapon damage for 60s!');
    snd('fanfare');
  }
  function updateBoost(dt) {
    if (G.brainBoost > 0) {
      G.brainBoost -= dt;
      if (G.player.fly && Math.random() < dt * 10) burst(Math.floor(G.player.x), Math.floor(G.player.y), Math.floor(G.player.z), '#ffe14a', 1, 1);
    }
    if (UI.boost) {
      var on = boostOn();
      UI.boost.style.display = on ? '' : 'none';
      if (on) UI.boost.textContent = '⚡ Brain Boost ' + Math.ceil(G.brainBoost) + 's';
    }
  }

  /* radar */
  function drawRadar() {
    if (!UI || !UI.radar || !G) return;
    var c = UI.radar, ctx = c.getContext('2d'), W = c.width, R = W / 2;
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(R, R, R - 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(8,16,36,0.55)'; ctx.fillRect(0, 0, W, W);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(R, R, R * 0.5, 0, Math.PI * 2); ctx.stroke();
    var p = G.player, range = 64, sc = (R - 6) / range;
    var yaw = p.yaw;
    function plot(x, z, color, size, label) {
      var dx = x - p.x, dz = z - p.z;
      // rotate so player facing (forward = -z at yaw 0) points up
      var rx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      var rz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      var sx = R + rx * sc, sy = R + rz * sc;
      var dd = Math.hypot(sx - R, sy - R);
      if (dd > R - 6) { sx = R + (sx - R) / dd * (R - 6); sy = R + (sy - R) / dd * (R - 6); }
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(sx, sy, size, 0, Math.PI * 2); ctx.fill();
      if (label) { ctx.fillStyle = '#06202a'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, sx, sy + 0.5); }
      return [sx, sy];
    }
    (G.chests || []).forEach(function (ch) { if (!ch.open) plot(ch.x, ch.z, '#ffe14a', 3); });
    // vaults: scan lightly cached
    (G.radarVaults || []).forEach(function (v) { plot(v[0], v[1], '#ffd23a', 2.5); });
    (G.zombies || []).forEach(function (z) { plot(z.x, z.z, '#ff3b3b', 3); });
    if (G.king) plot(G.king.x, G.king.z, '#b05cff', 5, '♛');
    if (G.dragon) plot(G.dragon.x, G.dragon.z, '#4fe0ff', 4, 'D');
    var mates = 0;
    if (MP) Object.keys(MP.players).forEach(function (k) {
      var q = MP.players[k]; if (!q.has) return; mates++;
      plot(q.x, q.z, '#3ff0ff', 6, String(q.name || '?').slice(0, 1).toUpperCase());
    });
    G.radarMates = mates;
    // player arrow
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(R, R - 7); ctx.lineTo(R + 5, R + 5); ctx.lineTo(R, R + 2); ctx.lineTo(R - 5, R + 5); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(R, R, R - 2, 0, Math.PI * 2); ctx.stroke();
  }
  function scanVaults() {
    if (!G) return;
    G.vaultScanT = (G.vaultScanT || 0) - 1;
    if (G.vaultScanT > 0) return;
    G.vaultScanT = 3;
    var p = G.player, out = [];
    var px = Math.floor(p.x), pz = Math.floor(p.z);
    for (var x = px - 48; x <= px + 48; x += 1) for (var z = pz - 48; z <= pz + 48; z += 1) {
      var h = heightAt(x, z);
      if (getB(x, h + 1, z) === VAULT) out.push([x + 0.5, z + 0.5]);
    }
    G.radarVaults = out;
  }

  /* warp */
  function warpTo(x, y, z) {
    var p = G.player;
    p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0;
    streamChunks(200);
    var guard = 0;
    while (collides(p.x, p.y, p.z) && guard++ < 40) p.y += 1;
  }
  function warpTeammate(id) {
    if (!MP) return;
    var q = MP.players[id];
    if (!q || !q.has) { notify('That friend is still loading in…'); return; }
    warpTo(q.x + 1.5, q.y, q.z + 1.5);
    notify('✨ Warped to ' + (q.name || 'your teammate') + '!');
    snd('chime');
    if (UI.mpPanel) UI.mpPanel.classList.remove('show');
  }
  function warpMoon() {
    var m = SPAWN_PLANETS[0], x = Math.floor(m.x) - 2, z = Math.floor(m.z);
    streamChunks(400);
    chunkData(cdiv(x), cdiv(z), true);
    var y = planetSurfY(m, x, z) + 1;
    warpTo(x + 0.5, y, z + 0.5);
    G.player.fly = false; UI.flyTag.classList.remove('show'); UI.root.classList.remove('b3-flying');
    notify('🌕 Welcome to the Moon! Low gravity!'); snd('chime');
  }
  function warpCave() {
    var c = caveSystems()[0];
    warpTo(c.cx + 0.5, CAVE_FLOOR + 1, c.cz + 0.5);
    notify('🕳️ Welcome to the Crystal Cave!'); snd('chime');
  }
  function warpSpawn() {
    var sp = spawnPoint();
    warpTo(sp.x, sp.y, sp.z);
    notify('🏠 Back at spawn!');
    if (UI.mpPanel) UI.mpPanel.classList.remove('show');
  }

  function showSlotLabel() {
    if (!UI || !UI.slotLabel || !G) return;
    var id = HOTBAR[G.sel];
    var icon = { 27: '⚔️ ', 25: '⚡ ', 28: '🚀 ', 13: '💣 ', 11: '🌈 ' }[id] || '';
    var nm = NAMES[id] || '';
    if (id === RAINBOW) nm = 'Rainbow Block';
    UI.slotLabel.textContent = icon + nm;
    UI.slotLabel.classList.add('show');
    clearTimeout(UI.slotLabelT);
    UI.slotLabelT = setTimeout(function () { if (UI && UI.slotLabel) UI.slotLabel.classList.remove('show'); }, 1400);
  }
  function toggleMute() {
    G.muted = !G.muted;
    if (UI.muteBtn) UI.muteBtn.textContent = G.muted ? '🔇' : '🔊';
    try { localStorage.setItem('kidsLearningLab_bq3d_mute', G.muted ? '1' : '0'); } catch (e) {}
  }
  function updateFun(dt) {
    updateClouds(dt); updateAnimals(dt); updateChests(dt); updateDragon(dt); updateBoost(dt);
    G.radarT = (G.radarT || 0) - dt;
    if (G.radarT <= 0) { G.radarT = 0.15; scanVaults(); drawRadar(); }
    oneBossBar();
  }

  function oneBossBar() {
    if (!UI || !UI.boss || !UI.dboss || !G) return;
    var k = UI.boss.classList.contains('show'), d = UI.dboss.classList.contains('show');
    if (k && d) {
      var p = G.player;
      var dk = G.king ? Math.hypot(p.x - G.king.x, p.y - G.king.y, p.z - G.king.z) : 1e9;
      var dd = G.dragon ? Math.hypot(p.x - G.dragon.x, p.y - G.dragon.y, p.z - G.dragon.z) : 1e9;
      if (dd < dk) UI.boss.classList.remove('show'); else UI.dboss.classList.remove('show');
    }
  }
  function syncGear() {
    if (!UI || !UI.gear) return;
    UI.dayBtn.textContent = UI.dayBtn.textContent;
    UI.muteBtn.textContent = G && G.muted ? '🔇 Sound' : '🔊 Sound';
    var on = UI.root.classList.contains('b3-radar-on') || (!touch && !UI.root.classList.contains('b3-radar-off'));
    UI.radarBtn.textContent = on ? '🧭 Radar On' : '🧭 Radar Off';
    UI.flyMenuBtn.textContent = G && G.player.fly ? '🦋 Fly: On' : '🦋 Fly: Off';
    UI.viewBtn.textContent = G && G.third ? '🎥 3rd View' : '🎥 1st View';
  }

  /* ---------- lifecycle ---------- */
  function playingClass(on) {
    var scr = document.getElementById('screen-blocks3d');
    if (scr) scr.classList.toggle('blocks-playing', on);
    document.body.classList.toggle('blocks-playing', on);
  }
  function onVis() { if (document.hidden) saveNow(); else if (G) setTimeout(mpHealthCheck, 300); }
  function onLeave() { saveNow(); }
  function start(o) {
    var root = document.getElementById('blocks3d-stage');
    if (!root) { opts = o || {}; return; }
    stop();
    opts = o || {};
    playingClass(true);
    touch = ('ontouchstart' in global) || (navigator.maxTouchPoints > 0) || (global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
    root.innerHTML = '<div class="b3-fallback"><div style="font-size:3rem">🧊</div><p>Loading Block Quest 3D…</p></div>';
    var token = {}; start.token = token;
    if (!world15(opts._play15)) { showLogin15(root); return; }
    var wid = opts._play15;
    FAMILY3D_ID = peerId15(wid);
    WORLD_SEED = seed15(wid);
    SDX15 = (WORLD_SEED % 997) + 37;
    SDZ15 = (Math.floor(WORLD_SEED / 7) % 991) + 53;
    TOWN.y = 0; VIL18 = { starter: null, cells: {}, list: [], npcs: [], t: 0 }; RS19 = null; FORT.y = 0; caveSystems.cache = null; caveSystems.cells = {};
    sharedCarry = null; netOut = []; teamQ = null; teamView = { list: [] };
    loadThree().then(function () {
      if (start.token !== token) return;
      G = { cmap: new Map(), edits: {}, chunks: {}, parts: [], fuses: [], inv: {}, sel: 1, paused: false, shake: 0, btnUp: false, btnDown: false, rewards: 0, bolts: [], rockets: [], pops: [], third: true, tank: false, kingRespawn: 0, recoil: 0, zombies: [], hp: 10, invuln: 0, regenT: 0 };
      var sv = loadSave(), sp = spawnPoint();
      var wd = lsGet15(worldKey15(wid)) || { e: [] };
      G.world15 = wid; G.times = {}; G.zoom15 = 7;
      merge15(G.edits, G.times, wd.e || []);
      if (false && sv && sv.v === 3 && Array.isArray(sv.e)) for (var i = 0; i + 3 < sv.e.length; i += 4) { G.edits[sv.e[i] + ',' + sv.e[i + 1] + ',' + sv.e[i + 2]] = sv.e[i + 3]; }
      G.player = { x: sp.x, y: sp.y, z: sp.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: -0.08, fly: false, onGround: false };
      if (sv && sv.v === 2 && Array.isArray(sv.p)) { var q = sv.p; G.player.x = q[0]; G.player.y = q[1]; G.player.z = q[2]; G.player.yaw = q[3] || 0; G.player.pitch = q[4] || 0; G.inv = sv.inv || {}; G.sel = sv.sel | 0; }
      buildUI(root);
      loadChop19(); rpgLoad(); worldUI15(); rpgPanel = rpgTalkBtn = rpgBtn = rpgToast = null; rpgNpcs = []; ensureRpgUI();
      root.classList.toggle('b3-touch', !!touch);
      try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
      catch (e) { fallback(root, 'This browser could not start 3D graphics (WebGL). Try Block Quest 2D!'); return; }
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.75));
      renderer.domElement.className = 'b3-canvas';
      root.insertBefore(renderer.domElement, root.firstChild);
      setupScene(); buildSky(); buildClouds(); streamChunks(200); spawnSlimes();
      try { G.muted = localStorage.getItem('kidsLearningLab_bq3d_mute') === '1'; } catch (e) {}
      if (UI.muteBtn) UI.muteBtn.textContent = G.muted ? '🔇' : '🔊'; buildHeld(); buildAvatar(); buildTank(); resize();
      if (global.visualViewport) global.visualViewport.addEventListener('resize', resize);
      global.addEventListener('orientationchange', resizeSoon);
      bindPointer(renderer.domElement);
      document.addEventListener('keydown', onKeyDown, true);
      document.addEventListener('keyup', onKeyUp, true);
      global.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', onVis);
      global.addEventListener('pageshow', mpHealthCheck); global.addEventListener('online', mpHealthCheck);
      global.addEventListener('pagehide', onLeave);
      famRunning = true; famSolo = false; famSchedule(500);
      running = true; lastT = performance.now(); raf = requestAnimationFrame(frame);
      if (!sv) notify('🧊 Welcome to Block Quest 3D! Fly up to the Sky Island ☁️');
    }).catch(function () { if (start.token === token) fallback(root, 'Couldn’t load the 3D engine. Check the internet and try again.'); });
  }
  function stop() {
    stopProbe15();
    pinch15 = {}; pinchD15 = 0; pinchUsed15 = false;
    mpShutdown();
    start.token = null;
    if (G) saveNow();
    cancelBow22(); lastDown22 = 0;
    document.removeEventListener('pointerup', mouseUp22);
    document.removeEventListener('pointercancel', mouseUp22);
    global.removeEventListener('blur', blur22);
    running = false; if (raf) cancelAnimationFrame(raf); raf = 0;
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('keyup', onKeyUp, true);
    global.removeEventListener('resize', resize);
    if (global.visualViewport) global.visualViewport.removeEventListener('resize', resize);
    global.removeEventListener('orientationchange', resizeSoon);
    document.removeEventListener('visibilitychange', onVis);
    global.removeEventListener('pageshow', mpHealthCheck); global.removeEventListener('online', mpHealthCheck);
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
      bq22: {
        setup: function () { RPG.bow = RPG.bow || 1; G.inv[ARROW] = 10; G.sel = HOTBAR.indexOf(BOW); renderHotbar(); updateFireLabel(); },
        info: function () { var R = rs19(); return { count: G.inv[ARROW] || 0, drawing: !!bowDraw22, meter: !!(UI.draw22 && UI.draw22.style.display !== 'none'), flying: !!G.player.fly, arrows: R.arrows.map(function (a) { return { x:a.x, y:a.y, z:a.z, vx:a.vx, vy:a.vy, vz:a.vz, dmg:a.dmg, charged:a.charged }; }), resting: (R.resting || []).map(function (a) { return { x:a.x, y:a.y, z:a.z, age:a.age, visible: !!a.m.parent && a.m.visible, opacity:a.m.material.opacity }; }), last:R.lastRest22 || null }; },
        advance: function (dt) { updateArrows19(dt); },
        land: function () { for (var i = 0; i < 500 && rs19().arrows.length; i++) updateArrows19(0.02); },
        clear: function () { var R=rs19(); R.arrows.concat(R.resting||[]).forEach(removeArrow22); R.arrows=[]; R.resting=[]; },
        area: function () {
          // A clear, flat test lane for repeatable bow shots.
          var p=G.player, x=Math.floor(p.x), z=Math.floor(p.z), y=Math.max(Math.ceil(groundAt19(x,z))+12, 45);
          for(var dz=-1;dz<=1;dz++) for(var dx=-1;dx<=1;dx++) setB(x+dx,y-1,z+dz,STONE,false);
          p.x=x+0.5; p.y=y; p.z=z+0.5; p.vx=p.vy=p.vz=0; p.yaw=0; p.pitch=0;
          return {x:p.x,y:y,z:p.z};
        }
      },
      remote13: function () { if (!MP) return null; var q = Object.values(MP.players)[0]; return q && q.mesh ? { x: q.mesh.position.x, y: q.mesh.position.y, z: q.mesh.position.z, visible: q.mesh.visible } : null; },
      sun13: function () { return scene.getObjectByProperty("type", "Mesh") && { r: sunBallRef ? sunBallRef.geometry.parameters.radius : null }; },
      world12: function () { return { SY: SY, space: G.space || 0, caves: caveSystems(), planets: SPAWN_PLANETS, caveFloor: CAVE_FLOOR, loc: locationLabel12(), fogFar: scene.fog.far, stars: G.stars ? G.stars.material.opacity : null, bg: scene.background.getHexString() }; },
      warpMoon: function () { warpMoon(); }, warpCave: function () { warpCave(); },
      get: function (x, y, z) { return getB(x, y, z); },
      setBlock: function (x, y, z, id) { setB(x, y, z, id); },
      target: function () { return raycast(6); },
      breakBlock: breakBlock, placeBlock: placeBlock, toggleFly: toggleFly, explode: explode,
      look: function (yaw, pitch) { G.player.yaw = yaw; G.player.pitch = pitch; },
      tp: function (x, y, z) { var p = G.player; p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0; },
      key: function (k, down) { keys[k] = down; },
      step: function (dt, n) { for (var i = 0; i < (n || 1); i++) { if (!G.paused) { updatePlayer(dt); updateFuses(dt); updateRings(dt); updateSlimes(dt); updateZombies(dt); updateCombat(dt); updateHearts(dt); updateFun(dt); updateFire8(dt); updateFireLabel(); updateRpg(dt); updateVillagers18(dt); updateWild21(dt); updateWaves19(dt); l2update(dt); } updateParts(dt); } camera.rotation.set(G.player.pitch, G.player.yaw, 0); updateCameraView(dt); updateAvatar(dt); mpTick(dt); streamChunks(40); },
      tickClock: function (s) { return false; },
      openShopLearn: function (id) { open19({ id: id }); },
      l2: function () { return { hunt: L2.hunt ? { say: L2.hunt.h.say, target: L2.hunt.h.target, items: L2.hunt.list.map(function (o) { return [o.ch, o.x, o.z]; }) } : null, task: L2.task ? { kind: L2.task.kind, price: L2.task.price, it: L2.task.it } : null, quest: RPG && RPG.learn2 && RPG.learn2.quest, req: RPG && RPG.learn2 && RPG.learn2.req, chest: !!L2.chest, grade: l2grade(), gold: RPG && RPG.gold, logs: G.inv[WOOD] || 0, locks: document.querySelectorAll('.b3-lock.show, .b3-team.show').length }; },
      l2startHunt: function () { l2startHunt(true); },
      l2touch: function (ch) { if (!L2.hunt) return false; var o = L2.hunt.list.filter(function (q) { return q.ch === ch; })[0]; if (!o) return false; warpTo(o.x, fortY19() + 1, o.z); return true; },
      l2note: function () { l2openNote('test'); return RPG.learn2 && RPG.learn2.quest; },
      l2deliver: function (id) { l2deliver(id); },
      l2build: function () { l2openBuild(); return RPG.learn2.req; },
      l2check: function () { l2checkBuild(); },
      l2setReq: function (r) { RPG.learn2 = RPG.learn2 || {}; RPG.learn2.req = r; },
      select: function (i) { G.sel = i; renderHotbar(); showSlotLabel(); },
      toggleTank: function (v) { return toggleTank(v); },
      toggleView: function (v) { return toggleView(v); },
      slimes: function () { return G.slimes; },
      fireRocket: fireRocket, fireShell: fireShell, brainStrike: brainStrike, hitMob: hitMob, mobInFront: mobInFront,
      cam: function () { var c = camera.position; return { x: c.x, y: c.y, z: c.z, dist: G.camDist, clipped: !!G.camClipped, block: getB(Math.floor(c.x), Math.floor(c.y), Math.floor(c.z)), held3: G.avatar ? { sword: G.avatar.sword.visible, wand: G.avatar.wand.visible, launcher: G.avatar.launcher.visible, block: G.avatar.block.visible, sel: G.avatarSel, armR: G.avatar.armR.rotation.x } : null }; },
      view: function () { return { third: !!G.third, tank: !!G.tank, avatar: !!(G.avatar && G.avatar.visible), tankVisible: !!(G.tankMesh && G.tankMesh.visible), held: !!(G.held && G.held.visible), rockets: G.rockets.length, camDist: G.camDist, kingRespawn: G.kingRespawn }; },
      frames: function () { return G ? G.frames || 0 : 0; },
      save: saveNow, heightAt: heightAt, biomeAt: biomeAt,
      chunks: function () { return { meshes: Object.keys(G.chunks).length, data: G.cmap.size, keys: Object.keys(G.chunks) }; },
      edits: function () { return G.edits; },
      mp: function () { return MP ? { role: MP.role, count: mpCount(), id: MP.myId, team: MP.role === 'host' ? (MP.team && MP.team.left) : MP.teamLeft, quiz: !!(MP.team && MP.team.quiz) || !!(UI.team && UI.team.classList.contains('show')), players: Object.keys(MP.players).map(function (k) { var q = MP.players[k]; return { id: q.id, name: q.name, has: !!q.has, fly: !!q.fly, tank: !!q.tank, mesh: !!(q.mesh && q.mesh.visible), wings: !!(q.mesh && q.mesh.wings.visible), tankMesh: !!(q.mesh && q.mesh.tank.visible), tag: q.tagName || '' }; }) } : null; },
      zombies: function () { return G.zombies || []; },
      spawnZombie: function (x, y, z) { var zb = mkZombie(x, y, z); G.zombies.push(zb); return zb.nid; },
      setNight: function () { G.nightLock = 2; },
      world15: function () { return { world: G.world15, seed: WORLD_SEED, peer: FAMILY3D_ID, player: opts.playerName, saveKey: opts.saveKey, zoom: G.zoom15, inv: G.inv, yaw: G.player.yaw, pitch: G.player.pitch }; },
      merge15: function (a, b) {
        var e = {}, t = {}; merge15(e, t, a); merge15(e, t, b); return { edits: e, times: t };
      },
      recv15: function (l) { return applyWorld15(l); },
      turn15: function (dx, dy) { turn(dx, dy); updateCameraView(1); },
      net17: {
        hostRecv: function (conn, d) { mpHostRecv(conn, d); },
        clientRecv: function (d) { mpClientRecv(d); },
        asHost: function (players) { MP = { role: 'host', peer: null, players: players || {}, myId: 0, family: true, team: { left: TEAM_TIME, quiz: false, prog: {} }, snapT: 0, sendT: 0 }; },
        asClient: function (conn) { MP = { role: 'client', peer: null, conn: conn, players: { 0: { id: 0, name: 'Host', av: '', has: false, x: 0, y: 0, z: 0 } }, myId: 1, family: true, teamLeft: TEAM_TIME, lastHost: performance.now(), sendT: 0 }; },
        mp: function () { return MP; },
        tick: function (dt) { mpTick(dt || 0.1); },
        setEdit: function (x, y, z, id) { setB(x, y, z, id); },
        edits: function () { return timed15(); },
        queue: function () { return G.remeshQ17 ? Object.keys(G.remeshQ17).length : 0; },
        clear: function () { MP = null; }
      },
      vil18: function () { return { starter: starterV18().houses.length, villages: villagesNear18(G.player.x, G.player.z, 400).map(function (v) { return { key: v.key, x: v.x, z: v.z, y: v.y, houses: v.houses.length, biome: v.biome || 'starter' }; }), villagers: VIL18.list.map(function (q) { return { name: q.name, x: q.x, z: q.z, v: q.v.key }; }), near: rpgNear && rpgNear.id }; },
      talk18: function () { if (rpgNear) { if (rpgNear.id === 'villager') openVillager18(rpgNear.vil); else if (rpgNear.id === 'camp21') openCamp21(); else if (rpgNear.id === 'store19' || rpgNear.id === 'fletch19') open19(rpgNear); else openRpg(rpgNear.id); } return rpgNear && rpgNear.id; },
      warpAbs18: function (x, y, z) { warpTo(x, y, z); },
      warp20: function (x, z) { warpTo(x, groundAt19(x, z) + 0.05, z); },
      rs20: function (x, z) { var c = new THREE.Color(); groundColor19(x, z, 0, c); var parts = { cubes: {}, samples: [], cactus: 0, trees: 0 }; G.cmap.forEach(function (ch, k) { var p = k.split(','), x0 = +p[0] * CS, z0 = +p[1] * CS; for (var lx = 0; lx < CS; lx++) for (var lz = 0; lz < CS; lz++) { for (var y = 11; y <= Math.min(SY - 1, ch.maxY || 0); y++) { var id = ch.data[lidx(lx, y, lz)]; if (id === AIR) continue; var wx = x0 + lx, wz = z0 + lz; if (id === CACTUS) parts.cactus++; if (y <= groundTop19(wx, wz)) continue; if (id === WATER) continue; if (isGround19(wx, y, wz, id) || isTreeBlock19(wx, y, wz, id)) continue; var fort = wx >= FORT.x0 - 2 && wx <= FORT.x1 + 2 && wz >= FORT.z0 - 2 && wz <= FORT.z1 + 2; var town = wx >= 17 && wx <= 51 && wz >= -25 && wz <= 15; if (!fort && !town && y < 25) { parts.cubes[id] = (parts.cubes[id] || 0) + 1; if (parts.samples.length < 15) parts.samples.push([wx, y, wz, id]); } } } }); var ts = treeList19(-45, -35, 55, 60); return { biome: biomeAt(x, z), color: [c.r, c.g, c.b], far: [biomeAt(300, 300), biomeAt(-300, 0), biomeAt(0, -300)], trees: ts.length, oaks: ts.filter(function (t) { return t.kind === 'oak'; }).length, pines: ts.filter(function (t) { return t.kind === 'pine'; }).length, terrain: Object.keys(G.chunks).filter(function (k) { return !!G.chunks[k].terrain19; }).length, cubes: parts }; },
      rs19: function () { var R = rs19(); return { wave: R.wave, phase: R.phase, timer: R.timer, gate: R.gate, foes: R.foes.map(function (f) { return { id: f.id, x: f.x, z: f.z, hp: f.hp }; }), arrows: G.inv[ARROW] || 0, bow: RPG && RPG.bow || 0, logs: G.inv[WOOD] || 0, gold: RPG && RPG.gold, near: rpgNear && rpgNear.id, fortY: fortY19(), trees: treeList19(Math.floor(G.player.x) - 60, Math.floor(G.player.z) - 60, Math.floor(G.player.x) + 60, Math.floor(G.player.z) + 60).filter(function (t) { return !treeDown19(t); }).map(function (t) { return [t.x, t.th, t.z]; }), ground: groundAt19(G.player.x, G.player.z), hide: function (what) { Object.keys(G.chunks).forEach(function (k) { var c = G.chunks[k]; if (what === 'solid') c.solid.visible = false; if (what === 'terr' && c.terrain19) c.terrain19.visible = false; }); }, wall: (function(){var o=[]; for (var y=12;y<19;y++) o.push(getB(0,y,22)); var c=G.chunks['0,1']; return {o:o, solid:c?c.solid.geometry.getAttribute('position').count:null, tree: c&&c.trees19?c.trees19.geometry.getAttribute('position').count:null};})(), dbg: (function(){ var x=Math.floor(G.player.x), z=Math.floor(G.player.z)-6, o=[]; for (var y=8;y<22;y++){ var id=getB(x,y,z); o.push([y,id,isGround19(x,y,z,id)]); } return {top: groundTop19(x,z), h: groundH19(x+0.5,z+0.5), ha: heightAt(x,z), o:o, terr: (function(){var c=G.chunks[cdiv(x)+','+cdiv(z)]; return c? [c.terrain19.geometry.getAttribute('position').count, c.solid.geometry.getAttribute('position').count, c.solid.visible, Object.keys(G.chunks).map(function(k){return G.chunks[k].solid.geometry.getAttribute('position').count;}).reduce(function(a,b){return a+b;},0)]:null;})() }; })(), chunks: Object.keys(G.chunks).length, terrain: Object.keys(G.chunks).filter(function (k) { return !!G.chunks[k].terrain19; }).length }; },
      sel19: function (id) { G.sel = HOTBAR.indexOf(id); renderHotbar(); updateFireLabel(); },
      gold19: function (n) { RPG.gold = n; },
      startWave19: function () { var R = rs19(); if (R.phase === 'idle') { startWaves21('me'); } if (R.phase !== 'fight') { R.wave++; spawnWave19(); } },
      w21: function () { var R = rs19(); return { border: WZ21, camp: CAMP21, wild: inWild21(G.player.x, G.player.z), hp: G.hp, slimes: (G.slimes || []).map(function (m) { return [m.x, m.y, m.z, m.king]; }), zombies: (G.zombies || []).map(function (m) { return [m.x, m.y, m.z]; }), dragon: G.dragon ? [G.dragon.x, G.dragon.y, G.dragon.z] : null, foes: R.foes.map(function (m) { return [m.x, m.y, m.z]; }), phase: R.phase, wave: R.wave, objects: Object.keys(R.border21 || {}), ditch: [groundAt19(28.5, WZ21), groundAt19(28.5, WZ21 + 4)], bridge: groundAt19(8.5, WZ21), selected: HOTBAR[G.sel] }; },
      night21: function (on) { G.nightLock = on ? 2 : 1; },
      wallTest21: function () {
        var R = rs19(), p = G.player;
        for (var i = 0; i < G.zombies.length; i++) removeZombieMesh(G.zombies[i]); G.zombies = [];
        for (var j = 0; j < G.slimes.length; j++) scene.remove(G.slimes[j].g); G.slimes = []; G.king = null;
        var cx = Math.floor(CAMP21.x), cz = Math.floor(CAMP21.z) - 8;
        var gy = groundTop19(cx, cz);
        var wall = [];
        for (var x = cx - 18; x <= cx + 18; x++) for (var y = 1; y <= 3; y++) { setB(x, gy + y, cz, PLANKS, false); wall.push([x, gy + y, cz]); }
        // enclose a small area so the monster cannot route around the ends
        for (var z = cz; z <= cz + 8; z++) { [-18, 18].forEach(function (dx) { for (var y = 1; y <= 3; y++) { setB(cx + dx, gy + y, z, PLANKS, false); wall.push([cx + dx, gy + y, z]); } }); }
        warpTo(cx + 0.5, groundAt19(cx + 0.5, cz + 3.5), cz + 3.5);
        var zb = mkZombie(cx + 0.5, groundAt19(cx + 0.5, cz - 3.5), cz - 3.5); G.zombies.push(zb);
        R.testWall21 = wall;
        return { wallZ: cz, start: [zb.x, zb.y, zb.z], player: [G.player.x, G.player.y, G.player.z] };
      },
      clearWall21: function () { var R = rs19(); (R.testWall21 || []).forEach(function (q) { setB(q[0], q[1], q[2], AIR, false); }); R.testWall21 = []; },
      stray21: function () { var sp = spawnPoint(); G.zombies.push(mkZombie(sp.x, sp.y, sp.z)); },
      talk19: function () { if (rpgNear) { if (rpgNear.id === 'camp21') openCamp21(); else if (rpgNear.id === 'store19' || rpgNear.id === 'fletch19') open19(rpgNear); else if (rpgNear.id === 'villager') openVillager18(rpgNear.vil); else openRpg(rpgNear.id); } return rpgNear && rpgNear.id; },
      break14: function () { breakBlock(); }, ft19: function (x,y,z) { var t = findTree19(x,y,z); return { t: t, down: t ? treeDown19(t) : null, id: getB(x,y,z), placed: placedEdit19(x,y,z) }; }, place19: function () { placeBlock(); }, la19: function () { return rs19().lastArrow; }, tb19: function (x,y,z) { return isTreeBlock19(x,y,z,getB(x,y,z)); },
rpg14: function () { return RPG ? { xp: RPG.xp, gold: RPG.gold, mining: lvl('mining'), quests: RPG.quests, near: rpgNear && rpgNear.id, npcs: rpgNpcs.length, town: [TOWN.y, getB(29, TOWN.y, -6)], team: !!document.querySelector('.b3-team.show'), wait: (document.querySelector('.b3-team') || {}).innerText } : null; },
      warp14: function (x, z) { var y = heightAt(Math.floor(x), Math.floor(z)); warpTo(x, (TOWN.y || y) + 1, z); },
      gold14: function (n) { RPG.gold += n; },
      teamExpire: function () { if (MP && MP.role === 'host' && MP.team) { MP.team.left = 0.01; } },
      hp: function () { return G.hp; },
      hurtPlayer: hurtPlayer,
      solo: function () { return famSolo; },
      cc0: function () { return { tex: cc0Tex, sfx: sfxState, decoded: Object.keys(sfxBuf).length, ac: AC ? AC.state : null }; }, playSfx: function (k) { snd(k); },
      fun: function () { return { clouds: (G.clouds || []).length, stars: !!G.stars, moon: !!G.moon, animals: (G.animals || []).map(function (a) { return { x: a.x, y: a.y, z: a.z, pig: a.pig, hop: a.hop }; }), chests: (G.chests || []).map(function (c) { return { x: c.x, y: c.y, z: c.z, key: c.key, open: c.open }; }), opened: G.chestsOpened || 0, dragon: G.dragon ? { x: G.dragon.x, y: G.dragon.y, z: G.dragon.z, hp: G.dragon.hp } : null, boost: G.brainBoost || 0, muted: !!G.muted, hl: !!(G.hl && G.hl.visible), radarMates: G.radarMates || 0, label: UI.slotLabel ? UI.slotLabel.textContent : '' }; },
      openChestNear: function () { var c = (G.chests || []).filter(function (c) { return !c.open; })[0]; if (c) openChest(c); return !!c; },
      petAnimal: petAnimalNear, warpSpawn: warpSpawn, warpTeammate: warpTeammate, toggleMute: toggleMute,
      dragonHit: function (d) { if (G.dragon) hitMob(G.dragon, d); return G.dragon ? G.dragon.hp : 0; },
      spawnAnimal: function (x, y, z) { G.animals = G.animals || []; G.animals.push(mkAnimal(x, y, z, false)); }
    }
  };
})(window);

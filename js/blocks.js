/* Block Quest — 2D block-building adventure for Kids Learning Lab.
   Everything is drawn procedurally on canvas. World = seed + changed blocks (compact save). */
(function (global) {
  'use strict';

  /* ---------- constants ---------- */
  var W = 360, H = 72, SEA = 29, SAVE_PREFIX = 'kidsLearningLab_blocks_v1_';
  var DAY_LEN = 200;           // seconds per full day
  var REACH = 4.6;             // tiles
  var GRAV = 32, JUMP_V = 10.6, WALK = 5.2;
  var AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, COAL = 4, IRON = 5, GOLD = 6, DIAMOND = 7, WOOD = 8, LEAVES = 9,
    PLANKS = 10, BEDROCK = 11, WATER = 12, TORCH = 13, CHEST = 14, COBBLE = 15, RAINBOW = 16, LAMP = 17;

  var BLOCKS = {};
  BLOCKS[GRASS] = { name: 'Grass', hard: 0.6, tier: 0, drop: 'dirt', solid: true };
  BLOCKS[DIRT] = { name: 'Dirt', hard: 0.5, tier: 0, drop: 'dirt', solid: true };
  BLOCKS[STONE] = { name: 'Stone', hard: 2.4, tier: 1, drop: 'cobble', solid: true };
  BLOCKS[COAL] = { name: 'Coal ore', hard: 2.8, tier: 1, drop: 'coal', solid: true, ore: 1 };
  BLOCKS[IRON] = { name: 'Iron ore', hard: 4, tier: 2, drop: 'iron', solid: true, ore: 1 };
  BLOCKS[GOLD] = { name: 'Gold ore', hard: 4.5, tier: 3, drop: 'gold', solid: true, ore: 1 };
  BLOCKS[DIAMOND] = { name: 'Diamond ore', hard: 5.5, tier: 3, drop: 'diamond', solid: true, ore: 1 };
  BLOCKS[WOOD] = { name: 'Log', hard: 1.4, tier: 0, drop: 'wood', solid: true };
  BLOCKS[LEAVES] = { name: 'Leaves', hard: 0.25, tier: 0, drop: 'leaves', solid: true };
  BLOCKS[PLANKS] = { name: 'Planks', hard: 1.2, tier: 0, drop: 'planks', solid: true };
  BLOCKS[BEDROCK] = { name: 'Bedrock', hard: 0, tier: 99, solid: true, unbreakable: true };
  BLOCKS[WATER] = { name: 'Water', hard: 0, tier: 0, solid: false, liquid: true };
  BLOCKS[TORCH] = { name: 'Torch', hard: 0.08, tier: 0, drop: 'torch', solid: false, light: 7 };
  BLOCKS[CHEST] = { name: 'Treasure chest', hard: 0.08, tier: 0, solid: false, chest: true };
  BLOCKS[COBBLE] = { name: 'Cobblestone', hard: 2, tier: 1, drop: 'cobble', solid: true };
  BLOCKS[RAINBOW] = { name: 'Rainbow block', hard: 1, tier: 0, drop: 'rainbow', solid: true };
  BLOCKS[LAMP] = { name: 'Lamp', hard: 1, tier: 0, drop: 'lamp', solid: true, light: 9 };

  var ITEM_BLOCK = { dirt: DIRT, cobble: COBBLE, wood: WOOD, planks: PLANKS, leaves: LEAVES, torch: TORCH, rainbow: RAINBOW, lamp: LAMP };
  var ITEM_NAME = { dirt: 'Dirt', cobble: 'Cobblestone', wood: 'Log', planks: 'Planks', leaves: 'Leaves', torch: 'Torch', rainbow: 'Rainbow block',
    lamp: 'Lamp', apple: 'Apple', stick: 'Sticks', coal: 'Coal', iron: 'Iron', gold: 'Gold', diamond: 'Diamond' };
  var HOTBAR = ['dirt', 'cobble', 'planks', 'wood', 'leaves', 'torch', 'rainbow', 'lamp', 'apple'];
  var RES_ITEMS = ['stick', 'coal', 'iron', 'gold', 'diamond'];
  var PICK_SPEED = [1, 2.2, 3.5, 5, 8];
  var SWORD_DMG = [1, 2, 3, 4, 6];
  var TIER_NAME = ['Hand', 'Wood', 'Stone', 'Iron', 'Diamond'];
  var TIER_COLOR = ['#e0b48a', '#c58a43', '#b4b4bc', '#f2f2f2', '#4ff0e6'];

  var RECIPES = [
    { id: 'planks', name: 'Planks x4', out: { planks: 4 }, cost: { wood: 1 }, hint: 'Turn a log into planks' },
    { id: 'sticks', name: 'Sticks x4', out: { stick: 4 }, cost: { planks: 2 }, hint: 'Handles for tools' },
    { id: 'torch', name: 'Torches x4', out: { torch: 4 }, cost: { coal: 1, stick: 1 }, hint: 'Light up caves!' },
    { id: 'pick1', name: 'Wood Pickaxe', tool: 'pick', tier: 1, cost: { planks: 3, stick: 2 }, hint: 'Mines stone & coal' },
    { id: 'sword1', name: 'Wood Sword', tool: 'sword', tier: 1, cost: { planks: 2, stick: 1 }, hint: 'Fight monsters' },
    { id: 'pick2', name: 'Stone Pickaxe', tool: 'pick', tier: 2, cost: { cobble: 3, stick: 2 }, hint: 'Mines iron' },
    { id: 'sword2', name: 'Stone Sword', tool: 'sword', tier: 2, cost: { cobble: 2, stick: 1 }, hint: 'Stronger hits' },
    { id: 'pick3', name: 'Iron Pickaxe', tool: 'pick', tier: 3, cost: { iron: 3, stick: 2 }, hint: 'Mines gold & diamonds!' },
    { id: 'sword3', name: 'Iron Sword', tool: 'sword', tier: 3, cost: { iron: 2, stick: 1 }, hint: 'Super strong' },
    { id: 'pick4', name: 'Diamond Pickaxe', tool: 'pick', tier: 4, cost: { diamond: 3, stick: 2 }, hint: 'Fastest digger' },
    { id: 'sword4', name: 'Diamond Sword', tool: 'sword', tier: 4, cost: { diamond: 2, stick: 1 }, hint: 'Monster crusher' },
    { id: 'rainbow', name: 'Rainbow x4', out: { rainbow: 4 }, cost: { planks: 2, leaves: 1 }, hint: 'Pretty building blocks' },
    { id: 'lamp', name: 'Lamps x2', out: { lamp: 2 }, cost: { gold: 1, coal: 1 }, hint: 'Super bright light' }
  ];

  var GOALS = [
    { id: 'first', icon: '⛏️', title: 'First dig!', desc: 'Break your first block.', test: function (g) { return g.stats.broken >= 1; }, reward: { dirt: 8 } },
    { id: 'tree', icon: '🌳', title: 'Lumberjack', desc: 'Chop a tree to get logs.', test: function (g) { return !!g.flags.got_wood; }, reward: { planks: 6, stick: 4 } },
    { id: 'pick1', icon: '🪓', title: 'Craft a wood pickaxe', desc: 'Open Craft (C): logs → planks → sticks → pickaxe.', test: function (g) { return g.pick >= 1; }, reward: { apple: 2, torch: 2 } },
    { id: 'coal', icon: '⚫', title: 'Find coal', desc: 'Dig into stone and find black dots.', test: function (g) { return !!g.flags.got_coal; }, reward: { stick: 4, planks: 4 } },
    { id: 'torch', icon: '🔦', title: 'Let there be light', desc: 'Craft torches (coal + stick).', test: function (g) { return !!g.flags.made_torch; }, reward: { torch: 6, apple: 2 } },
    { id: 'pick2', icon: '🪨', title: 'Craft a stone pickaxe', desc: 'Use cobblestone + sticks.', test: function (g) { return g.pick >= 2; }, reward: { apple: 3, cobble: 10 } },
    { id: 'mobs', icon: '🧟', title: 'Monster buster', desc: 'Defeat 5 monsters.', test: function (g) { return g.stats.kills >= 5; }, reward: { apple: 4, torch: 4 } },
    { id: 'iron', icon: '🟠', title: 'Find iron', desc: 'Look deeper underground.', test: function (g) { return !!g.flags.got_iron; }, reward: { coal: 4, stick: 4 } },
    { id: 'night', icon: '🌙', title: 'Survive a night', desc: 'Stay alive until the sun comes up!', test: function (g) { return g.stats.nights >= 1; }, reward: { apple: 5, rainbow: 8 } },
    { id: 'pick3', icon: '⚒️', title: 'Craft an iron pickaxe', desc: 'Iron + sticks = digging power.', test: function (g) { return g.pick >= 3; }, reward: { iron: 2, apple: 4, torch: 6 } },
    { id: 'gold', icon: '🟡', title: 'Find gold', desc: 'Shiny and deep. Needs an iron pickaxe.', test: function (g) { return !!g.flags.got_gold; }, reward: { lamp: 2, apple: 3 } },
    { id: 'build', icon: '🏠', title: 'Master builder', desc: 'Place 25 blocks.', test: function (g) { return g.stats.placed >= 25; }, reward: { rainbow: 12, planks: 12 } },
    { id: 'deep', icon: '🕳️', title: 'Deep explorer', desc: 'Dig down to the deep caves.', test: function (g) { return g.stats.deepest >= 50; }, reward: { torch: 8, apple: 4 } },
    { id: 'diamond', icon: '💎', title: 'Find diamond!', desc: 'The rarest treasure of all!', test: function (g) { return !!g.flags.got_diamond; }, reward: { diamond: 1, apple: 6, lamp: 4 } }
  ];

  /* ---------- tiny helpers ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hash2(x, y) { var h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  /* ---------- textures (16x16 pixel art, drawn once) ---------- */
  var TEX = {};
  var ICON_CACHE = {};
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function makeTex(id) {
    var c = mkCanvas(16, 16), x = c.getContext('2d');
    var rnd = mulberry32(id * 7919 + 13);
    function px(a, b, col) { x.fillStyle = col; x.fillRect(a, b, 1, 1); }
    function fill(col) { x.fillStyle = col; x.fillRect(0, 0, 16, 16); }
    function speckle(cols, n) { for (var i = 0; i < n; i++) px((rnd() * 16) | 0, (rnd() * 16) | 0, cols[(rnd() * cols.length) | 0]); }
    function stoneBase() { fill('#8a8a92'); speckle(['#7a7a82', '#9a9aa2', '#6f6f77', '#a6a6ae'], 46); }
    function blob(col, hi) {
      for (var n = 0; n < 5; n++) {
        var bx = 1 + ((rnd() * 12) | 0), by = 1 + ((rnd() * 12) | 0);
        x.fillStyle = col; x.fillRect(bx, by, 2, 2); if (rnd() < 0.6) x.fillRect(bx + 1, by + 1, 1, 1);
        px(bx, by, hi);
      }
    }
    switch (id) {
      case DIRT: fill('#8a5a34'); speckle(['#6f4526', '#a06b40', '#7c4d2b', '#5e3a20'], 50); break;
      case GRASS:
        fill('#8a5a34'); speckle(['#6f4526', '#a06b40', '#7c4d2b'], 36);
        x.fillStyle = '#4fae33'; x.fillRect(0, 0, 16, 4);
        for (var i = 0; i < 16; i++) { if (rnd() < 0.6) { x.fillStyle = '#4fae33'; x.fillRect(i, 4, 1, 1 + ((rnd() * 2) | 0)); } }
        speckle(['#69c84a', '#3e9429', '#7ddc5a'], 14); break;
      case STONE: stoneBase(); break;
      case COBBLE:
        fill('#7d7d86'); speckle(['#6a6a72', '#9a9aa2'], 30);
        x.fillStyle = '#4e4e56';
        x.fillRect(0, 5, 16, 1); x.fillRect(0, 11, 16, 1); x.fillRect(5, 0, 1, 5); x.fillRect(11, 6, 1, 5); x.fillRect(4, 12, 1, 4); x.fillRect(12, 12, 1, 4); break;
      case COAL: stoneBase(); blob('#1c1c22', '#44444c'); break;
      case IRON: stoneBase(); blob('#d9a77c', '#f6d3b0'); break;
      case GOLD: stoneBase(); blob('#ffd23a', '#fff3a0'); break;
      case DIAMOND: stoneBase(); blob('#3fe6dc', '#d8fffb'); break;
      case WOOD:
        fill('#6b4a2b');
        for (var cx = 0; cx < 16; cx += 4) { x.fillStyle = '#4e341c'; x.fillRect(cx, 0, 1, 16); x.fillStyle = '#7d5834'; x.fillRect(cx + 2, 0, 1, 16); }
        speckle(['#5a3d22', '#795330'], 18); break;
      case LEAVES:
        fill('#2f8f35'); speckle(['#3fae45', '#256e2b', '#52c458', '#1e5c24'], 70);
        for (var k = 0; k < 6; k++) px((rnd() * 16) | 0, (rnd() * 16) | 0, '#1a4d20'); break;
      case PLANKS:
        fill('#c9964f'); x.fillStyle = '#a9763a';
        x.fillRect(0, 3, 16, 1); x.fillRect(0, 7, 16, 1); x.fillRect(0, 11, 16, 1); x.fillRect(0, 15, 16, 1);
        x.fillStyle = '#dcaa62'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 4, 16, 1); x.fillRect(0, 8, 16, 1); x.fillRect(0, 12, 16, 1);
        px(3, 1, '#8a5d2b'); px(11, 5, '#8a5d2b'); px(6, 9, '#8a5d2b'); px(13, 13, '#8a5d2b'); break;
      case BEDROCK: fill('#2b2b30'); speckle(['#45454c', '#1a1a1e', '#55555c', '#111114'], 80); break;
      case WATER: fill('rgba(50,130,255,0.55)'); for (var wx = 0; wx < 16; wx += 5) px(wx + 1, 3, 'rgba(255,255,255,0.35)'); break;
      case TORCH:
        x.fillStyle = '#7a4f26'; x.fillRect(7, 7, 2, 9);
        x.fillStyle = '#ff8a1c'; x.fillRect(6, 3, 4, 5); x.fillStyle = '#ffd34a'; x.fillRect(7, 4, 2, 3); x.fillStyle = '#fff6b0'; x.fillRect(7, 5, 1, 1); break;
      case CHEST:
        x.fillStyle = '#7a4a1c'; x.fillRect(1, 5, 14, 11);
        x.fillStyle = '#a2672a'; x.fillRect(2, 6, 12, 4); x.fillStyle = '#5a3412'; x.fillRect(1, 10, 14, 1);
        x.fillStyle = '#ffd23a'; x.fillRect(7, 8, 2, 4); x.fillStyle = '#fff3a0'; x.fillRect(7, 8, 1, 1);
        x.fillStyle = '#ffd23a'; x.fillRect(1, 5, 14, 1); x.fillRect(1, 15, 14, 1); break;
      case RAINBOW:
        var cols = ['#ff4d4d', '#ff9d2e', '#ffe14a', '#4ccf5b', '#4aa6ff', '#a465ff'];
        for (var r = 0; r < 16; r++) for (var q = 0; q < 16; q++) px(q, r, cols[((q + r) >> 1) % 6]);
        x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 0, 1, 16); break;
      case LAMP:
        fill('#fff0a0'); x.fillStyle = '#e8b82e'; x.fillRect(0, 0, 16, 2); x.fillRect(0, 14, 16, 2); x.fillRect(0, 0, 2, 16); x.fillRect(14, 0, 2, 16); x.fillRect(7, 2, 2, 12); x.fillRect(2, 7, 12, 2);
        x.fillStyle = '#fffbe0'; x.fillRect(4, 4, 3, 3); break;
    }
    return c;
  }
  function tex(id) { return TEX[id] || (TEX[id] = makeTex(id)); }

  function toolTex(kind, tier) {
    var key = kind + tier;
    if (TEX[key]) return TEX[key];
    var c = mkCanvas(16, 16), x = c.getContext('2d');
    function px(a, b, col) { x.fillStyle = col; x.fillRect(a, b, 1, 1); }
    var col = TIER_COLOR[tier] || '#ccc', dark = 'rgba(0,0,0,0.35)', i;
    if (kind === 'pick') {
      for (i = 0; i < 10; i++) { px(2 + i, 14 - i, '#7a4f26'); px(3 + i, 14 - i, '#9a6a36'); }
      var head = [[4, 3], [5, 4], [6, 5], [7, 6], [8, 7], [9, 8], [10, 9], [11, 10], [12, 11], [13, 12], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [11, 11], [12, 12], [4, 2], [13, 11], [5, 3], [12, 10]];
      head.forEach(function (p) { px(p[0], p[1], col); });
      [[3, 3], [4, 3], [5, 4], [6, 5], [7, 6]].forEach(function (p) { px(p[0], p[1], 'rgba(255,255,255,0.45)'); });
      [[12, 12], [13, 12], [11, 11]].forEach(function (p) { px(p[0], p[1], dark); });
    } else {
      for (i = 0; i < 10; i++) { px(4 + i, 11 - i, col); px(5 + i, 11 - i, col); px(4 + i, 12 - i, 'rgba(0,0,0,0.25)'); }
      for (i = 0; i < 9; i++) px(5 + i, 10 - i, 'rgba(255,255,255,0.5)');
      px(14, 1, col); px(13, 1, col);
      x.fillStyle = '#7a4f26'; x.fillRect(2, 12, 2, 2); x.fillRect(1, 13, 2, 2);
      x.fillStyle = '#c9a44a'; for (i = 0; i < 4; i++) px(3 + i, 11 + i - 2 + (i > 1 ? 0 : 0), '#c9a44a');
      x.fillStyle = '#c9a44a'; x.fillRect(5, 9, 1, 1); x.fillRect(3, 11, 1, 1); x.fillRect(4, 8, 1, 1); x.fillRect(6, 11, 1, 1);
    }
    TEX[key] = c; return c;
  }
  function itemTex(key) {
    if (ITEM_BLOCK[key]) return tex(ITEM_BLOCK[key]);
    if (TEX['i_' + key]) return TEX['i_' + key];
    var c = mkCanvas(16, 16), x = c.getContext('2d');
    function px(a, b, col) { x.fillStyle = col; x.fillRect(a, b, 1, 1); }
    if (key === 'stick') { for (var i = 0; i < 11; i++) { px(3 + i, 13 - i, '#7a4f26'); px(4 + i, 13 - i, '#a06b36'); } }
    else if (key === 'apple') {
      x.fillStyle = '#e8283a'; x.fillRect(4, 5, 8, 8); x.fillRect(3, 6, 10, 6); x.fillRect(5, 13, 6, 1);
      x.fillStyle = '#ff7080'; x.fillRect(5, 6, 2, 2); x.fillStyle = '#6a4a22'; x.fillRect(8, 2, 1, 3); x.fillStyle = '#3fae45'; x.fillRect(9, 2, 3, 2);
    } else {
      var map = { coal: ['#1c1c22', '#555560'], iron: ['#d9a77c', '#fbe3c8'], gold: ['#ffd23a', '#fff7b0'], diamond: ['#3fe6dc', '#e0fffd'] }[key] || ['#ccc', '#fff'];
      if (key === 'diamond') {
        x.fillStyle = map[0]; x.fillRect(5, 3, 6, 2); x.fillRect(3, 5, 10, 3); x.fillRect(4, 8, 8, 2); x.fillRect(5, 10, 6, 1); x.fillRect(6, 11, 4, 1); x.fillRect(7, 12, 2, 1);
        x.fillStyle = map[1]; x.fillRect(5, 4, 2, 1); x.fillRect(4, 6, 2, 1);
      } else if (key === 'coal') {
        x.fillStyle = map[0]; x.fillRect(4, 5, 8, 7); x.fillRect(3, 6, 10, 5); x.fillStyle = map[1]; x.fillRect(5, 6, 2, 1); x.fillRect(9, 9, 2, 1);
      } else { // ingot
        x.fillStyle = map[0]; x.fillRect(2, 6, 12, 6); x.fillRect(3, 5, 10, 1); x.fillStyle = map[1]; x.fillRect(3, 6, 8, 1); x.fillRect(3, 7, 1, 3);
        x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(2, 11, 12, 1);
      }
    }
    TEX['i_' + key] = c; return c;
  }
  function iconURL(canvas16, key) {
    if (ICON_CACHE[key]) return ICON_CACHE[key];
    var c = mkCanvas(32, 32), x = c.getContext('2d');
    x.imageSmoothingEnabled = false; x.drawImage(canvas16, 0, 0, 32, 32);
    return (ICON_CACHE[key] = c.toDataURL());
  }
  function itemIcon(key) { return iconURL(itemTex(key), 'item_' + key); }
  function toolIcon(kind, tier) { return iconURL(toolTex(kind, tier), kind + tier); }

  /* ---------- sound ---------- */
  var actx = null, lastTick = 0;
  function ac() {
    if (!actx) { var A = global.AudioContext || global.webkitAudioContext; if (!A) return null; try { actx = new A(); } catch (e) { return null; } }
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function tone(f0, f1, dur, type, vol, delay) {
    if (G && G.muted) return;
    var c = ac(); if (!c) return;
    var t = c.currentTime + (delay || 0), o = c.createOscillator(), gn = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gn.gain.setValueAtTime(vol || 0.07, t); gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(gn); gn.connect(c.destination); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(dur, vol, freq, delay) {
    if (G && G.muted) return;
    var c = ac(); if (!c) return;
    var n = Math.max(1, (c.sampleRate * dur) | 0), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain(), t = c.currentTime + (delay || 0);
    f.type = 'lowpass'; f.frequency.value = freq || 1200; gn.gain.value = vol || 0.08;
    s.buffer = buf; s.connect(f); f.connect(gn); gn.connect(c.destination); s.start(t);
  }
  function sfx(name) {
    if (!G || G.muted) return;
    try {
      switch (name) {
        case 'tick': var now = performance.now(); if (now - lastTick < 140) return; lastTick = now; noise(0.05, 0.05, 900); tone(170, 120, 0.05, 'square', 0.025); break;
        case 'break': noise(0.14, 0.09, 700); tone(130, 70, 0.1, 'square', 0.04); break;
        case 'place': tone(240, 170, 0.07, 'triangle', 0.08); noise(0.04, 0.04, 600); break;
        case 'jump': tone(280, 520, 0.12, 'square', 0.035); break;
        case 'hurt': tone(220, 70, 0.3, 'sawtooth', 0.09); break;
        case 'hit': noise(0.08, 0.1, 1500); tone(140, 90, 0.08, 'square', 0.05); break;
        case 'pickup': tone(880, 1320, 0.08, 'sine', 0.05); break;
        case 'craft': tone(660, 660, 0.09, 'triangle', 0.08); tone(990, 990, 0.14, 'triangle', 0.08, 0.09); break;
        case 'ach': [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, f, 0.16, 'triangle', 0.08, i * 0.1); }); break;
        case 'chest': [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, f, 0.12, 'sine', 0.07, i * 0.07); }); break;
        case 'die': tone(400, 60, 0.6, 'sawtooth', 0.09); break;
        case 'groan': tone(95, 70, 0.35, 'sawtooth', 0.035); break;
        case 'eat': noise(0.07, 0.07, 1800); noise(0.07, 0.07, 1800, 0.1); break;
        case 'night': tone(330, 220, 0.5, 'triangle', 0.07); tone(247, 165, 0.7, 'triangle', 0.07, 0.35); break;
        case 'dawn': [392, 523, 659].forEach(function (f, i) { tone(f, f, 0.3, 'sine', 0.06, i * 0.18); }); break;
        case 'poof': noise(0.18, 0.06, 2200); break;
      }
    } catch (e) {}
  }

  /* ---------- world generation ---------- */
  function smoothNoise(rng, n) {
    var a = []; for (var i = 0; i < n + 2; i++) a.push(rng());
    return function (x) {
      var i0 = Math.floor(x), f = x - i0, t = (1 - Math.cos(f * Math.PI)) / 2;
      return a[i0] * (1 - t) + a[i0 + 1] * t;
    };
  }
  function generate(seed) {
    var rng = mulberry32(seed), world = new Uint8Array(W * H), surf = new Array(W), x, y, i;
    function idx(a, b) { return b * W + a; }
    var n1 = smoothNoise(rng, W / 40 + 4), n2 = smoothNoise(rng, W / 14 + 4), n3 = smoothNoise(rng, W / 5 + 4);
    var mid = W >> 1;
    for (x = 0; x < W; x++) {
      var h = 25 + (n1(x / 40) - 0.5) * 14 + (n2(x / 14) - 0.5) * 6 + (n3(x / 5) - 0.5) * 2;
      var d = Math.abs(x - mid), blend = clamp((d - 6) / 18, 0, 1); blend = blend * blend * (3 - 2 * blend);
      h = 24.5 * (1 - blend) + h * blend;
      surf[x] = clamp(Math.round(h), 17, 36);
    }
    for (x = 0; x < W; x++) {
      var s = surf[x], dirtD = 3 + ((rng() * 3) | 0), under = s > SEA - 1;
      for (y = s; y < H; y++) {
        var id;
        if (y >= H - 1) id = BEDROCK;
        else if (y >= H - 2) id = rng() < 0.5 ? BEDROCK : STONE;
        else if (y === s) id = under ? DIRT : GRASS;
        else if (y < s + dirtD) id = DIRT;
        else id = STONE;
        world[idx(x, y)] = id;
      }
      for (y = SEA; y < s; y++) world[idx(x, y)] = WATER;
    }
    function carve(cx, cy, r) {
      for (var yy = Math.floor(cy - r); yy <= Math.ceil(cy + r); yy++) for (var xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) {
        if (xx < 2 || xx >= W - 2 || yy < 0 || yy >= H - 3) continue;
        if (yy < surf[xx] + 4) continue;
        if ((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) > r * r) continue;
        var b = world[idx(xx, yy)]; if (b !== BEDROCK && b !== WATER) world[idx(xx, yy)] = AIR;
      }
    }
    for (i = 0; i < 95; i++) {
      var wx = 6 + rng() * (W - 12), wy = 0, ang = rng() * 6.283, len = 70 + rng() * 140;
      wx = Math.floor(wx); wy = surf[wx] + 8 + rng() * (H - surf[wx] - 16);
      for (var st = 0; st < len; st++) {
        ang += (rng() - 0.5) * 0.9; wx += Math.cos(ang) * 1.1; wy += Math.sin(ang) * 0.7;
        if (wy < surf[clamp(Math.round(wx), 0, W - 1)] + 5) { wy += 1; ang = Math.abs(ang); }
        if (wy > H - 6) { wy -= 1; ang = -Math.abs(ang); }
        carve(wx, wy, 1.1 + rng() * 1.1);
      }
    }
    for (i = 0; i < 26; i++) { var rx = 10 + rng() * (W - 20); carve(rx, surf[Math.floor(rx)] + 14 + rng() * 34, 3 + rng() * 2.5); }
    function vein(type, count, minDepth, maxY, size) {
      for (var k = 0; k < count; k++) {
        var vx = 3 + ((rng() * (W - 6)) | 0), vy = Math.floor(surf[vx] + minDepth + rng() * Math.max(1, (maxY - surf[vx] - minDepth)));
        if (vy >= H - 2) continue;
        var n = size + ((rng() * 3) | 0);
        for (var j = 0; j < n; j++) {
          if (vx > 1 && vx < W - 1 && vy > 0 && vy < H - 2 && world[idx(vx, vy)] === STONE) world[idx(vx, vy)] = type;
          vx += ((rng() * 3) | 0) - 1; vy += ((rng() * 3) | 0) - 1;
        }
      }
    }
    vein(COAL, 300, 3, H - 4, 6);
    vein(IRON, 190, 9, H - 4, 4);
    vein(GOLD, 95, 20, H - 3, 3);
    vein(DIAMOND, 60, 26, H - 3, 3);
    var tx = 5;
    while (tx < W - 5) {
      var sx = surf[tx];
      if (Math.abs(tx - mid) > 2 && sx < SEA && world[idx(tx, sx)] === GRASS && world[idx(tx, sx - 1)] === AIR) {
        var th = 4 + ((rng() * 2) | 0), top = sx - th;
        for (y = sx - 1; y >= top; y--) world[idx(tx, y)] = WOOD;
        for (var ly = top - 2; ly <= top + 1; ly++) {
          var half = (ly === top - 2) ? 1 : 2;
          for (var lx = tx - half; lx <= tx + half; lx++) if (lx >= 0 && lx < W && ly >= 0 && world[idx(lx, ly)] === AIR) world[idx(lx, ly)] = LEAVES;
        }
        tx += 4 + ((rng() * 6) | 0);
      } else tx += 1 + ((rng() * 3) | 0);
    }
    for (y = 0; y < H; y++) { world[idx(0, y)] = BEDROCK; world[idx(W - 1, y)] = BEDROCK; }
    return { world: world, surf: surf };
  }

  /* ---------- game state ---------- */
  var G = null;
  var UI = null;
  var raf = 0;
  var opts = {};
  var keys = {};
  var built = false;

  function newGame(seed) {
    var gen = generate(seed);
    var spawnX = (W >> 1) + 0.5;
    var g = {
      seed: seed, world: gen.world, base: new Uint8Array(gen.world), surf: gen.surf,
      inv: {}, pick: 0, sword: 0, sel: 0, flags: {}, stats: { broken: 0, placed: 0, kills: 0, nights: 0, deepest: 0 }, goals: {},
      t: 0.02, day: 1, muted: false, helpSeen: false,
      spawn: { x: spawnX, y: gen.surf[W >> 1] },
      player: { x: spawnX, y: gen.surf[W >> 1], vx: 0, vy: 0, w: 0.7, h: 1.8, face: 1, onGround: false, hp: 10, inv: 0, lastHurt: -99, swing: 0, regen: 0, anim: 0, inWater: false },
      mobs: [], particles: [], floats: [], mining: null, camX: 0, camY: 0, time: 0, mobTimer: 2, caveTimer: 5,
      nightPhase: 0, nightDied: false, wasNight: false, dirty: false, lastSave: 0, paused: false, atkCd: 0, placeCd: 0, hurtFlash: 0, goalTimer: 0,
      touchMode: 'mine', stars: [], mobSeq: 1
    };
    g.camX = g.player.x - 12; g.camY = g.player.y - 8;
    return g;
  }

  function saveKey() { return SAVE_PREFIX + (opts.saveKey || 'guest_0'); }

  function serialize() {
    var edits = [], i, n = G.world.length;
    for (i = 0; i < n; i++) if (G.world[i] !== G.base[i]) { edits.push(i, G.world[i]); }
    var p = G.player;
    return {
      v: 1, seed: G.seed, edits: edits, inv: G.inv, pick: G.pick, sword: G.sword, sel: G.sel, flags: G.flags, stats: G.stats, goals: G.goals,
      t: G.t, day: G.day, muted: G.muted, helpSeen: G.helpSeen, px: p.x, py: p.y, hp: p.hp, ts: Date.now()
    };
  }
  // src: 'manual' (Save button / P / Ctrl+S) shows a "Saved" toast; 'auto' flashes the little 💾; anything else (pagehide, exit…) is silent.
  function saveNow(src) {
    if (!G) return false;
    var ok = true;
    if (MP && MP.role === 'client') { try { saveBackpack(); G.dirty = false; G.lastSave = performance.now(); } catch (e) { ok = false; } }
    else try { localStorage.setItem(saveKey(), JSON.stringify(serialize())); G.dirty = false; G.lastSave = performance.now(); } catch (e) { ok = false; }
    if (opts.onProgress) { try { opts.onProgress(progressSummary()); } catch (e) {} }
    if (UI && UI.saveBtn) {
      if (src === 'manual') {
        if (ok) toast('💾', MP && MP.role === 'client' ? 'Saved your backpack ✓' : 'Saved ✓', '', 'bq-save', 1500); else toast('⚠️', 'Couldn’t save', 'Browser storage is full or blocked.', 'bq-warn');
        flashSave();
      } else if (src === 'auto' && ok) flashSave();
    }
    return ok;
  }
  function flashSave() {
    var b = UI && UI.saveBtn; if (!b) return;
    b.classList.remove('bq-saving'); void b.offsetWidth; b.classList.add('bq-saving');
    clearTimeout(UI.saveFlashT); UI.saveFlashT = setTimeout(function () { if (b) b.classList.remove('bq-saving'); }, 900);
  }
  /* ---------- world export / import (JSON file) ---------- */
  function chestStore() { try { return JSON.parse(localStorage.getItem(saveKey() + '_c') || '{}') || {}; } catch (e) { return {}; } }
  function exportWorld() {
    var data = serialize(); data.app = 'BlockQuest'; data.chests = chestStore();
    return JSON.stringify(data);
  }
  function validateWorld(d) {
    if (!d || typeof d !== 'object' || d.v !== 1 || typeof d.seed !== 'number' || !isFinite(d.seed) || !Array.isArray(d.edits) || d.edits.length % 2) return null;
    var n = W * H, i, e = d.edits;
    for (i = 0; i < e.length; i += 2) { if (!Number.isInteger(e[i]) || e[i] < 0 || e[i] >= n || !Number.isInteger(e[i + 1]) || (e[i + 1] !== AIR && !BLOCKS[e[i + 1]])) return null; }
    var inv = {}; if (d.inv && typeof d.inv === 'object') Object.keys(d.inv).forEach(function (k) { var v = d.inv[k]; if (ITEM_NAME[k] && Number.isFinite(v) && v > 0) inv[k] = Math.min(99999, Math.floor(v)); });
    var goals = {}; if (d.goals && typeof d.goals === 'object') GOALS.forEach(function (g) { if (d.goals[g.id]) goals[g.id] = d.goals[g.id]; });
    var num = function (v, lo, hi, def) { return Number.isFinite(v) ? clamp(v, lo, hi) : def; };
    var chests = {}; if (d.chests && typeof d.chests === 'object') Object.keys(d.chests).forEach(function (k) { if (/^\d+,\d+$/.test(k) && d.chests[k] && typeof d.chests[k] === 'object') chests[k] = d.chests[k]; });
    return { clean: {
      v: 1, seed: d.seed, edits: e.slice(), inv: inv, pick: clamp(d.pick | 0, 0, PICK_SPEED.length - 1), sword: clamp(d.sword | 0, 0, SWORD_DMG.length - 1), sel: clamp(d.sel | 0, 0, 8),
      flags: d.flags && typeof d.flags === 'object' ? d.flags : {}, stats: d.stats && typeof d.stats === 'object' ? d.stats : {}, goals: goals,
      t: num(d.t, 0, 1, 0.02), day: clamp(d.day | 0, 1, 99999), muted: !!d.muted, helpSeen: true,
      px: num(d.px, 2, W - 2, W / 2), py: num(d.py, 2, H - 2, 20), hp: clamp(d.hp | 0, 1, 10), ts: Date.now()
    }, chests: chests };
  }
  function applyWorld(v) {
    try { localStorage.setItem(saveKey(), JSON.stringify(v.clean)); localStorage.setItem(saveKey() + '_c', JSON.stringify(v.chests)); } catch (e) { toast('⚠️', 'Couldn’t load that world', 'Browser storage is full or blocked.', 'bq-warn'); return false; }
    G = loadGame(); G.helpSeen = true; closePanel(); UI.hbSig = ''; UI.craftSig = ''; UI.goalSig = '';
    if (UI.muteBtn) UI.muteBtn.textContent = G.muted ? '🔇' : '🔊';
    G.camX = G.player.x - 12; G.camY = G.player.y - 8; G.warned1 = !!(global.PlayClock && PlayClock.left() <= PlayClock.WARN_AT);
    toast('📂', 'World loaded ✓', ''); saveNow(); return true;
  }
  function progressSummary() { return { goals: Object.keys(G.goals).length, total: GOALS.length }; }
  function loadGame() {
    var raw = null, d = null;
    try { raw = localStorage.getItem(saveKey()); if (raw) d = JSON.parse(raw); } catch (e) { d = null; }
    if (!d || d.v !== 1 || typeof d.seed !== 'number' || !Array.isArray(d.edits)) return newGame((Math.random() * 1e9) | 0);
    var g = newGame(d.seed);
    for (var i = 0; i + 1 < d.edits.length; i += 2) { var ix = d.edits[i]; if (ix >= 0 && ix < g.world.length) g.world[ix] = d.edits[i + 1]; }
    g.inv = d.inv || {}; g.pick = d.pick | 0; g.sword = d.sword | 0; g.sel = clamp(d.sel | 0, 0, 8);
    g.flags = d.flags || {}; g.stats = Object.assign(g.stats, d.stats || {}); g.goals = d.goals || {};
    g.t = typeof d.t === 'number' ? d.t : 0.02; g.day = d.day || 1; g.muted = !!d.muted; g.helpSeen = !!d.helpSeen;
    if (typeof d.px === 'number' && typeof d.py === 'number') {
      g.player.x = clamp(d.px, 2, W - 2); g.player.y = clamp(d.py, 2, H - 2);
      // make sure we aren't stuck inside blocks after loading
      var guard = 0; while (collides(g, g.player) && guard++ < 80) g.player.y -= 1;
    }
    g.player.hp = typeof d.hp === 'number' ? clamp(d.hp | 0, 1, 10) : 10;
    g.camX = g.player.x - 12; g.camY = g.player.y - 8;
    return g;
  }

  /* ---------- world access ---------- */
  function getB(g, x, y) { if (x < 0 || x >= W || y < 0) return x < 0 || x >= W ? BEDROCK : AIR; if (y >= H) return BEDROCK; return g.world[y * W + x]; }
  function isSolid(g, x, y) { var b = getB(g, x, y); return b !== AIR && BLOCKS[b] && BLOCKS[b].solid; }
  function setB(g, x, y, id) { if (x < 0 || x >= W || y < 0 || y >= H) return; g.world[y * W + x] = id; g.dirty = true; if (MP && MP.role === 'host' && g === G) MP.outEdits.push(y * W + x, id); }
  function collides(g, e) {
    var x0 = Math.floor(e.x - e.w / 2 + 0.0001), x1 = Math.floor(e.x + e.w / 2 - 0.0001), y0 = Math.floor(e.y - e.h + 0.0001), y1 = Math.floor(e.y - 0.0001);
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) if (isSolid(g, xx, yy)) return true;
    return false;
  }
  function inWater(g, e) { return getB(g, Math.floor(e.x), Math.floor(e.y - e.h * 0.5)) === WATER; }
  function moveEntity(g, e, dt) {
    e.hitWall = false;
    e.x += e.vx * dt;
    if (collides(g, e)) {
      var dir = e.vx > 0 ? 1 : -1;
      if (dir > 0) e.x = Math.floor(e.x + e.w / 2) - e.w / 2 - 0.001; else e.x = Math.floor(e.x - e.w / 2) + 1 + e.w / 2 + 0.001;
      e.vx = 0; e.hitWall = true;
    }
    e.onGround = false;
    e.y += e.vy * dt;
    if (collides(g, e)) {
      if (e.vy > 0) { e.y = Math.floor(e.y); e.onGround = true; } else { e.y = Math.floor(e.y - e.h) + 1 + e.h + 0.001; }
      e.vy = 0;
    }
    if (e.x < 1 + e.w / 2) e.x = 1 + e.w / 2;
    if (e.x > W - 1 - e.w / 2) e.x = W - 1 - e.w / 2;
  }

  /* ---------- inventory ---------- */
  function addItem(key, n) {
    n = n == null ? 1 : n;
    G.inv[key] = (G.inv[key] || 0) + n;
    G.dirty = true;
    var fl = { wood: 'got_wood', coal: 'got_coal', iron: 'got_iron', gold: 'got_gold', diamond: 'got_diamond' }[key];
    if (fl) G.flags[fl] = 1;
    UI.hbSig = '';
  }
  function takeItem(key, n) { if ((G.inv[key] || 0) < n) return false; G.inv[key] -= n; if (G.inv[key] <= 0) delete G.inv[key]; G.dirty = true; UI.hbSig = ''; return true; }
  function have(key) { return G.inv[key] || 0; }
  function floatText(x, y, text, color) { G.floats.push({ x: x, y: y, text: text, color: color || '#fff', life: 1.1, max: 1.1 }); }

  /* ---------- particles ---------- */
  function burst(x, y, color, n, speed, grav) {
    for (var i = 0; i < n && G.particles.length < 320; i++) {
      var a = Math.random() * 6.283, s = (0.4 + Math.random()) * (speed || 3);
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 0.5 + Math.random() * 0.5, max: 1, color: color, size: 0.1 + Math.random() * 0.12, g: grav == null ? 14 : grav });
    }
  }
  function blockColor(id) {
    var t = tex(id), c = t.getContext('2d').getImageData(((Math.random() * 16) | 0), ((Math.random() * 16) | 0), 1, 1).data;
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }

  /* ---------- goals ---------- */
  function isTouchUI() { return !!(UI && UI.root && UI.root.classList.contains('bq-is-touch')); }
  function toast(icon, title, desc, cls, ms) {
    if (!UI || !UI.toasts) return;
    var touch = isTouchUI();
    // never stack duplicates: replace an identical message that is still showing
    for (var k = UI.toasts.children.length - 1; k >= 0; k--) { var o = UI.toasts.children[k]; if (o.getAttribute('data-k') === title) UI.toasts.removeChild(o); }
    var t = el('div', 'bq-toast ' + (cls || ''), (icon ? '<span class="bq-toast-i">' + icon + '</span>' : '') + '<span class="bq-toast-t"><b>' + title + '</b>' + (desc ? '<small>' + desc + '</small>' : '') + '</span>');
    t.setAttribute('data-k', title);
    UI.toasts.appendChild(t);
    while (UI.toasts.children.length > (touch ? 2 : 4)) UI.toasts.removeChild(UI.toasts.firstChild);
    var life = ms || (touch ? (cls === 'bq-goal' ? 3400 : 1900) : (cls === 'bq-goal' ? 4600 : 2600));
    setTimeout(function () { t.classList.add('bq-out'); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 400); }, life);
  }
  // Big announcements (night, sunrise, 1-minute warning). On touch they use the compact toast strip so they never cover the play area.
  function notify(text, ms) {
    if (isTouchUI()) { toast('', text, '', 'bq-note', ms); return; }
    UI.banner.textContent = text; UI.banner.classList.add('show');
    setTimeout(function () { UI.banner.classList.remove('show'); }, ms);
  }
  function rewardLabel(r) { return Object.keys(r).map(function (k) { return r[k] + '× ' + ITEM_NAME[k]; }).join(', '); }
  function spawnChest(goal) {
    var p = G.player, px = Math.floor(p.x), py = Math.floor(p.y - 0.5), best = null, bd = 1e9;
    for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) {
      var x = px + dx, y = py + dy;
      if (getB(G, x, y) === AIR && isSolid(G, x, y + 1) && !(dx === 0 && dy === 0 && false)) {
        var d = Math.abs(dx) * 1.2 + Math.abs(dy);
        if (dx === 0 && dy === 0) d += 2;
        if (d < bd) { bd = d; best = [x, y]; }
      }
    }
    if (!best) best = [px, py];
    setB(G, best[0], best[1], CHEST);
    G.chests = G.chests || {}; G.chests[best[0] + ',' + best[1]] = goal.reward;
    burst(best[0] + 0.5, best[1] + 0.5, '#ffe36a', 24, 5, 4);
    try { var all = JSON.parse(localStorage.getItem(saveKey() + '_c') || '{}'); all[best[0] + ',' + best[1]] = goal.reward; localStorage.setItem(saveKey() + '_c', JSON.stringify(all)); } catch (e) {}
  }
  function unlockGoal(goal) {
    G.goals[goal.id] = Date.now();
    sfx('ach');
    if (MP && MP.role === 'client') {
      toast(goal.icon, 'Goal complete: ' + goal.title + '!', 'Treasure went into your backpack! 🎁 +1 ⭐', 'bq-goal');
      Object.keys(goal.reward).forEach(function (k) { addItem(k, goal.reward[k]); });
    } else {
      toast(goal.icon, 'Goal complete: ' + goal.title + '!', 'A treasure chest appeared nearby! 🎁 +1 ⭐', 'bq-goal');
      spawnChest(goal);
    }
    if (opts.onStars) { try { opts.onStars(1); } catch (e) {} }
    UI.goalSig = '';
    saveNow();
  }
  function checkGoals() {
    GOALS.forEach(function (goal) { if (!G.goals[goal.id] && goal.test(G)) unlockGoal(goal); });
  }
  function openChest(x, y) {
    if (MP && MP.role === 'client') { if (G.placeCd <= 0) { toast('🎁', 'That’s ' + MP.hostName + '’s treasure!', 'Finish goals to earn your own.', 'bq-warn'); G.placeCd = 0.8; } return; }
    var key = x + ',' + y, loot = (G.chests && G.chests[key]);
    if (!loot) { try { var all = JSON.parse(localStorage.getItem(saveKey() + '_c') || '{}'); loot = all[key]; } catch (e) {} }
    if (!loot) loot = { apple: 2, torch: 2, planks: 4 };
    setB(G, x, y, AIR);
    if (G.chests) delete G.chests[key];
    try { var all2 = JSON.parse(localStorage.getItem(saveKey() + '_c') || '{}'); delete all2[key]; localStorage.setItem(saveKey() + '_c', JSON.stringify(all2)); } catch (e) {}
    Object.keys(loot).forEach(function (k, i) { addItem(k, loot[k]); floatText(x + 0.5, y - i * 0.5, '+' + loot[k] + ' ' + ITEM_NAME[k], '#ffe36a'); });
    sfx('chest');
    burst(x + 0.5, y + 0.5, '#ffe36a', 30, 6, 6);
    toast('🎁', 'Treasure!', rewardLabel(loot));
  }

  /* ---------- crafting ---------- */
  function canCraft(r) {
    if (r.tool && (r.tool === 'pick' ? G.pick : G.sword) >= r.tier) return false;
    return Object.keys(r.cost).every(function (k) { return have(k) >= r.cost[k]; });
  }
  function craft(id) {
    var r = RECIPES.filter(function (x) { return x.id === id; })[0];
    if (!r || !canCraft(r)) { sfx('hurt'); return false; }
    Object.keys(r.cost).forEach(function (k) { takeItem(k, r.cost[k]); });
    if (r.tool === 'pick') G.pick = Math.max(G.pick, r.tier);
    else if (r.tool === 'sword') G.sword = Math.max(G.sword, r.tier);
    else Object.keys(r.out).forEach(function (k) { addItem(k, r.out[k]); });
    if (r.id === 'torch') G.flags.made_torch = 1;
    G.dirty = true;
    sfx('craft');
    toast(r.tool ? (r.tool === 'pick' ? '⛏️' : '⚔️') : '🔨', 'Crafted ' + r.name + '!', '');
    UI.craftSig = '';
    checkGoals();
    return true;
  }

  /* ---------- actions: mining / placing / attacking ---------- */
  function playerCenter() { return { x: G.player.x, y: G.player.y - 0.9 }; }
  function inReach(tx, ty) { var c = playerCenter(), dx = tx + 0.5 - c.x, dy = ty + 0.5 - c.y; return Math.sqrt(dx * dx + dy * dy) <= REACH; }
  function mobAt(wx, wy, pad) {
    pad = pad || 0.25;
    for (var i = G.mobs.length - 1; i >= 0; i--) {
      var m = G.mobs[i];
      if (wx >= m.x - m.w / 2 - pad && wx <= m.x + m.w / 2 + pad && wy >= m.y - m.h - pad && wy <= m.y + pad) return m;
    }
    return null;
  }
  function mobNear(face, range) {
    var best = null, bd = 1e9;
    G.mobs.forEach(function (m) {
      var dx = m.x - G.player.x, dy = (m.y - m.h / 2) - (G.player.y - 0.9);
      if (dx * face < -0.4) return;
      var d = Math.sqrt(dx * dx + dy * dy); if (d < range && d < bd) { bd = d; best = m; }
    });
    return best;
  }
  function attack(m) {
    if (G.atkCd > 0) return;
    G.atkCd = 0.38; G.player.swing = 0.25;
    var dmg = SWORD_DMG[G.sword];
    var dir = m.x >= G.player.x ? 1 : -1;
    G.player.face = dir;
    sfx('hit');
    burst(m.x, m.y - m.h / 2, m.type === 'slime' ? '#7be36a' : '#b5d96a', 8, 4);
    floatText(m.x, m.y - m.h - 0.2, '-' + dmg, '#ff7777');
    m.hurtT = 0.3;
    if (MP && MP.role === 'client') { m.hp = Math.max(0, m.hp - dmg); mpSend({ t: 'hit', id: m.id, d: dmg }); return; } // the host decides
    m.hp -= dmg;
    m.vx = dir * 6; m.vy = -5;
    if (m.hp <= 0) killMob(m);
  }
  function killMob(m) {
    var i = G.mobs.indexOf(m); if (i >= 0) G.mobs.splice(i, 1);
    if (MP && MP.role === 'host') mpBroadcast({ t: 'k', id: m.id, by: 0, x: r2(m.x), y: r2(m.y), ty: m.type === 'slime' ? 1 : 0 });
    rewardKill(m);
  }
  function rewardKill(m) {
    G.stats.kills++; G.dirty = true;
    burst(m.x, m.y - m.h / 2, m.type === 'slime' ? '#7be36a' : '#6fbf55', 18, 5);
    sfx('poof');
    var r = Math.random();
    if (r < 0.45) { addItem('apple', 1); floatText(m.x, m.y - 1, '+1 Apple', '#ff8a8a'); }
    else if (r < 0.75) { addItem('stick', 1 + ((Math.random() * 2) | 0)); floatText(m.x, m.y - 1, '+Sticks', '#e8c590'); }
    else if (r < 0.9) { addItem('coal', 1); floatText(m.x, m.y - 1, '+1 Coal', '#ccc'); }
    checkGoals();
  }
  function hurtPlayer(n, fromX) {
    var p = G.player;
    if (p.inv > 0 || G.paused) return;
    p.hp -= n; p.inv = 1.1; p.lastHurt = G.time; G.hurtFlash = 0.35;
    p.vx = (p.x < fromX ? -1 : 1) * 6; p.vy = -6;
    sfx('hurt');
    burst(p.x, p.y - 1, '#ff4d4d', 10, 4);
    if (p.hp <= 0) die();
  }
  function die() {
    var p = G.player;
    sfx('die');
    burst(p.x, p.y - 1, '#ffffff', 26, 6);
    p.hp = 10; p.x = G.spawn.x; p.y = G.spawn.y; p.vx = 0; p.vy = 0; p.inv = 2;
    var guard = 0; while (collides(G, p) && guard++ < 80) p.y -= 1;
    if (!MP) G.mobs.length = 0;
    G.nightDied = true; G.mining = null;
    toast('😵', 'Oops! You woke up at home.', 'Don’t worry — you kept all your stuff!', 'bq-warn');
    G.camX = p.x - 12; G.camY = p.y - 8;
    saveNow();
  }
  function miningSpeed() { return PICK_SPEED[G.pick]; }

  function doMine(tx, ty, dt) {
    var b = getB(G, tx, ty), def = BLOCKS[b];
    if (!def || b === AIR || def.liquid) { G.mining = null; return; }
    if (!inReach(tx, ty)) { G.mining = null; return; }
    if (def.unbreakable) { if (!G.mining || G.mining.warn !== 'bed') { toast('🧱', 'Bedrock is unbreakable!', ''); } G.mining = { x: tx, y: ty, p: 0, need: 99, warn: 'bed' }; return; }
    if (def.chest) { openChest(tx, ty); G.mining = null; return; }
    if (def.tier > G.pick) {
      if (!G.mining || G.mining.x !== tx || G.mining.y !== ty || G.mining.warn !== 'tier') {
        var need = def.tier;
        toast('🔒', 'You need a ' + TIER_NAME[need] + ' pickaxe (or better)!', def.name + ' is too hard to dig.', 'bq-warn');
        sfx('hurt');
      }
      G.mining = { x: tx, y: ty, p: 0, need: 99, warn: 'tier' };
      G.player.swing = 0.2;
      return;
    }
    if (!G.mining || G.mining.x !== tx || G.mining.y !== ty || G.mining.warn) G.mining = { x: tx, y: ty, p: 0, need: def.hard };
    G.mining.p += dt * miningSpeed();
    G.player.swing = 0.2;
    if ((G.mining.tickT = (G.mining.tickT || 0) - dt) <= 0) { sfx('tick'); G.mining.tickT = 0.16; burst(tx + 0.5, ty + 0.5, blockColor(b), 1, 2); }
    if (G.mining.p >= G.mining.need) breakBlock(tx, ty);
  }
  function breakBlock(tx, ty) {
    var b = getB(G, tx, ty), def = BLOCKS[b];
    setB(G, tx, ty, AIR); G.mining = null; G.stats.broken++;
    if (MP && MP.role === 'client') mpSend({ t: 'brk', x: tx, y: ty });
    sfx('break');
    burst(tx + 0.5, ty + 0.5, blockColor(b), def.ore ? 16 : 10, 4);
    if (def.ore) burst(tx + 0.5, ty + 0.5, '#ffffff', 6, 3, 2);
    var drop = def.drop;
    if (b === LEAVES) { var r = Math.random(); drop = r < 0.55 ? 'leaves' : r < 0.8 ? 'stick' : r < 0.9 ? 'apple' : null; }
    if (drop) { addItem(drop, 1); sfx('pickup'); floatText(tx + 0.5, ty, '+1 ' + ITEM_NAME[drop], def.ore ? '#7ff6ff' : '#fff'); }
    // a torch on top of a broken block would float — pop it
    var above = getB(G, tx, ty - 1);
    if (above === TORCH && !isSolid(G, tx - 1, ty - 1) && !isSolid(G, tx + 1, ty - 1)) { setB(G, tx, ty - 1, AIR); addItem('torch', 1); }
    checkGoals();
  }
  function placeBlock(tx, ty) {
    var key = HOTBAR[G.sel];
    if (key === 'apple') { eat(); return true; }
    if (!have(key)) { if (G.placeCd <= 0) { toast('🎒', 'You have no ' + ITEM_NAME[key] + '!', 'Mine or craft some first.', 'bq-warn'); G.placeCd = 0.6; } return false; }
    var cur = getB(G, tx, ty);
    if (cur !== AIR && cur !== WATER) return false;
    if (!inReach(tx, ty)) return false;
    var p = G.player;
    var id = ITEM_BLOCK[key];
    if (BLOCKS[id].solid) {
      var box = { x: p.x, y: p.y, w: p.w, h: p.h };
      if (tx + 1 > box.x - box.w / 2 && tx < box.x + box.w / 2 && ty + 1 > box.y - box.h && ty < box.y) return false;
    }
    var sup = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { var nb = getB(G, tx + d[0], ty + d[1]); return nb !== AIR && nb !== WATER && !BLOCKS[nb].chest; });
    if (!sup) return false;
    setB(G, tx, ty, id); takeItem(key, 1); G.stats.placed++;
    if (MP && MP.role === 'client') mpSend({ t: 'plc', x: tx, y: ty, id: id });
    sfx('place'); p.swing = 0.2;
    checkGoals();
    return true;
  }
  function eat() {
    if (!have('apple')) { if (G.placeCd <= 0) { toast('🍎', 'No apples yet!', 'Monsters and leaves sometimes drop them.', 'bq-warn'); G.placeCd = 0.6; } return; }
    if (G.player.hp >= 10) { if (G.placeCd <= 0) { toast('😋', 'You’re already full of hearts!', ''); G.placeCd = 0.6; } return; }
    takeItem('apple', 1); G.player.hp = Math.min(10, G.player.hp + 3); sfx('eat'); floatText(G.player.x, G.player.y - 2, '+3 ❤', '#ff6b7a'); G.placeCd = 0.4;
  }

  /* ---------- input ---------- */
  var ptr = { down: false, x: 0, y: 0, mode: 'mine', has: false };
  var jumpLatch = false;
  var inputMode = 'none'; // 'key' while the keyboard was used last (shows the target cursor); 'ptr' for mouse/touch
  var kbPlaceEdge = false; // E/K/Z was just pressed (eat apples once per press)
  function digHeld() { return !!(keys.f || keys.j || keys.x); }
  function placeHeld() { return !!(keys.e || keys.k || keys.z); }
  function upHeld() { return !!(keys.w || keys.ArrowUp); }
  function downHeld() { return !!(keys.s || keys.ArrowDown); }
  function aimHeld() { return digHeld() || placeHeld(); }
  var btn = { left: false, right: false, jump: false, act: false, down: false };
  var stk = { dx: 0, jump: false }; // joystick output (KidsStick) mapped to Block Quest controls
  var stickCtl = null;
  var STICK_JUMP = 0.55, STICK_DOWN = 0.55, STICK_WALK_DEAD = 0.2;
  function onStick(s) {
    var was = stk.jump;
    if (s.active) inputMode = 'ptr';
    if (!s.active || s.mag <= 0) { stk.dx = 0; stk.jump = false; btn.down = false; return; }
    var ax = Math.abs(s.rx);
    stk.dx = ax < STICK_WALK_DEAD ? 0 : (s.rx > 0 ? 1 : -1) * clamp(0.4 + (ax - STICK_WALK_DEAD) / 0.5 * 0.6, 0.4, 1);
    stk.jump = s.ry < -STICK_JUMP;
    if (stk.jump && !was) jumpLatch = true;
    btn.down = s.ry > STICK_DOWN && s.ry > ax * 0.8;
  }
  function attachStick(root) {
    if (!global.KidsStick || !KidsStick.isTouch()) return;
    stickCtl = KidsStick.attach({
      root: root, onChange: onStick,
      getRadius: function () { var vv = global.visualViewport; var m = Math.min((vv && vv.width) || global.innerWidth, (vv && vv.height) || global.innerHeight); return clamp(Math.round(m * 0.13), 42, 60); },
      getIdle: function (rr) {
        var s = UI && UI.touch && UI.touch.querySelector('.bq-stickslot');
        if (s && s.getClientRects().length) { var b = s.getBoundingClientRect(); return { x: b.left - rr.left + b.width / 2, y: b.top - rr.top + b.height / 2 }; }
        return { x: 90, y: rr.height - 150 };
      },
      getZone: function (rr) {
        var hb = UI && UI.hotbar && UI.hotbar.getBoundingClientRect();
        var land = rr.width > rr.height;
        var r = rr.width * (land ? 0.4 : 0.48), b = rr.height - 4;
        if (hb && hb.width) { if (land) r = Math.min(r, hb.left - rr.left - 4); else b = hb.top - rr.top - 4; }
        return { l: 0, t: rr.height * 0.38, r: r, b: b };
      }
    });
  }

  function aimTile() {
    var T = UI.T;
    return { x: Math.floor(G.camX + ptr.x / T), y: Math.floor(G.camY + ptr.y / T), wx: G.camX + ptr.x / T, wy: G.camY + ptr.y / T };
  }
  function frontTarget(mode) {
    var p = G.player, face = p.face, fy = Math.floor(p.y - 0.05);
    var tx = Math.floor(p.x + face * (p.w / 2 + 0.45));
    if (mode === 'down') return { x: Math.floor(p.x), y: Math.floor(p.y + 0.15) };
    if (mode === 'place') {
      var c = [[tx, fy], [tx, fy - 1], [tx + face, fy], [tx, fy + 1]];
      for (var i = 0; i < c.length; i++) { var b = getB(G, c[i][0], c[i][1]); if (b === AIR || b === WATER) { var sup = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { var nb = getB(G, c[i][0] + d[0], c[i][1] + d[1]); return nb !== AIR && nb !== WATER; }); if (sup) return { x: c[i][0], y: c[i][1] }; } }
      return { x: tx, y: fy };
    }
    var list = [[tx, fy - 1], [tx, fy], [tx + face, fy - 1], [tx + face, fy]];
    for (var j = 0; j < list.length; j++) { var bb = getB(G, list[j][0], list[j][1]); if (bb !== AIR && bb !== WATER) return { x: list[j][0], y: list[j][1] }; }
    return { x: tx, y: fy };
  }

  // Keyboard aiming: front (default), up (hold ↑/W with the dig/place key) or down (hold ↓/S).
  function keyAim() { return aimHeld() && upHeld() ? 'up' : downHeld() ? 'down' : 'front'; }
  function keyDigTarget(aim) {
    var p = G.player;
    if (aim === 'up') return { x: Math.floor(p.x), y: Math.floor(p.y - p.h) - 1 };
    if (aim === 'down') return frontTarget('down');
    // keyboard digging goes feet-level first, then head-level, so you tunnel straight ahead instead of climbing the leftover step
    var face = p.face, fy = Math.floor(p.y - 0.05), tx = Math.floor(p.x + face * (p.w / 2 + 0.45));
    var list = [[tx, fy], [tx, fy - 1], [tx + face, fy], [tx + face, fy - 1]];
    for (var j = 0; j < list.length; j++) { var bb = getB(G, list[j][0], list[j][1]); if (bb !== AIR && bb !== WATER) return { x: list[j][0], y: list[j][1] }; }
    return { x: tx, y: fy };
  }
  function keyPlaceTarget(aim) {
    var p = G.player;
    if (aim === 'up') return { x: Math.floor(p.x), y: Math.floor(p.y - p.h) - 1 };
    if (aim === 'down' || (!p.onGround && keys.space)) return { x: Math.floor(p.x), y: Math.floor(p.y - 0.01) + 1 }; // below your feet (jump + place = pillar up)
    return frontTarget('place');
  }

  function updateActions(dt) {
    var p = G.player;
    if (G.atkCd > 0) G.atkCd -= dt;
    if (G.placeCd > 0) G.placeCd -= dt;
    var mining = false;
    if (ptr.down && ptr.has) {
      var a = aimTile();
      var m = mobAt(a.wx, a.wy, 0.3);
      if (ptr.mode === 'mine') {
        if (m && Math.abs(m.x - p.x) < REACH) { attack(m); G.mining = null; mining = true; }
        else { doMine(a.x, a.y, dt); mining = true; if (a.wx > p.x + 0.2) p.face = 1; else if (a.wx < p.x - 0.2) p.face = -1; }
      } else {
        if (G.placeCd <= 0) { if (placeBlock(a.x, a.y)) G.placeCd = 0.17; else if (HOTBAR[G.sel] !== 'apple') G.placeCd = 0.08; }
        if (a.wx > p.x + 0.2) p.face = 1; else if (a.wx < p.x - 0.2) p.face = -1;
        mining = true;
      }
    }
    if (btn.act || btn.down) {
      var mode = G.touchMode === 'place' && !btn.down ? 'place' : (btn.down ? 'down' : 'mine');
      var mob = mode === 'mine' ? mobNear(p.face, 2.4) : null;
      if (mob) { attack(mob); G.mining = null; }
      else {
        var t = frontTarget(mode);
        if (mode === 'place') { if (G.placeCd <= 0) { if (placeBlock(t.x, t.y)) G.placeCd = 0.2; else G.placeCd = 0.1; } }
        else doMine(t.x, t.y, dt);
      }
      mining = true;
    }
    if (digHeld() || placeHeld()) {
      var aim = keyAim();
      if (digHeld()) {
        var kmob = aim === 'front' ? mobNear(p.face, 2.4) : null;
        if (kmob) { attack(kmob); G.mining = null; }
        else { var kt = keyDigTarget(aim); doMine(kt.x, kt.y, dt); }
        mining = true;
      }
      if (placeHeld() && G.placeCd <= 0) {
        if (HOTBAR[G.sel] === 'apple') { if (kbPlaceEdge) { kbPlaceEdge = false; eat(); } }
        else { var pt = keyPlaceTarget(aim); var done = placeBlock(pt.x, pt.y); if (done) G.placeCd = 0.2; else if (G.placeCd <= 0) G.placeCd = 0.1; }
      }
    }
    if (!placeHeld()) kbPlaceEdge = false;
    if (!mining) G.mining = null;
  }

  var KEY_HELD = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'a', 'd', 'w', 's', 'f', 'j', 'x', 'e', 'k', 'z'];
  function onKeyDown(e) {
    if (!G || !UI || !UI.root || !UI.root.getClientRects().length) return;
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    var k = e.key, kl = k.length === 1 ? k.toLowerCase() : k;
    // Ctrl/Cmd+S saves the world (and never opens the browser's "Save page" dialog)
    if ((e.ctrlKey || e.metaKey) && !e.altKey && kl === 's') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) saveNow('manual'); return; }
    if (lockShown()) return;
    if (UI.panel === 'mp' && !MP && mpUI.view === 'join' && (/^[1-9]$/.test(k) || k === 'Backspace' || k === 'Enter')) {
      e.preventDefault();
      if (k === 'Enter') mpJoin(mpUI.code); else { mpUI.code = k === 'Backspace' ? (mpUI.code || '').slice(0, -1) : ((mpUI.code || '') + k).slice(0, CODE_LEN); var mi = UI.panelWrap.querySelector('.bq-mp-in'); if (mi) mi.value = mpUI.code; }
      return;
    }
    if (kl === 'Escape') { if (UI.panel) closePanel(); else if (UI.help && UI.help.classList.contains('show')) closeHelp(); e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (kl === 'c') { togglePanel('craft'); e.preventDefault(); return; }
    if (kl === 'g') { togglePanel('goals'); e.preventDefault(); return; }
    if (kl === 'm') { toggleMute(); return; }
    if (kl === 'p') { inputMode = 'key'; if (!e.repeat) saveNow('manual'); e.preventDefault(); return; }
    if (/^[1-9]$/.test(k)) { inputMode = 'key'; selectSlot(+k - 1); e.preventDefault(); return; }
    if (k === '[' || k === '{' || kl === 'q') { inputMode = 'key'; if (!e.repeat) selectSlot((G.sel + 8) % 9); e.preventDefault(); return; }
    if (k === ']' || k === '}' || kl === 'r') { inputMode = 'key'; if (!e.repeat) selectSlot((G.sel + 1) % 9); e.preventDefault(); return; }
    if (KEY_HELD.indexOf(kl) >= 0) {
      inputMode = 'key';
      var kk = kl === ' ' ? 'space' : kl;
      // ↑/W jumps, unless a dig/place key is held (then it aims upward instead)
      if (kk === 'space' || ((kk === 'w' || kk === 'ArrowUp') && !aimHeld())) jumpLatch = true;
      if ((kk === 'e' || kk === 'k' || kk === 'z') && !e.repeat) kbPlaceEdge = true;
      keys[kk] = true; e.preventDefault();
    }
    if (k === 'Enter' && UI.help && UI.help.classList.contains('show')) { closeHelp(); e.preventDefault(); e.stopPropagation(); }
  }
  function onKeyUp(e) { var k = e.key, kl = k.length === 1 ? k.toLowerCase() : k; keys[kl === ' ' ? 'space' : kl] = false; if (kl === 'e' || kl === 'k' || kl === 'z') kbPlaceEdge = false; }
  function onBlur() { keys = {}; btn.left = btn.right = btn.jump = btn.act = btn.down = false; ptr.down = false; if (stickCtl) stickCtl.release(); }
  function onWheel(e) { if (!G || !UI.root.getClientRects().length) return; e.preventDefault(); inputMode = 'ptr'; selectSlot((G.sel + (e.deltaY > 0 ? 1 : 8)) % 9); }

  function selectSlot(i) { G.sel = clamp(i, 0, 8); UI.hbSig = ''; G.dirty = true; }
  function toggleMute() { G.muted = !G.muted; if (UI.muteBtn) UI.muteBtn.textContent = G.muted ? '🔇' : '🔊'; G.dirty = true; if (!G.muted) sfx('pickup'); }
  function ptrPos(e) { var r = UI.canvas.getBoundingClientRect(); ptr.x = (e.clientX - r.left) * (UI.canvas.width / r.width); ptr.y = (e.clientY - r.top) * (UI.canvas.height / r.height); ptr.has = true; }

  /* ---------- UI build ---------- */
  function buildUI(root) {
    root.innerHTML = '';
    UI = { root: root, hbSig: '', craftSig: '', goalSig: '', hudSig: '', T: 32, panel: null };
    var canvas = el('canvas', 'bq-canvas'); canvas.setAttribute('aria-label', 'Block Quest game world'); canvas.tabIndex = 0;
    UI.canvas = canvas; UI.ctx = canvas.getContext('2d');
    UI.dark = mkCanvas(2, 2);
    root.appendChild(canvas);
    var top = el('div', 'bq-hud bq-top'); UI.top = top;
    UI.hearts = el('div', 'bq-pill bq-hearts');
    UI.clock = el('div', 'bq-pill bq-clock');
    UI.tools = el('div', 'bq-pill bq-tools');
    UI.goalPill = el('button', 'bq-pill bq-goalpill'); UI.goalPill.type = 'button';
    UI.playClock = el('div', 'bq-pill bq-playclock'); UI.playClock.title = 'Play time left (shared with Space Fox Flyer)';
    var left = el('div', 'bq-col'); left.appendChild(UI.hearts); left.appendChild(UI.tools);
    var mid = el('div', 'bq-col bq-mid'); mid.appendChild(UI.playClock); mid.appendChild(UI.clock); mid.appendChild(UI.goalPill);
    var right = el('div', 'bq-col bq-right');
    function hbtn(label, title, fn, cls) { var b = el('button', 'bq-btn ' + (cls || ''), label); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', function (e) { e.stopPropagation(); fn(); canvas.focus && canvas.focus({ preventScroll: true }); }); return b; }
    var row = el('div', 'bq-row');
    row.appendChild(hbtn('🔨 <span>Craft</span>', 'Craft (C)', function () { togglePanel('craft'); }, 'bq-btn-craft'));
    row.appendChild(hbtn('🏆 <span>Goals</span>', 'Goals (G)', function () { togglePanel('goals'); }, 'bq-btn-goals'));
    UI.saveBtn = hbtn('💾 <span>Save</span>', 'Save world (P)', function () { saveNow('manual'); }, 'bq-btn-save'); row.appendChild(UI.saveBtn);
    UI.mpBtn = hbtn(mpHudLabel(), 'Play together', function () { togglePanel('mp'); }, 'bq-btn-mp'); row.appendChild(UI.mpBtn);
    UI.muteBtn = hbtn('🔊', 'Sound on/off (M)', toggleMute); row.appendChild(UI.muteBtn);
    if (global.KidsFS) {
      UI.fsBtn = el('button', 'bq-btn bq-fs');
      KidsFS.bindButton(UI.fsBtn, root, function () { try { UI.fsBtn.blur(); canvas.focus({ preventScroll: true }); } catch (e) {} });
      row.appendChild(UI.fsBtn);
    }
    row.appendChild(hbtn('✖ <span>Exit</span>', 'Back to home', function () { exitGame(); }, 'bq-btn-exit'));
    right.appendChild(row);
    top.appendChild(left); top.appendChild(mid); top.appendChild(right);
    UI.resBar = el('div', 'bq-pill bq-res'); right.appendChild(UI.resBar);
    root.appendChild(top);
    UI.hotbar = el('div', 'bq-hotbar'); root.appendChild(UI.hotbar);
    UI.toasts = el('div', 'bq-toasts'); root.appendChild(UI.toasts);
    UI.banner = el('div', 'bq-banner'); root.appendChild(UI.banner);
    // touch controls
    var tc = el('div', 'bq-touch');
    function tbtn(cls, label, key, extra) {
      var b = el('button', 'bq-tbtn ' + cls, label); b.type = 'button'; b.setAttribute('aria-label', extra || key);
      function on(e) { e.preventDefault(); e.stopPropagation(); inputMode = 'ptr'; btn[key] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) {} if (key === 'jump') jumpLatch = true; }
      function off(e) { e.preventDefault(); btn[key] = false; b.classList.remove('on'); }
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      return b;
    }
    // left side: an empty slot that reserves room for the floating joystick (drawn by KidsStick); no arrow buttons
    var lcl = el('div', 'bq-tleft bq-stickslot'); lcl.setAttribute('aria-hidden', 'true');
    var rcl = el('div', 'bq-tright');
    UI.modeBtn = el('button', 'bq-tbtn bq-tmode', '⛏️'); UI.modeBtn.type = 'button'; UI.modeBtn.setAttribute('aria-label', 'Toggle mine / place mode');
    UI.modeBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); setTouchMode(G.touchMode === 'mine' ? 'place' : 'mine'); });
    rcl.appendChild(UI.modeBtn);
    rcl.appendChild(tbtn('bq-tact', '⛏️', 'act', 'Mine / place / attack'));
    rcl.appendChild(tbtn('bq-tjump', '⤒', 'jump', 'Jump'));
    UI.actBtn = $('.bq-tact', rcl);
    tc.appendChild(lcl); tc.appendChild(rcl); root.appendChild(tc);
    UI.touch = tc;
    // help overlay
    UI.help = el('div', 'bq-help',
      '<div class="bq-help-card"><h2>⛏️ Block Quest</h2>' +
      '<p class="bq-help-sub">Dig, build, craft, and survive the night!</p>' +
      '<ul class="bq-keys"><li>⌨️ <b>Move</b> ← → · <b>Jump</b> ↑ / Space</li>' +
      '<li><b>Dig / Fight</b> hold F (or J, X) · <b>Place</b> E (or K, Z)</li>' +
      '<li><b>Aim</b> hold F or E, then ↑ or ↓ · <b>Pillar up</b> Space + E</li>' +
      '<li><b>Hotbar</b> 1–9, Q / R · <b>Craft</b> C · <b>Goals</b> G · <b>Save</b> P</li>' +
      '<li>🖱️ Hold click to dig · right-click to place</li>' +
      '<li>🪵 Chop a tree → 🔨 craft a pickaxe → ⛏️ dig for 💎 diamonds!</li>' +
      '<li>🌙 At night zombies and slimes come out. Craft a ⚔️ sword and place 🔦 torches!</li>' +
      '<li>📱 Touch: drag the glowing stick (left side) to walk, push up to jump. Tap the world to dig. Switch ⛏️ / 🧱 to dig or build.</li></ul>' +
      '<div class="bq-help-btns"><button type="button" class="bq-go">Let’s go! ▶</button><button type="button" class="bq-gomp">👥 Play together</button></div></div>');
    UI.help.querySelector('.bq-go').addEventListener('click', closeHelp);
    UI.help.querySelector('.bq-gomp').addEventListener('click', function () { closeHelp(); togglePanel('mp'); });
    root.appendChild(UI.help);
    UI.panelWrap = el('div', 'bq-panel-wrap'); root.appendChild(UI.panelWrap);
    UI.lock = el('div', 'bq-lock'); root.appendChild(UI.lock);
    UI.goalPill.addEventListener('click', function (e) { e.stopPropagation(); togglePanel('goals'); });
    // pointer events
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('pointerdown', function (e) {
      if (G.paused) return;
      e.preventDefault(); ptrPos(e); ptr.down = true; inputMode = 'ptr';
      ptr.mode = e.pointerType === 'mouse' ? (e.button === 2 ? 'place' : 'mine') : G.touchMode;
      try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
      canvas.focus && canvas.focus({ preventScroll: true });
      ac();
    });
    canvas.addEventListener('pointermove', function (e) { ptrPos(e); if (e.pointerType === 'mouse' || ptr.down) inputMode = 'ptr'; });
    function up(e) { ptr.down = false; }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') ptr.has = ptr.down; });
    canvas.addEventListener('wheel', onWheel, { passive: false });
  }
  function setTouchMode(m) {
    G.touchMode = m;
    UI.modeBtn.textContent = m === 'mine' ? '⛏️' : '🧱';
    UI.modeBtn.classList.toggle('place', m === 'place');
    UI.actBtn.textContent = m === 'mine' ? '⛏️' : '🧱';
    toast(m === 'mine' ? '⛏️' : '🧱', m === 'mine' ? 'Mine mode: tap blocks to dig' : 'Build mode: tap to place blocks', '');
  }
  function closeHelp() { UI.help.classList.remove('show'); G.helpSeen = true; G.paused = !!UI.panel || lockShown(); G.dirty = true; ac(); if (UI.canvas.focus) UI.canvas.focus({ preventScroll: true }); }
  var pendingWorld = null;
  function closePanel() { pendingWorld = null; UI.panel = null; UI.panelWrap.onclick = null; UI.panelWrap.innerHTML = ''; UI.panelWrap.classList.remove('show'); G.paused = UI.help.classList.contains('show') || lockShown(); }
  function togglePanel(name) {
    if (UI.help.classList.contains('show') || lockShown()) return;
    if (UI.panel === name) { closePanel(); return; }
    if (name === 'mp' && !MP && mpUI.view !== 'busy' && mpUI.view !== 'join') { mpUI.view = 'menu'; }
    UI.panel = name; G.paused = true; G.mining = null; ptr.down = false; keys = {}; btn.left = btn.right = btn.act = btn.down = btn.jump = false;
    UI.craftSig = ''; UI.goalSig = '';
    renderPanel();
    UI.panelWrap.classList.add('show');
  }
  function costHTML(cost) {
    return Object.keys(cost).map(function (k) {
      var ok = have(k) >= cost[k];
      return '<span class="bq-cost ' + (ok ? 'ok' : 'no') + '"><img src="' + itemIcon(k) + '" alt="">' + cost[k] + '<i>' + ITEM_NAME[k] + '</i><small>(have ' + have(k) + ')</small></span>';
    }).join('');
  }
  function renderPanel() {
    if (!UI.panel) return;
    if (UI.panel === 'mp') { renderMpPanel(); return; }
    UI.panelWrap.onclick = null;
    var w = UI.panelWrap, html;
    if (UI.panel === 'craft') {
      html = '<div class="bq-panel"><div class="bq-panel-h"><h3>🔨 Crafting</h3><button type="button" class="bq-x" data-close>✖ Close</button></div><div class="bq-recipes">';
      RECIPES.forEach(function (r) {
        var owned = r.tool && (r.tool === 'pick' ? G.pick : G.sword) >= r.tier;
        var ok = canCraft(r);
        var icon = r.tool ? toolIcon(r.tool, r.tier) : itemIcon(Object.keys(r.out)[0]);
        html += '<div class="bq-recipe ' + (ok ? 'can' : '') + (owned ? ' owned' : '') + '" data-id="' + r.id + '"><img class="bq-ri" src="' + icon + '" alt="">' +
          '<div class="bq-rb"><b>' + r.name + '</b><small>' + r.hint + '</small><div class="bq-costs">' + costHTML(r.cost) + '</div></div>' +
          '<button type="button" class="bq-craft" data-craft="' + r.id + '"' + (ok ? '' : ' disabled') + '>' + (owned ? 'Have it ✓' : ok ? 'Craft!' : 'Need more') + '</button></div>';
      });
      html += '</div></div>';
    } else {
      var done = Object.keys(G.goals).length;
      html = '<div class="bq-panel"><div class="bq-panel-h"><h3>🏆 Goals ' + done + '/' + GOALS.length + '</h3><button type="button" class="bq-x" data-close>✖ Close</button></div><div class="bq-goals">';
      GOALS.forEach(function (gl) {
        var d = !!G.goals[gl.id];
        html += '<div class="bq-goal ' + (d ? 'done' : '') + '"><span class="bq-gi">' + (d ? '✅' : gl.icon) + '</span><div><b>' + gl.title + '</b><small>' + gl.desc + '</small><small class="bq-rw">🎁 ' + rewardLabel(gl.reward) + '</small></div></div>';
      });
      if (MP) html += '</div><div class="bq-panel-f"><small>👥 World tools are off while playing together</small></div></div>';
      else html += '</div><div class="bq-panel-f"><button type="button" class="bq-newworld">🌍 New world</button><button type="button" class="bq-wbtn bq-export">⬇️ Download world</button><button type="button" class="bq-wbtn bq-import">⬆️ Load world</button><input type="file" class="bq-file" accept=".json,application/json" hidden><small>💾 Auto-saves</small></div></div>';
    }
    w.innerHTML = html;
    var close = w.querySelector('[data-close]'); if (close) close.addEventListener('click', closePanel);
    w.addEventListener('click', function (e) { if (e.target === w) closePanel(); }, { once: true });
    Array.prototype.forEach.call(w.querySelectorAll('[data-craft]'), function (b) { b.addEventListener('click', function () { craft(b.getAttribute('data-craft')); renderPanel(); }); });
    var ex = w.querySelector('.bq-export'), im = w.querySelector('.bq-import'), fi = w.querySelector('.bq-file');
    if (ex) ex.addEventListener('click', function () {
      saveNow();
      try {
        var blob = new Blob([exportWorld()], { type: 'application/json' }), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'block-quest-world-day' + G.day + '.json';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        toast('⬇️', 'World downloaded ✓', '');
      } catch (err) { toast('⚠️', 'Couldn’t download', '', 'bq-warn'); }
    });
    if (im && fi) {
      im.addEventListener('click', function () {
        if (im.getAttribute('data-sure') === '1' && pendingWorld) { var v = pendingWorld; pendingWorld = null; applyWorld(v); return; }
        fi.value = ''; fi.click();
      });
      fi.addEventListener('change', function () {
        var f = fi.files && fi.files[0]; if (!f) return;
        if (f.size > 6e6) { toast('⚠️', 'That file is too big', '', 'bq-warn'); return; }
        var rd = new FileReader();
        rd.onload = function () {
          var v = null; try { v = validateWorld(JSON.parse(String(rd.result))); } catch (err) { v = null; }
          if (!v) { toast('⚠️', 'That isn’t a Block Quest world', '', 'bq-warn'); return; }
          pendingWorld = v; im.setAttribute('data-sure', '1'); im.textContent = '⚠️ Replace this world? Press again';
        };
        rd.readAsText(f);
      });
    }
    var nw = w.querySelector('.bq-newworld');
    if (nw) nw.addEventListener('click', function () {
      if (nw.getAttribute('data-sure') !== '1') { nw.setAttribute('data-sure', '1'); nw.textContent = '⚠️ Tap again to erase this world'; return; }
      try { localStorage.removeItem(saveKey()); localStorage.removeItem(saveKey() + '_c'); } catch (e) {}
      G = newGame((Math.random() * 1e9) | 0); G.helpSeen = true; closePanel(); UI.hbSig = ''; toast('🌍', 'A brand-new world!', 'Good luck, explorer!'); saveNow();
    });
  }

  /* ---------- shared play-clock lock screen ---------- */
  function lockShown() { return !!(UI && UI.lock && UI.lock.classList.contains('show')); }
  function renderLock() {
    var done = global.PlayClock ? PlayClock.done() : 0, need = global.PlayClock ? PlayClock.QUESTIONS : 10;
    if (opts.readingGate) {
      /* Dad (adult profile): unlock by daily reading instead of the kids' quiz */
      UI.lock.innerHTML = '<div class="bq-lock-card bq-lock-dad"><div class="bq-lock-emoji">📚</div><h2>Time for your daily reading!</h2>' +
        '<p>⏰ World saved 💾 · Read today&#8217;s <b>vocab, American history &amp; quote</b> to keep playing!</p>' +
        '<div class="bq-lock-btns"><button type="button" data-subj="dadread">📖 Start reading ▶</button></div>' +
        '<button type="button" class="bq-lock-exit">🏠 Home</button></div>';
    } else
    UI.lock.innerHTML = '<div class="bq-lock-card"><div class="bq-lock-emoji">🧠</div><h2>Time for brain training!</h2>' +
      '<p>⏰ World saved 💾 · Get <b>' + need + ' right</b> to keep playing!</p>' +
      '<div class="bq-lock-prog" aria-label="Correct answers toward unlock">Correct: ' + done + '/' + need + '</div>' +
      '<div class="bq-lock-btns"><button type="button" data-subj="science">🔬 Science</button><button type="button" data-subj="math">🔢 Math</button><button type="button" data-subj="reading">📖 Reading</button><button type="button" data-subj="spelling">✏️ Spelling</button></div>' +
      '<button type="button" class="bq-lock-exit">🏠 Home</button></div>';
    Array.prototype.forEach.call(UI.lock.querySelectorAll('[data-subj]'), function (b) { b.addEventListener('click', function () { var cb = opts.onOpenSubject, s = b.getAttribute('data-subj'); stop(); if (cb) cb(s); }); });
    UI.lock.querySelector('.bq-lock-exit').addEventListener('click', function () { exitGame(); });
  }
  function showLock() {
    if (!G || !UI) return;
    if (MP && MP.role === 'client') mpClientEnd('time', 'locked'); // my time is up: leave the friend's world, others keep playing
    else if (MP) mpHostEnd('time');                               // host's time is up: everyone goes home
    G.paused = true; G.mining = null; ptr.down = false; keys = {}; btn.left = btn.right = btn.jump = btn.act = btn.down = false;
    if (global.KidsFS) KidsFS.exit(UI.root);
    UI.panel = null; UI.panelWrap.innerHTML = ''; UI.panelWrap.classList.remove('show'); UI.help.classList.remove('show');
    renderLock(); UI.lock.classList.add('show');
    saveNow();
  }
  function refreshLockUi() {
    if (!G || !UI || !UI.lock) return;
    if (global.PlayClock && !PlayClock.isLocked() && lockShown()) { UI.lock.classList.remove('show'); G.paused = false; return; }
    if (lockShown()) renderLock();
  }

  function updateHUD() {
    var p = G.player, sig;
    sig = 'h' + p.hp;
    if (sig !== UI.hSig) { UI.hSig = sig; var s = ''; for (var i = 0; i < 10; i++) s += '<span class="bq-heart ' + (i < p.hp ? 'full' : 'empty') + '">♥</span>'; UI.hearts.innerHTML = s; }
    var dl = daylight(G.t), isNight = dl < 0.35;
    sig = 'c' + Math.round(G.t * 100) + G.day + (isNight ? 'n' : 'd');
    if (sig !== UI.cSig) { UI.cSig = sig; UI.clock.innerHTML = (isNight ? '🌙' : (dl < 0.8 ? '🌇' : '☀️')) + ' <span class="bq-lbl">Day </span>' + G.day + ' <span class="bq-bar"><i style="width:' + Math.round(G.t * 100) + '%"></i></span>'; }
    sig = 't' + G.pick + G.sword;
    if (sig !== UI.tSig) { UI.tSig = sig; UI.tools.innerHTML = '<span title="' + TIER_NAME[G.pick] + ' pick"><img src="' + toolIcon('pick', G.pick) + '" alt=""><i class="bq-lbl">' + TIER_NAME[G.pick] + ' pick</i></span><span title="' + TIER_NAME[G.sword] + ' sword"><img src="' + toolIcon('sword', G.sword) + '" alt=""><i class="bq-lbl">' + TIER_NAME[G.sword] + ' sword</i></span>'; }
    if (global.PlayClock) {
      var pl = PlayClock.isLocked() ? 0 : PlayClock.left(), ps = 'p' + Math.ceil(pl);
      if (ps !== UI.pSig) { UI.pSig = ps; UI.playClock.innerHTML = '⏱️ <span class="bq-lbl">Play time</span> <b>' + PlayClock.format(pl) + '</b>' + (pl > 0 && pl <= PlayClock.WARN_AT ? ' ⚠️' : ''); UI.playClock.classList.toggle('bq-low', pl <= PlayClock.WARN_AT); }
    }
    sig = MP ? 'mp' + MP.role + mpCount() + (MP.loading ? 'l' : '') : 'mp0';
    if (sig !== UI.mpSig && UI.mpBtn) { UI.mpSig = sig; UI.mpBtn.innerHTML = mpHudLabel(); UI.mpBtn.classList.toggle('bq-mp-on', !!MP); }
    var done = Object.keys(G.goals).length, next = GOALS.filter(function (gl) { return !G.goals[gl.id]; })[0];
    sig = 'g' + done;
    if (sig !== UI.gSig) { UI.gSig = sig; UI.goalPill.innerHTML = '🏆 ' + done + '/' + GOALS.length + (next ? ' · <span>Next: ' + next.title + '</span>' : ' · <span>All goals done! 🎉</span>'); }
    sig = 'r' + RES_ITEMS.map(function (k) { return have(k); }).join(',');
    if (sig !== UI.rSig) { UI.rSig = sig; UI.resBar.innerHTML = RES_ITEMS.map(function (k) { return '<span title="' + ITEM_NAME[k] + '"><img src="' + itemIcon(k) + '" alt="' + ITEM_NAME[k] + '">' + have(k) + '</span>'; }).join(''); }
    sig = 'b' + G.sel + HOTBAR.map(function (k) { return have(k); }).join(',');
    if (sig !== UI.hbSig) {
      UI.hbSig = sig;
      UI.hotbar.innerHTML = HOTBAR.map(function (k, i) {
        return '<button type="button" class="bq-slot ' + (i === G.sel ? 'sel ' : '') + (have(k) ? '' : 'empty') + '" data-i="' + i + '" aria-label="' + ITEM_NAME[k] + '"><img src="' + itemIcon(k) + '" alt=""><span class="n">' + (i + 1) + '</span><span class="c">' + have(k) + '</span></button>';
      }).join('');
    }
  }

  /* ---------- time of day ---------- */
  function daylight(t) {
    if (t < 0.5) return 1;
    if (t < 0.62) return 1 - (t - 0.5) / 0.12;
    if (t < 0.88) return 0;
    return (t - 0.88) / 0.12;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mixHex(c1, c2, t) {
    function p(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
    var a = p(c1), b = p(c2); return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }

  /* ---------- mobs ---------- */
  function lightNear(x, y, r) {
    var x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) { var b = getB(G, xx, yy); if (b === TORCH || b === LAMP) return true; }
    return false;
  }
  function spawnMob(type, x, y) {
    var z = type === 'zombie';
    G.mobs.push({ id: G.mobSeq = (G.mobSeq || 1) + 1, type: type, x: x, y: y, vx: 0, vy: 0, w: z ? 0.7 : 0.9, h: z ? 1.8 : 0.85, hp: z ? 6 : 4, maxhp: z ? 6 : 4, face: 1, hurtT: 0, onGround: false, timer: Math.random() * 1.5, anim: 0, born: G.time });
  }
  function trySpawnSurface(anchor) {
    var p = anchor || G.player, side = Math.random() < 0.5 ? -1 : 1, x = Math.floor(p.x + side * (13 + Math.random() * 7));
    if (x < 3 || x > W - 4) return;
    var y = G.surf[x];
    // find actual top solid in that column near surface
    var yy = y - 6; while (yy < y + 6 && !isSolid(G, x, yy)) yy++;
    if (yy >= y + 6 || getB(G, x, yy - 1) !== AIR || getB(G, x, yy - 2) !== AIR) return;
    if (lightNear(x, yy - 1, 5)) return;
    spawnMob(Math.random() < 0.6 ? 'zombie' : 'slime', x + 0.5, yy);
    if (Math.random() < 0.3) sfx('groan');
  }
  function trySpawnCave(anchor) {
    var p = anchor || G.player;
    for (var t = 0; t < 25; t++) {
      var x = Math.floor(p.x + (Math.random() * 2 - 1) * 16), y = Math.floor(p.y - 0.9 + (Math.random() * 2 - 1) * 9);
      if (Math.hypot(x - p.x, y - p.y) < 8) continue;
      if (y < G.surf[clamp(x, 0, W - 1)] + 6 || y >= H - 3) continue;
      if (getB(G, x, y) === AIR && getB(G, x, y - 1) === AIR && isSolid(G, x, y + 1) && !lightNear(x, y, 6)) {
        spawnMob(Math.random() < 0.65 ? 'slime' : 'zombie', x + 0.5, y + 1); return;
      }
    }
  }
  function updateMobs(dt) {
    var targets = mobTargets(), dl = daylight(G.t), night = dl < 0.4;
    var near = G.mobs.length, extra = (targets.length - 1) * 2;
    G.mobTimer -= dt; G.caveTimer -= dt;
    var anc = targets.length > 1 ? targets[(Math.random() * targets.length) | 0] : G.player;
    var underground = anc.y > G.surf[clamp(Math.floor(anc.x), 0, W - 1)] + 8;
    if (G.mobTimer <= 0) {
      G.mobTimer = 2.2 + Math.random() * 2;
      if (night && !underground && near < 6 + extra) trySpawnSurface(anc);
    }
    if (G.caveTimer <= 0) {
      G.caveTimer = 4.5 + Math.random() * 3;
      var cave = G.mobs.filter(function (m) { return m.y > G.surf[clamp(Math.floor(m.x), 0, W - 1)] + 6; }).length;
      if (underground && cave < 3 + extra && G.time > 4) trySpawnCave(anc);
    }
    for (var i = G.mobs.length - 1; i >= 0; i--) {
      var m = G.mobs[i]; if (!m) continue;
      var p = targets[0];
      if (targets.length > 1) { var bd = 1e9; for (var j = 0; j < targets.length; j++) { var cand = targets[j], cd = Math.abs(cand.x - m.x) + Math.abs(cand.y - m.y); if (cd < bd) { bd = cd; p = cand; } } }
      var py = p.y - 0.9;
      var dx = p.x - m.x, dist = Math.abs(dx), dy = py - (m.y - m.h / 2);
      m.anim += dt; if (m.hurtT > 0) m.hurtT -= dt;
      var water = inWater(G, m);
      var surfaceMob = m.y < G.surf[clamp(Math.floor(m.x), 0, W - 1)] + 5;
      if (surfaceMob && !night && dl > 0.6 && G.time - m.born > 1) {
        m.burn = (m.burn || 0) + dt;
        if (Math.random() < dt * 6) burst(m.x, m.y - m.h / 2, '#ffd27a', 1, 2, -2);
        if (m.burn > 2.2) { burst(m.x, m.y - m.h / 2, '#ffffff', 10, 4); sfx('poof'); G.mobs.splice(i, 1); continue; }
      }
      if (Math.hypot(dx, dy) > 45) { G.mobs.splice(i, 1); continue; }
      if (m.type === 'zombie') {
        var want = 0; if (dist < 20 && Math.abs(dy) < 14) { want = dx > 0 ? 1 : -1; if (dist < 0.6) want = 0; }
        else if (dist >= 20) { m.timer -= dt; if (m.timer <= 0) { m.timer = 1.5 + Math.random() * 2; m.wander = Math.random() < 0.4 ? 0 : (Math.random() < 0.5 ? -1 : 1); } want = m.wander || 0; }
        if (m.hurtT <= 0) m.vx = lerp(m.vx, want * 2.5, Math.min(1, dt * 8));
        if (want) m.face = want;
        if (m.hitWall && m.onGround && want) m.vy = -10;
        if (m.onGround && want && Math.abs(dy) > 2 && dy < 0 && dist < 3) m.vy = -10;
      } else {
        m.timer -= dt;
        if (m.onGround) {
          if (m.hurtT <= 0) m.vx *= 0.8;
          if (m.timer <= 0 && dist < 22) { m.vy = -9.5; m.vx = (dx > 0 ? 1 : -1) * 3.6; m.face = dx > 0 ? 1 : -1; m.timer = 0.9 + Math.random() * 0.8; }
          else if (m.timer <= 0) { m.timer = 1.5; }
        }
        if (m.hitWall && m.onGround) m.vy = -9;
      }
      m.vy += GRAV * dt * (water ? 0.35 : 1); if (water) { m.vy = Math.min(m.vy, 3); m.vx *= 0.95; }
      if (m.vy > 22) m.vy = 22;
      moveEntity(G, m, dt);
      // contact damage
      for (var ti = 0; ti < targets.length; ti++) {
        var q = targets[ti];
        if (!(Math.abs(m.x - q.x) < (m.w + q.w) / 2 - 0.05 && m.y - m.h < q.y - 0.1 && m.y > q.y - q.h + 0.1)) continue;
        if (q === G.player) { if (q.inv <= 0) hurtPlayer(1, m.x); }
        else if (q.hinv <= 0) { q.hinv = 1.1; sendC(q.conn, { t: 'hurt', n: 1, fx: r2(m.x) }); } // the host decides when a friend gets hurt
      }
    }
  }

  /* ---------- main update ---------- */
  function update(dt) {
    var p = G.player;
    G.time += dt;
    if (G.paused || (MP && MP.loading)) return;
    if (global.PlayClock) {
      if (PlayClock.tick(dt)) { showLock(); return; }
      if (!G.warned1 && PlayClock.left() <= PlayClock.WARN_AT) {
        G.warned1 = true; sfx('night');
        notify('⏰ 1 minute of play time left!', 4200);
      }
    }
    G.t += dt / DAY_LEN;
    if (G.t >= 1) { G.t -= 1; G.day++; G.dirty = true; }
    var dl = daylight(G.t);
    if (dl < 0.3 && !G.wasNight) { G.wasNight = true; G.nightDied = false; notify(isTouchUI() ? '🌙 Night falls — monsters are out!' : '🌙 Night falls — monsters are out! Stay near torches!', 3600); sfx('night'); }
    if (dl > 0.85 && G.wasNight) {
      G.wasNight = false;
      notify('☀️ Sunrise! Monsters run away.', 2800); sfx('dawn');
      if (!G.nightDied) { G.stats.nights++; checkGoals(); }
    }
    // movement
    var left = keys.a || keys.ArrowLeft || btn.left, right = keys.d || keys.ArrowRight || btn.right;
    var jump = (upHeld() && !aimHeld()) || keys.space || btn.jump || jumpLatch || stk.jump;
    var dir = (right ? 1 : 0) - (left ? 1 : 0);
    if (!dir && stk.dx) dir = stk.dx; // joystick: analog walking speed
    var dirS = dir > 0 ? 1 : dir < 0 ? -1 : 0;
    p.inWater = inWater(G, p);
    var spd = p.inWater ? WALK * 0.6 : WALK;
    if (p.inv > 0) p.inv -= dt;
    if (p.inv <= 0) p.vx = lerp(p.vx, dir * spd, Math.min(1, dt * 14)); else p.vx = lerp(p.vx, dir * spd * 0.6, Math.min(1, dt * 3));
    if (dir) p.face = dirS;
    if (p.inWater) {
      p.vy += GRAV * 0.25 * dt; p.vy = Math.min(p.vy, 3.5);
      if (jump) p.vy = Math.max(p.vy - 40 * dt, -4.5);
    } else {
      if (jump && p.onGround) { p.vy = -JUMP_V; sfx('jump'); }
      p.vy += GRAV * dt; if (p.vy > 24) p.vy = 24;
    }
    // auto-hop single blocks while walking
    if (dir && p.onGround && p.hitWall && !p.inWater) {
      var fx = Math.floor(p.x + dirS * (p.w / 2 + 0.15)), fy = Math.floor(p.y - 0.05);
      if (isSolid(G, fx, fy) && !isSolid(G, fx, fy - 1) && !isSolid(G, fx, fy - 2) && !isSolid(G, Math.floor(p.x), fy - 2)) { p.vy = -JUMP_V; sfx('jump'); }
    }
    jumpLatch = false;
    moveEntity(G, p, dt);
    p.anim += Math.abs(p.vx) * dt * 1.8;
    if (p.swing > 0) p.swing -= dt;
    if (G.hurtFlash > 0) G.hurtFlash -= dt;
    // regen
    if (p.hp < 10 && G.time - p.lastHurt > 8) { p.regen += dt; if (p.regen > 4) { p.regen = 0; p.hp++; } } else p.regen = 0;
    // depth stat
    var depth = p.y - G.surf[clamp(Math.floor(p.x), 0, W - 1)];
    if (depth > G.stats.deepest) G.stats.deepest = Math.round(p.y);
    updateActions(dt);
    if (!MP || MP.role === 'host') updateMobs(dt);
    // particles & floats
    for (var i = G.particles.length - 1; i >= 0; i--) { var q = G.particles[i]; q.life -= dt; if (q.life <= 0) { G.particles.splice(i, 1); continue; } q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    for (i = G.floats.length - 1; i >= 0; i--) { var f = G.floats[i]; f.life -= dt; f.y -= dt * 0.9; if (f.life <= 0) G.floats.splice(i, 1); }
    // camera
    var T = UI.T, vw = UI.canvas.width / T, vh = UI.canvas.height / T;
    var tx = p.x - vw / 2, ty = p.y - 1 - vh / 2 - 0.5;
    G.camX = lerp(G.camX, tx, Math.min(1, dt * 7)); G.camY = lerp(G.camY, ty, Math.min(1, dt * 7));
    G.camX = clamp(G.camX, 0, Math.max(0, W - vw)); G.camY = clamp(G.camY, -6, Math.max(0, H - vh + 3.2));
    // goals + autosave
    G.goalTimer -= dt;
    if (G.goalTimer <= 0) { G.goalTimer = 0.6; checkGoals(); }
    if (G.dirty && performance.now() - G.lastSave > 5000) saveNow('auto');
  }

  /* ---------- drawing ---------- */
  // Touch layout: the stage fills the whole visible viewport (visualViewport/dvh), and every control size is derived from it.
  function layoutTouch() {
    var root = UI.root, vv = global.visualViewport;
    var vw = Math.round(vv && vv.width ? vv.width * (vv.scale || 1) : global.innerWidth);
    var vh = Math.round(vv && vv.height ? vv.height * (vv.scale || 1) : global.innerHeight);
    if (vw < 200 || vh < 200) return;
    var sig = vw + 'x' + vh;
    if (UI.laySig === sig) return;
    UI.laySig = sig;
    root.style.width = vw + 'px'; root.style.height = vh + 'px';
    var land = vw > vh, compact = vw < 760 || vh < 520, narrow = vw < 520;
    var slot, b;
    if (land) { slot = clamp(Math.round(vh * 0.085), 28, 48); b = clamp(Math.round(Math.min(vw * 0.085, vh * 0.15)), 44, 68); }
    else { slot = clamp(Math.floor((vw - 12 - 36 - 14) / 9), 30, 54); b = clamp(Math.round(Math.min(vw * 0.15, vh * 0.1)), 44, 68); }
    root.style.setProperty('--bq-slot', slot + 'px');
    root.style.setProperty('--bq-b', b + 'px');
    root.style.setProperty('--bq-hbh', (slot + 22) + 'px');
    root.classList.toggle('bq-land', land); root.classList.toggle('bq-port', !land);
    root.classList.toggle('bq-compact', compact); root.classList.toggle('bq-narrow', narrow);
    UI.toastSig = '';
  }
  function placeToasts() {
    if (!UI.top || !UI.toasts) return;
    var rr = UI.root.getBoundingClientRect(), bot = 0, kids = UI.top.querySelectorAll('.bq-pill, .bq-btn');
    for (var i = 0; i < kids.length; i++) { var b = kids[i].getBoundingClientRect(); if (b.bottom > bot) bot = b.bottom; }
    var y = Math.round(bot - rr.top + 5);
    if (UI.toastY !== y) { UI.toastY = y; UI.toasts.style.top = y + 'px'; }
  }
  function resize() {
    if (!UI || !UI.canvas) return;
    if (isTouchUI()) { layoutTouch(); UI.frameN = (UI.frameN || 0) + 1; if (UI.frameN % 8 === 1) placeToasts(); }
    var r = UI.root.getBoundingClientRect();
    var w = Math.max(320, Math.round(r.width)), h = Math.max(240, Math.round(r.height));
    if (UI.canvas.width !== w || UI.canvas.height !== h) {
      UI.canvas.width = w; UI.canvas.height = h;
      UI.dark.width = w; UI.dark.height = h;
    }
    UI.T = isTouchUI() ? clamp(Math.round(Math.min(h / 13, w / 10)), 24, 64) : clamp(Math.round(h / 13), 24, 64);
  }
  var STAR_PTS = []; (function () { var r = mulberry32(99); for (var i = 0; i < 70; i++) STAR_PTS.push([r(), r() * 0.6, r()]); })();
  function drawSky(c, w, h) {
    var dl = daylight(G.t), dusk = (G.t > 0.46 && G.t < 0.66) || G.t > 0.84 ? 1 : 0;
    var duskAmt = dl > 0 && dl < 1 ? Math.sin(dl * Math.PI) : 0;
    var topDay = '#4aa8ff', botDay = '#bfe8ff', topNight = '#070b2a', botNight = '#1d2a62', topDusk = '#6a4a8a', botDusk = '#ff9a5a';
    var top = mixHex(topNight, topDay, dl), bot = mixHex(botNight, botDay, dl);
    if (duskAmt > 0.01) { top = mixHex(topNight, topDusk, 0.4 + dl * 0.6); bot = mixHex(botNight, botDusk, Math.min(1, 0.3 + dl * 1.1)); if (dl > 0.8) { top = mixHex(topDusk, topDay, (dl - 0.8) * 5); bot = mixHex(botDusk, botDay, (dl - 0.8) * 5); } }
    var gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot);
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    // stars
    if (dl < 0.6) {
      c.fillStyle = '#fff';
      for (var i = 0; i < STAR_PTS.length; i++) { var s = STAR_PTS[i]; c.globalAlpha = (1 - dl / 0.6) * (0.5 + 0.5 * Math.sin(G.time * 2 + s[2] * 20)); c.fillRect(s[0] * w, s[1] * h, 2, 2); }
      c.globalAlpha = 1;
    }
    // sun & moon on an arc
    var ang = G.t < 0.62 ? (G.t / 0.62) : 1, sx = lerp(0.08, 0.92, ang) * w, sy = h * (0.5 - 0.42 * Math.sin(ang * Math.PI));
    if (G.t < 0.66) { c.fillStyle = '#fff3a0'; c.beginPath(); c.arc(sx, sy, h * 0.055, 0, 6.283); c.fill(); c.fillStyle = 'rgba(255,240,150,0.25)'; c.beginPath(); c.arc(sx, sy, h * 0.09, 0, 6.283); c.fill(); }
    var mt = G.t >= 0.5 ? (G.t - 0.5) / 0.5 : (G.t + 0.5) / 0.5 * 0, mx = lerp(0.1, 0.9, clamp(mt, 0, 1)) * w, my = h * (0.45 - 0.35 * Math.sin(clamp(mt, 0, 1) * Math.PI));
    if (G.t >= 0.55 || G.t < 0.04) { c.globalAlpha = 1 - dl; c.fillStyle = '#eef2ff'; c.beginPath(); c.arc(mx, my, h * 0.05, 0, 6.283); c.fill(); c.fillStyle = '#cfd6f0'; c.beginPath(); c.arc(mx - 6, my - 4, h * 0.011, 0, 6.283); c.arc(mx + 7, my + 5, h * 0.015, 0, 6.283); c.fill(); c.globalAlpha = 1; }
    // far hills
    var T = UI.T, cx = G.camX * T;
    [['#7fb2c8', '#27385f', 0.15, 0.2, 0.56], ['#5f9c6a', '#1b2a45', 0.3, 0.14, 0.64]].forEach(function (L) {
      c.fillStyle = mixHex(L[1], L[0], dl); c.beginPath(); c.moveTo(0, h);
      for (var x = 0; x <= w; x += 16) { var wx = (x + cx * L[2]) / 220; c.lineTo(x, h * L[4] - Math.sin(wx * 2.1) * h * L[3] * 0.5 - Math.sin(wx * 5.3 + 1) * h * 0.03 - ((G.camY + 6) * T * 0.05)); }
      c.lineTo(w, h); c.fill();
    });
    // clouds
    c.fillStyle = 'rgba(255,255,255,' + (0.15 + 0.7 * dl) + ')';
    for (var k = 0; k < 6; k++) { var cxp = ((k * 330 + G.time * 6 - cx * 0.2) % (w + 300) + (w + 300)) % (w + 300) - 150, cyp = h * (0.12 + (k % 3) * 0.1) - (G.camY + 6) * T * 0.1; c.fillRect(cxp, cyp, 90, 14); c.fillRect(cxp + 14, cyp - 10, 52, 12); c.fillRect(cxp + 30, cyp + 12, 70, 8); }
  }
  function drawHuman(c, T, sx, sy, p) {
    // sx = center x px, sy = feet y px
    var u = T / 16, f = p.face, walk = Math.abs(p.vx) > 0.5 && p.onGround ? Math.sin(p.anim * 3) : 0;
    var blink = p.inv > 0 && Math.floor(G.time * 14) % 2 === 0;
    if (blink) c.globalAlpha = 0.45;
    var legW = 4 * u;
    c.fillStyle = '#3b3f9a'; c.fillRect(sx - 4 * u + walk * 3 * u * -1, sy - 9 * u, legW, 9 * u); c.fillRect(sx + 0 * u + walk * 3 * u, sy - 9 * u, legW, 9 * u);
    c.fillStyle = '#2a2a33'; c.fillRect(sx - 4 * u - walk * 3 * u, sy - 2 * u, legW, 2 * u); c.fillRect(sx + walk * 3 * u, sy - 2 * u, legW, 2 * u);
    var shirt = p.remote ? p.color : (MP ? PCOL[MP.myCi] : null);
    c.fillStyle = shirt || '#2f86f6'; c.fillRect(sx - 4.5 * u, sy - 19 * u, 9 * u, 10 * u);
    c.fillStyle = shirt ? 'rgba(255,255,255,0.4)' : '#5aa4ff'; c.fillRect(sx - 4.5 * u, sy - 19 * u, 9 * u, 2 * u);
    c.fillStyle = '#f1c9a0'; c.fillRect(sx - 4.5 * u, sy - 28.8 * u, 9 * u, 9 * u);
    c.fillStyle = '#5a3a22'; c.fillRect(sx - 5 * u, sy - 29.5 * u, 10 * u, 3 * u); c.fillRect(f > 0 ? sx - 5 * u : sx + 2 * u, sy - 29 * u, 3 * u, 6 * u);
    c.fillStyle = '#fff'; c.fillRect(sx + (f > 0 ? 0.5 : -3.5) * u, sy - 25 * u, 3 * u, 2.4 * u);
    c.fillStyle = '#1a1a40'; c.fillRect(sx + (f > 0 ? 1.8 : -3.5) * u, sy - 24.8 * u, 1.7 * u, 2 * u);
    c.fillStyle = '#d07a5a'; c.fillRect(sx + (f > 0 ? 0.5 : -2.5) * u, sy - 22 * u, 2 * u, 0.8 * u);
    // arm + tool
    var sw = p.swing > 0 ? Math.sin((1 - p.swing / 0.25) * Math.PI) : 0;
    var ang = -0.5 + sw * 1.6;
    c.save(); c.translate(sx + f * 2 * u, sy - 17 * u); c.scale(f, 1); c.rotate(ang);
    c.fillStyle = '#f1c9a0'; c.fillRect(0, -1.5 * u, 3 * u, 7 * u);
    var holdSword = p.remote ? !!p.hs : holdingSword(p);
    c.imageSmoothingEnabled = false;
    c.translate(2 * u, 6.5 * u); c.rotate(0.35);
    c.drawImage(holdSword ? toolTex('sword', p.remote ? p.swd : G.sword) : toolTex('pick', p.remote ? p.pk : G.pick), -1 * u, -11 * u, 13 * u, 13 * u);
    c.restore();
    c.globalAlpha = 1;
  }
  function drawZombie(c, T, sx, sy, m) {
    var u = T / 16, w = Math.sin(m.anim * 6) * 2.2 * u, f = m.face;
    if (m.hurtT > 0) c.globalAlpha = 0.6;
    c.fillStyle = '#2f4a9a'; c.fillRect(sx - 4 * u + w * -1, sy - 9 * u, 4 * u, 9 * u); c.fillRect(sx + w, sy - 9 * u, 4 * u, 9 * u);
    c.fillStyle = '#3aa8a0'; c.fillRect(sx - 4.5 * u, sy - 19 * u, 9 * u, 10 * u);
    c.fillStyle = '#6fbf55'; c.fillRect(sx - 4.5 * u, sy - 28.8 * u, 9 * u, 9 * u);
    c.fillStyle = '#4a9a3a'; c.fillRect(sx - 4.5 * u, sy - 28.8 * u, 9 * u, 1.5 * u);
    c.fillStyle = '#fff'; c.fillRect(sx + (f > 0 ? -1 : -4) * u, sy - 25.5 * u, 2.6 * u, 2.6 * u); c.fillRect(sx + (f > 0 ? 2.4 : -0.4) * u, sy - 25.5 * u, 2.6 * u, 2.6 * u);
    c.fillStyle = '#c1121f'; c.fillRect(sx + (f > 0 ? -0.3 : -3.3) * u, sy - 24.8 * u, 1.5 * u, 1.6 * u); c.fillRect(sx + (f > 0 ? 3.2 : 0.4) * u, sy - 24.8 * u, 1.5 * u, 1.6 * u);
    c.fillStyle = '#2d5a24'; c.fillRect(sx - 2 * u, sy - 21.5 * u, 4 * u, 1.2 * u);
    c.fillStyle = '#6fbf55'; c.fillRect(sx + (f > 0 ? 3 : -11) * u, sy - 18 * u + Math.sin(m.anim * 6) * u, 8 * u, 3 * u);
    c.globalAlpha = 1;
  }
  function drawSlime(c, T, sx, sy, m) {
    var u = T / 16, sq = m.onGround ? 1 + Math.sin(m.anim * 5) * 0.05 : 1 - clamp(m.vy, -8, 8) * 0.02;
    var w = 13 * u * (2 - sq), h = 11 * u * sq;
    if (m.hurtT > 0) c.globalAlpha = 0.6;
    c.fillStyle = '#4fcf4f'; c.beginPath(); c.moveTo(sx - w / 2, sy); c.quadraticCurveTo(sx - w / 2, sy - h * 1.15, sx, sy - h * 1.1); c.quadraticCurveTo(sx + w / 2, sy - h * 1.15, sx + w / 2, sy); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(sx - w * 0.3, sy - h * 0.85, w * 0.22, h * 0.2);
    c.fillStyle = '#17361a'; c.fillRect(sx - w * 0.22, sy - h * 0.6, 2.4 * u, 3 * u); c.fillRect(sx + w * 0.1, sy - h * 0.6, 2.4 * u, 3 * u);
    c.fillStyle = '#fff'; c.fillRect(sx - w * 0.22 + (m.face > 0 ? u : 0), sy - h * 0.58, u, u); c.fillRect(sx + w * 0.1 + (m.face > 0 ? u : 0), sy - h * 0.58, u, u);
    c.globalAlpha = 1;
  }
  function render() {
    var c = UI.ctx, w = UI.canvas.width, h = UI.canvas.height, T = UI.T;
    c.imageSmoothingEnabled = false;
    drawSky(c, w, h);
    var cx = Math.round(G.camX * T), cy = Math.round(G.camY * T);
    var x0 = Math.floor(cx / T), x1 = Math.ceil((cx + w) / T), y0 = Math.max(0, Math.floor(cy / T)), y1 = Math.min(H - 1, Math.ceil((cy + h) / T));
    var lights = [], now = G.time;
    for (var y = y0; y <= y1; y++) for (var x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
      var b = G.world[y * W + x], sx = x * T - cx, sy = y * T - cy;
      if (b === AIR) {
        if (y > G.surf[x]) { var sh = hash2(x, y); c.fillStyle = sh < 0.33 ? '#2e241d' : sh < 0.66 ? '#33281f' : '#2a2019'; c.fillRect(sx, sy, T, T); }
        continue;
      }
      if (b === WATER) {
        var above = y > 0 ? G.world[(y - 1) * W + x] : AIR;
        c.fillStyle = 'rgba(48,128,255,0.55)'; c.fillRect(sx, sy, T, T);
        if (above !== WATER) { c.fillStyle = 'rgba(190,225,255,0.8)'; c.fillRect(sx, sy + Math.sin(now * 3 + x) * 2 + 2, T, 3); }
        continue;
      }
      if (b === TORCH || b === CHEST) { if (y > G.surf[x]) { c.fillStyle = '#2e241d'; c.fillRect(sx, sy, T, T); } }
      c.drawImage(tex(b), sx, sy, T, T);
      var def = BLOCKS[b];
      if (def.light) lights.push([x + 0.5, y + 0.5, def.light]);
      if (b === TORCH) { c.fillStyle = 'rgba(255,200,80,' + (0.25 + 0.15 * Math.sin(now * 12 + x)) + ')'; c.fillRect(sx + T * 0.3, sy + T * 0.1, T * 0.4, T * 0.4); }
      if (def.ore || b === CHEST) {
        var ph = (now * 0.9 + hash2(x, y) * 7) % 3;
        if (ph < 0.7) {
          var a = Math.sin(ph / 0.7 * Math.PI), px = sx + hash2(y, x) * T * 0.7 + T * 0.1, py = sy + hash2(x + 5, y) * T * 0.7 + T * 0.1, r = T * 0.14 * a + 1;
          c.fillStyle = 'rgba(255,255,255,' + a + ')'; c.fillRect(px - r, py - 1, r * 2, 2); c.fillRect(px - 1, py - r, 2, r * 2);
        }
      }
      if (b === CHEST) { c.fillStyle = 'rgba(255,230,100,' + (0.12 + 0.1 * Math.sin(now * 5)) + ')'; c.beginPath(); c.arc(sx + T / 2, sy + T / 2, T * 0.75, 0, 6.283); c.fill(); }
    }
    if (y1 >= H - 1) { c.fillStyle = '#07070b'; c.fillRect(0, H * T - cy, w, h); }
    // mining crack + target outline
    if (G.mining && G.mining.need < 90 && G.mining.p > 0) {
      var st = clamp(Math.floor(G.mining.p / G.mining.need * 5), 0, 4), mx = G.mining.x * T - cx, my = G.mining.y * T - cy;
      c.strokeStyle = 'rgba(0,0,0,0.65)'; c.lineWidth = Math.max(1, T / 14);
      c.beginPath(); var rr = mulberry32(G.mining.x * 31 + G.mining.y);
      for (var s = 0; s <= st; s++) { c.moveTo(mx + T * 0.5, my + T * 0.5); c.lineTo(mx + rr() * T, my + rr() * T); c.lineTo(mx + rr() * T, my + rr() * T); }
      c.stroke();
      c.fillStyle = 'rgba(0,0,0,' + (0.08 * (st + 1)) + ')'; c.fillRect(mx, my, T, T);
    }
    if (inputMode === 'key' && !G.paused) drawKeyCursor(c, T, cx, cy);
    if (ptr.has && !G.paused && inputMode !== 'key') {
      var at = aimTile(), okR = inReach(at.x, at.y);
      if (at.x >= 0 && at.x < W && at.y >= 0 && at.y < H && (!('ontouchstart' in global) || ptr.down)) {
        c.strokeStyle = okR ? 'rgba(255,255,255,0.9)' : 'rgba(255,90,90,0.7)'; c.lineWidth = 2; c.strokeRect(at.x * T - cx + 1, at.y * T - cy + 1, T - 2, T - 2);
      }
    }
    // entities
    G.mobs.forEach(function (m) { var sx = m.x * T - cx, sy = m.y * T - cy; if (m.type === 'zombie') drawZombie(c, T, sx, sy, m); else drawSlime(c, T, sx, sy, m);
      if (m.hp < m.maxhp) { var bw = T * 0.9, bx = sx - bw / 2, by = sy - m.h * T - 8; c.fillStyle = '#000'; c.fillRect(bx - 1, by - 1, bw + 2, 6); c.fillStyle = '#ff4d4d'; c.fillRect(bx, by, bw * m.hp / m.maxhp, 4); } });
    mpDrawPlayers(c, T, cx, cy);
    drawHuman(c, T, G.player.x * T - cx, G.player.y * T - cy, G.player);
    // particles
    G.particles.forEach(function (q) { c.globalAlpha = clamp(q.life * 2, 0, 1); c.fillStyle = q.color; var s = q.size * T; c.fillRect(q.x * T - cx - s / 2, q.y * T - cy - s / 2, s, s); });
    c.globalAlpha = 1;
    // floating text
    c.font = 'bold ' + Math.round(T * 0.42) + 'px system-ui, sans-serif'; c.textAlign = 'center';
    G.floats.forEach(function (f) { c.globalAlpha = clamp(f.life / 0.5, 0, 1); c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText(f.text, f.x * T - cx, f.y * T - cy); c.fillStyle = f.color; c.fillText(f.text, f.x * T - cx, f.y * T - cy); });
    c.globalAlpha = 1;
    // darkness / lighting
    var dl = daylight(G.t), p = G.player, sY = G.surf[clamp(Math.floor(p.x), 0, W - 1)];
    var nightDark = (1 - dl) * 0.7, depthDark = clamp((p.y - sY - 3) / 12, 0, 1) * 0.82;
    var amb = Math.max(nightDark, depthDark);
    if (amb > 0.02) {
      var dc = UI.dark.getContext('2d');
      dc.globalCompositeOperation = 'source-over'; dc.clearRect(0, 0, w, h);
      dc.fillStyle = 'rgba(3,6,22,' + amb + ')'; dc.fillRect(0, 0, w, h);
      dc.globalCompositeOperation = 'destination-out';
      function hole(wx, wy, r, str) {
        var sx = wx * T - cx, sy = wy * T - cy, rad = r * T, g2 = dc.createRadialGradient(sx, sy, rad * 0.08, sx, sy, rad);
        g2.addColorStop(0, 'rgba(0,0,0,' + str + ')'); g2.addColorStop(0.55, 'rgba(0,0,0,' + str * 0.55 + ')'); g2.addColorStop(1, 'rgba(0,0,0,0)');
        dc.fillStyle = g2; dc.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
      }
      hole(p.x, p.y - 1, 5.2, 1);
      mpEach(function (q) { if (q.has) hole(q.x, q.y - 1, 4.2, 1); });
      lights.forEach(function (L) { hole(L[0], L[1], L[2], 1); });
      c.drawImage(UI.dark, 0, 0);
      // warm glow tint near torches
      c.globalCompositeOperation = 'lighter';
      lights.forEach(function (L) { var sx = L[0] * T - cx, sy = L[1] * T - cy, g3 = c.createRadialGradient(sx, sy, 0, sx, sy, L[2] * T * 0.6); g3.addColorStop(0, 'rgba(255,170,60,' + 0.16 * amb + ')'); g3.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = g3; c.fillRect(sx - L[2] * T, sy - L[2] * T, L[2] * T * 2, L[2] * T * 2); });
      c.globalCompositeOperation = 'source-over';
      // re-draw ore sparkles above darkness so they pop in the dark
      for (y = y0; y <= y1; y++) for (x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
        var bb = G.world[y * W + x]; if (!BLOCKS[bb] || !BLOCKS[bb].ore) continue;
        if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) > 11) continue;
        var ph2 = (now * 0.9 + hash2(x, y) * 7) % 3; if (ph2 > 0.7) continue;
        var a2 = Math.sin(ph2 / 0.7 * Math.PI), sx2 = x * T - cx + T / 2, sy2 = y * T - cy + T / 2, r2 = T * 0.18 * a2 + 1;
        c.fillStyle = 'rgba(255,255,255,' + 0.9 * a2 + ')'; c.fillRect(sx2 - r2, sy2 - 1, r2 * 2, 2); c.fillRect(sx2 - 1, sy2 - r2, 2, r2 * 2);
      }
    }
    mpDrawTags(c, T, cx, cy);
    if (G.hurtFlash > 0) { c.fillStyle = 'rgba(255,0,0,' + clamp(G.hurtFlash, 0, 0.35) * 0.9 + ')'; c.fillRect(0, 0, w, h); }
  }

  // Tron-cyan target outline for keyboard play: shows what F (dig / fight) and E (place) will act on.
  function keyCursorInfo() {
    var aim = keyAim(), p = G.player;
    var mob = aim === 'front' ? mobNear(p.face, 2.4) : null;
    var dig = keyDigTarget(aim), place = null, key = HOTBAR[G.sel];
    if (key !== 'apple' && have(key)) place = keyPlaceTarget(aim);
    return { aim: aim, mob: mob, dig: dig, place: place };
  }
  function drawKeyCursor(c, T, cx, cy) {
    var info = keyCursorInfo(), t = performance.now() / 1000, pulse = 0.65 + 0.35 * Math.sin(t * 6);
    c.save();
    if (info.place && (aimHeld() ? placeHeld() : true)) {
      var pb = getB(G, info.place.x, info.place.y);
      if ((pb === AIR || pb === WATER) && inReach(info.place.x, info.place.y) && !(info.dig && info.dig.x === info.place.x && info.dig.y === info.place.y)) {
        c.strokeStyle = 'rgba(255,138,31,0.85)'; c.lineWidth = 2; c.setLineDash([5, 4]);
        c.strokeRect(info.place.x * T - cx + 2, info.place.y * T - cy + 2, T - 4, T - 4); c.setLineDash([]);
      }
    }
    if (info.mob) {
      var m = info.mob; c.strokeStyle = 'rgba(255,60,90,' + pulse + ')'; c.shadowColor = '#ff2bd6'; c.shadowBlur = 10; c.lineWidth = 3;
      c.strokeRect((m.x - m.w / 2) * T - cx - 2, (m.y - m.h) * T - cy - 2, m.w * T + 4, m.h * T + 4);
    } else {
      var d = info.dig, solid = getB(G, d.x, d.y) !== AIR && getB(G, d.x, d.y) !== WATER, ok = inReach(d.x, d.y);
      var x = d.x * T - cx, y = d.y * T - cy;
      c.shadowColor = '#00e5ff'; c.shadowBlur = solid ? 12 : 4;
      c.strokeStyle = ok ? 'rgba(0,229,255,' + (solid ? pulse : 0.35) + ')' : 'rgba(255,90,90,0.7)'; c.lineWidth = solid ? 3 : 2;
      c.strokeRect(x + 1.5, y + 1.5, T - 3, T - 3);
      if (solid) { c.shadowBlur = 0; c.fillStyle = 'rgba(0,229,255,0.12)'; c.fillRect(x + 2, y + 2, T - 4, T - 4); }
      if (info.aim !== 'front') { c.shadowBlur = 0; c.fillStyle = '#00e5ff'; c.font = 'bold ' + Math.round(T * 0.5) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(info.aim === 'up' ? '▲' : '▼', x + T / 2, y + T / 2); }
    }
    c.restore();
  }


  /* ---------- multiplayer: "Play together" (host + 4-digit code, PeerJS / WebRTC, host is the boss) ----------
     Host's world is the shared world. Clients send intents (break / place / hit); the host checks them and
     broadcasts block edits, mob snapshots (~12 Hz) and player snapshots. Each kid keeps their own backpack:
     a joiner's inventory/tools/goals come along and go home with them, but their solo WORLD is never touched. */
  var PEER_VER = '1.5.5', PEER_SRI = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
  var PEER_SRC = ['https://unpkg.com/peerjs@' + PEER_VER + '/dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@' + PEER_VER + '/dist/peerjs.min.js'];
  var MP_PREFIX = 'klab-bq-', MP_MAX = 4, MP_PROTO = 1, CODE_CH = '123456789', CODE_LEN = 4;
  var PCOL = ['#ff8a1f', '#00e5ff', '#ff4fd8', '#39ff88'];
  var BACKPACK = ['inv', 'pick', 'sword', 'sel', 'flags', 'stats', 'goals', 'muted'];
  var MP = null;
  var mpUI = { view: 'menu', msg: '', err: '', code: '' };
  var mpToken = 0, peerLoading = null;
  var BLOCK_ITEM = {}; Object.keys(ITEM_BLOCK).forEach(function (k) { BLOCK_ITEM[ITEM_BLOCK[k]] = k; });

  function r2(v) { return Math.round(v * 100) / 100; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cleanName(s) { s = String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16); return s || 'Friend'; }
  function cleanAv(s) { s = String(s == null ? '' : s).replace(/[\u0000-\u001f<>&"']/g, ''); return Array.from(s).slice(0, 2).join(''); }
  function myName() { return cleanName(opts.playerName || 'Player'); }
  function myAv() { return cleanAv(opts.playerAvatar || ''); }
  function PeerCtor() { return global.Peer || (global.peerjs && global.peerjs.Peer) || null; }
  function loadPeerLib() {
    if (PeerCtor()) return Promise.resolve(PeerCtor());
    if (peerLoading) return peerLoading;
    peerLoading = new Promise(function (res, rej) {
      var i = 0;
      function next() {
        if (i >= PEER_SRC.length) { peerLoading = null; rej(new Error('cdn')); return; }
        var s = document.createElement('script'), done = false;
        s.src = (global.BQ_PEER_SRC && i === 0) ? global.BQ_PEER_SRC : PEER_SRC[i];
        if (!(global.BQ_PEER_SRC && i === 0)) { s.integrity = PEER_SRI; s.crossOrigin = 'anonymous'; }
        i++;
        s.async = true;
        var to = setTimeout(function () { if (!done) { done = true; if (s.parentNode) s.parentNode.removeChild(s); next(); } }, 12000);
        s.onload = function () { if (done) return; done = true; clearTimeout(to); if (PeerCtor()) res(PeerCtor()); else next(); };
        s.onerror = function () { if (done) return; done = true; clearTimeout(to); if (s.parentNode) s.parentNode.removeChild(s); next(); };
        document.head.appendChild(s);
      }
      next();
    });
    return peerLoading;
  }
  function peerOpts() {
    var o = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun2.l.google.com:19302' }] } };
    try { // test / dev only: ?peerhost=localhost:9000 uses a local PeerJS server instead of the free public broker
      var q = new URLSearchParams(global.location.search).get('peerhost');
      if (q && /^(localhost|127\.0\.0\.1):\d{2,5}$/.test(q)) { var hp = q.split(':'); o.host = hp[0]; o.port = +hp[1]; o.path = '/'; o.secure = false; }
    } catch (e) {}
    if (global.BQ_PEER_OPTS && typeof global.BQ_PEER_OPTS === 'object') Object.assign(o, global.BQ_PEER_OPTS);
    return o;
  }
  function newCode() { var s = ''; for (var i = 0; i < CODE_LEN; i++) s += CODE_CH[(Math.random() * CODE_CH.length) | 0]; return s; }
  function mkPlayer(id, name, av) {
    return { id: id, name: cleanName(name), av: cleanAv(av), ci: id % PCOL.length, color: PCOL[id % PCOL.length], remote: true, has: false,
      x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, face: 1, onGround: true, anim: 0, swing: 0, hs: 0, pk: 0, swd: 0, mine: 0, hp: 10, w: 0.7, h: 1.8, hinv: 0, age: 0, seen: performance.now(), emo: null };
  }
  function mkMP(role, peer, code) { return { role: role, peer: peer, code: code, myId: 0, myCi: 0, players: {}, conn: null, sendT: 0, snapT: 0, chkT: 1, outEdits: [], loading: false, hostName: '', lastHost: performance.now() }; }
  function mpEach(fn) { if (!MP) return; Object.keys(MP.players).forEach(function (k) { fn(MP.players[k]); }); }
  function mpCount() { return MP ? 1 + Object.keys(MP.players).length : 0; }
  function sendC(conn, msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) {} }
  function mpSend(msg) { if (MP && MP.role === 'client') sendC(MP.conn, msg); }
  function mpBroadcast(msg) { if (MP && MP.role === 'host') mpEach(function (q) { sendC(q.conn, msg); }); }
  function mobById(id) { for (var i = 0; i < G.mobs.length; i++) if (G.mobs[i].id === id) return G.mobs[i]; return null; }
  function holdingSword(p) { return G.mobs.some(function (m) { return Math.abs(m.x - p.x) < 3; }) || G.atkCd > 0.1; }
  function myRow() {
    var p = G.player, mi = G.mining && G.mining.need < 90 && G.mining.p > 0 ? [G.mining.x, G.mining.y, Math.round(G.mining.p / G.mining.need * 100)] : 0;
    return [MP ? MP.myId : 0, r2(p.x), r2(p.y), r2(p.vx), r2(p.vy), p.face, p.onGround ? 1 : 0, p.swing > 0 ? 1 : 0, holdingSword(p) ? 1 : 0, G.pick, G.sword, mi, p.hp];
  }
  function mpSetRow(q, r) {
    var x = +r[1], y = +r[2]; if (!isFinite(x) || !isFinite(y)) return;
    x = clamp(x, 0, W); y = clamp(y, -4, H + 2);
    if (!q.has || Math.abs(x - q.x) > 4 || Math.abs(y - q.y) > 4) { q.x = x; q.y = y; }
    q.has = true; q.tx = x; q.ty = y; q.vx = clamp(+r[3] || 0, -30, 30); q.vy = clamp(+r[4] || 0, -30, 30); q.face = r[5] < 0 ? -1 : 1; q.onGround = !!r[6];
    if (r[7]) q.swing = Math.max(q.swing, 0.2); q.hs = r[8] ? 1 : 0; q.pk = clamp(r[9] | 0, 0, 4); q.swd = clamp(r[10] | 0, 0, 4);
    q.mine = Array.isArray(r[11]) ? [r[11][0] | 0, r[11][1] | 0, clamp(r[11][2] | 0, 0, 100)] : 0; q.hp = r[12] | 0; q.age = 0;
  }
  function mpSmooth(q, dt) {
    if (q.hinv > 0) q.hinv -= dt;
    if (q.swing > 0) q.swing -= dt;
    if (q.emo && (q.emo.t -= dt) <= 0) q.emo = null;
    if (!q.has) return;
    q.age += dt;
    if (q.age < 0.25) { q.tx += q.vx * dt; q.ty += q.vy * dt; }
    var k = Math.min(1, dt * 14); q.x += (q.tx - q.x) * k; q.y += (q.ty - q.y) * k;
    q.anim += Math.abs(q.vx) * dt * 1.8;
  }
  function mpNear(q, x, y, extra) { var dx = x + 0.5 - q.tx, dy = y + 0.5 - (q.ty - 0.9); return Math.sqrt(dx * dx + dy * dy) <= REACH + (extra || 1.6); }
  function rosterRows() {
    var a = [[MP.myId, myName(), myAv()]];
    mpEach(function (q) { a.push([q.id, q.name, q.av]); });
    return a;
  }
  function mpRosterList() {
    if (!MP) return [];
    var list = [{ id: MP.myId, name: myName(), av: myAv(), me: true }];
    mpEach(function (q) { if (q.id !== MP.myId) list.push({ id: q.id, name: q.name, av: q.av }); });
    return list.sort(function (a, b) { return a.id - b.id; });
  }
  function mpAfterChange() { UI.mpSig = ''; if (UI.panel === 'mp') renderPanel(); }

  /* --- failures / messages --- */
  var MP_ERR = {
    cdn: 'Couldn’t connect. Check the internet and try again.',
    broker: 'Couldn’t connect. Check the internet and try again.',
    timeout: 'Couldn’t connect. Check the code and the internet, then try again.',
    nocode: 'No game found with that code. Check the numbers!',
    full: 'That game is full (4 players max).',
    closed: 'Couldn’t connect. Try again.',
    version: 'That game needs a page refresh. Both players: pull down to refresh.'
  };
  function mpFail(why, code) {
    mpUI.view = why === 'nocode' || why === 'timeout' ? 'join' : 'menu';
    mpUI.err = '😕 ' + (MP_ERR[why] || MP_ERR.closed) + (why === 'nocode' && code ? ' (' + code + ')' : '');
    if (UI && UI.panel !== 'mp' && UI.panelWrap && !lockShown()) togglePanel('mp'); else if (UI) renderPanel();
  }

  /* --- hosting --- */
  function mpHost() {
    if (MP || !G || lockShown()) return;
    var tok = ++mpToken;
    mpUI.view = 'busy'; mpUI.msg = 'Making a game…'; mpUI.err = ''; renderPanel();
    loadPeerLib().then(function (Peer) {
      var tries = 0;
      function attempt() {
        if (tok !== mpToken || !G) return;
        var code = newCode(), peer, opened = false, dead = false;
        try { peer = new Peer(MP_PREFIX + code, peerOpts()); } catch (e) { mpFail('broker'); return; }
        var to = setTimeout(function () { if (!opened) { dead = true; try { peer.destroy(); } catch (e) {} if (tok === mpToken) mpFail('broker'); } }, 15000);
        peer.on('open', function () {
          if (dead) return;
          opened = true; clearTimeout(to);
          if (tok !== mpToken || !G || MP) { try { peer.destroy(); } catch (e) {} return; }
          MP = mkMP('host', peer, code);
          mpUI.view = 'host'; mpUI.err = '';
          peer.on('connection', mpOnConn);
          mpAfterChange();
          sfx('ach');
        });
        peer.on('error', function (err) {
          var t = err && err.type;
          if (!opened) {
            if (dead) return; dead = true; clearTimeout(to); try { peer.destroy(); } catch (e) {}
            if (t === 'unavailable-id' && tries++ < 4) attempt(); else if (tok === mpToken) mpFail('broker');
          }
          // after we're open: lost the broker only stops NEW friends from joining; current players keep playing
        });
        peer.on('disconnected', function () { setTimeout(function () { try { if (MP && MP.peer === peer && !peer.destroyed) peer.reconnect(); } catch (e) {} }, 1500); });
      }
      attempt();
    }).catch(function () { if (tok === mpToken) mpFail('cdn'); });
  }
  function mpOnConn(conn) {
    if (!MP || MP.role !== 'host') { try { conn.close(); } catch (e) {} return; }
    var t = setTimeout(function () { if (conn._bqId == null) { try { conn.close(); } catch (e) {} } }, 15000);
    conn.on('data', function (d) { mpHostRecv(conn, d); });
    conn.on('close', function () { clearTimeout(t); mpDropConn(conn, 'left'); });
    conn.on('error', function () { mpDropConn(conn, 'left'); });
  }
  function mpWorldEdits() { var e = [], n = G.world.length; for (var i = 0; i < n; i++) if (G.world[i] !== G.base[i]) e.push(i, G.world[i]); return e; }
  function mpHostRecv(conn, d) {
    if (!MP || MP.role !== 'host' || !G || !d || typeof d !== 'object') return;
    var q = conn._bqId != null ? MP.players[conn._bqId] : null;
    if (d.t === 'hi') {
      if (q) return;
      if (d.v !== MP_PROTO) { sendC(conn, { t: 'full', why: 'version' }); setTimeout(function () { try { conn.close(); } catch (e) {} }, 500); return; }
      if (mpCount() >= MP_MAX) { sendC(conn, { t: 'full' }); setTimeout(function () { try { conn.close(); } catch (e) {} }, 500); return; }
      var id = 1; while (MP.players[id]) id++;
      conn._bqId = id;
      q = MP.players[id] = mkPlayer(id, d.n, d.a); q.conn = conn;
      mpFlushEdits();
      sendC(conn, { t: 'w', v: MP_PROTO, you: id, seed: G.seed, sx: r2(G.spawn.x), sy: r2(G.spawn.y), hx: r2(G.player.x), hy: r2(G.player.y), tm: G.t, d: G.day, host: myName() });
      var e = mpWorldEdits();
      for (var k = 0; k < e.length; k += 6000) sendC(conn, { t: 'e', l: e.slice(k, k + 6000) });
      sendC(conn, { t: 'r' });
      mpBroadcast({ t: 'ro', l: rosterRows() });
      MP.snapT = 0;
      toast('👋', q.name + ' joined!', ''); sfx('ach');
      mpAfterChange();
      return;
    }
    if (!q) return;
    q.seen = performance.now();
    if (d.t === 'p' && Array.isArray(d.r)) mpSetRow(q, d.r);
    else if (d.t === 'brk') hostRemoteBreak(q, d.x | 0, d.y | 0);
    else if (d.t === 'plc') hostRemotePlace(q, d.x | 0, d.y | 0, d.id | 0);
    else if (d.t === 'hit') hostRemoteHit(q, d.id | 0, d.d | 0);
    else if (d.t === 'emo') mpEmote(q, d.e, true);
    else if (d.t === 'bye') mpDropConn(conn, d.why === 'time' ? 'time' : 'left');
  }
  function mpDropConn(conn, why) {
    if (!MP || MP.role !== 'host' || conn._bqId == null) return;
    var q = MP.players[conn._bqId]; if (!q || q.conn !== conn) return;
    delete MP.players[conn._bqId];
    try { conn.close(); } catch (e) {}
    mpBroadcast({ t: 'ro', l: rosterRows() });
    if (why === 'time') toast('🧠', q.name + '’s play time is up!', 'Off to brain training.'); else toast('👋', q.name + ' left the game', '');
    mpAfterChange();
  }
  function hostRemoteBreak(q, x, y) {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    var b = getB(G, x, y), def = BLOCKS[b];
    var ok = def && b !== AIR && !def.liquid && !def.unbreakable && !def.chest && def.tier <= q.pk && mpNear(q, x, y);
    if (!ok) { sendC(q.conn, { t: 'e', l: [y * W + x, b] }); return; }
    setB(G, x, y, AIR);
    if (G.mining && G.mining.x === x && G.mining.y === y) G.mining = null;
    burst(x + 0.5, y + 0.5, blockColor(b), 8, 4);
    var above = getB(G, x, y - 1);
    if (above === TORCH && !isSolid(G, x - 1, y - 1) && !isSolid(G, x + 1, y - 1)) setB(G, x, y - 1, AIR);
  }
  function hostRemotePlace(q, x, y, id) {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    var cur = getB(G, x, y), okId = !!BLOCK_ITEM[id] && BLOCKS[id];
    var sup = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { var nb = getB(G, x + d[0], y + d[1]); return nb !== AIR && nb !== WATER && !BLOCKS[nb].chest; });
    var blocked = false;
    if (okId && BLOCKS[id].solid) {
      var hit = function (e) { return x + 1 > e.x - 0.35 && x < e.x + 0.35 && y + 1 > e.y - 1.8 && y < e.y; };
      blocked = hit(G.player);
      mpEach(function (o) { if (o !== q && o.has && hit({ x: o.tx, y: o.ty })) blocked = true; });
    }
    if (!okId || (cur !== AIR && cur !== WATER) || !sup || blocked || !mpNear(q, x, y)) { sendC(q.conn, { t: 'no', x: x, y: y, id: id, b: cur }); return; }
    setB(G, x, y, id);
  }
  function hostRemoteHit(q, id, dmg) {
    var m = mobById(id); if (!m) return;
    if (Math.hypot(m.x - q.tx, (m.y - m.h / 2) - (q.ty - 0.9)) > REACH + 2) return;
    dmg = clamp(dmg, 1, SWORD_DMG[q.swd] || 1);
    m.hp -= dmg; m.hurtT = 0.3;
    var dir = m.x >= q.tx ? 1 : -1; m.vx = dir * 6; m.vy = -5;
    burst(m.x, m.y - m.h / 2, m.type === 'slime' ? '#7be36a' : '#b5d96a', 6, 4);
    floatText(m.x, m.y - m.h - 0.2, '-' + dmg, '#ff7777');
    if (m.hp <= 0) {
      var i = G.mobs.indexOf(m); if (i >= 0) G.mobs.splice(i, 1);
      burst(m.x, m.y - m.h / 2, m.type === 'slime' ? '#7be36a' : '#6fbf55', 18, 5);
      if (Math.abs(m.x - G.player.x) < 16) sfx('poof');
      mpBroadcast({ t: 'k', id: m.id, by: q.id, x: r2(m.x), y: r2(m.y), ty: m.type === 'slime' ? 1 : 0 });
    }
  }
  function mpFlushEdits() { if (MP && MP.role === 'host' && MP.outEdits.length) { mpBroadcast({ t: 'e', l: MP.outEdits }); MP.outEdits = []; } }
  function mpSnapshot() {
    var mobs = G.mobs.map(function (m) { if (!m.id) m.id = G.mobSeq++; return [m.id, m.type === 'slime' ? 1 : 0, r2(m.x), r2(m.y), r2(m.vx), r2(m.vy), m.face, m.hp, m.maxhp, m.hurtT > 0 ? 1 : 0, m.onGround ? 1 : 0]; });
    var ps = [myRow()];
    mpEach(function (q) { if (q.has) ps.push([q.id, r2(q.tx), r2(q.ty), r2(q.vx), r2(q.vy), q.face, q.onGround ? 1 : 0, q.swing > 0 ? 1 : 0, q.hs, q.pk, q.swd, q.mine, q.hp]); });
    return { t: 's', tm: Math.round(G.t * 10000) / 10000, d: G.day, m: mobs, p: ps };
  }
  function mpHostEnd(why) {
    if (!MP || MP.role !== 'host') return;
    var m = MP; MP = null; mpToken++;
    var msg = { t: 'end', why: why || 'stop', n: myName() };
    Object.keys(m.players).forEach(function (k) { sendC(m.players[k].conn, msg); });
    setTimeout(function () { Object.keys(m.players).forEach(function (k) { try { m.players[k].conn.close(); } catch (e) {} }); try { m.peer.destroy(); } catch (e) {} }, 400);
    mpUI.view = 'menu'; mpUI.err = '';
    if (G && why !== 'gone') { G.dirty = true; }
    if (UI) mpAfterChange();
  }

  /* --- joining --- */
  function mpJoin(code) {
    code = String(code == null ? mpUI.code : code).replace(/\D/g, '').slice(0, CODE_LEN);
    mpUI.code = code;
    if (MP || !G || lockShown()) return;
    if (code.length !== CODE_LEN) { mpUI.view = 'join'; mpUI.err = '🔢 Type all ' + CODE_LEN + ' numbers'; renderPanel(); return; }
    var tok = ++mpToken;
    mpUI.view = 'busy'; mpUI.msg = 'Joining game ' + code + '…'; mpUI.err = ''; renderPanel();
    loadPeerLib().then(function (Peer) {
      if (tok !== mpToken || !G) return;
      var peer, conn = null, done = false, failed = false;
      try { peer = new Peer(peerOpts()); } catch (e) { mpFail('broker'); return; }
      var to = setTimeout(function () { fail('timeout'); }, 15000);
      function fail(why) { if (done || failed) return; failed = true; clearTimeout(to); try { peer.destroy(); } catch (e) {} if (tok === mpToken) mpFail(why, code); }
      peer.on('open', function () {
        if (failed) return;
        if (tok !== mpToken || !G) { fail('closed'); return; }
        conn = peer.connect(MP_PREFIX + code, { reliable: true, serialization: 'json' });
        conn.on('open', function () { sendC(conn, { t: 'hi', v: MP_PROTO, n: myName(), a: myAv() }); });
        conn.on('data', function (d) {
          if (!d || typeof d !== 'object' || failed) return;
          if (!done) {
            if (d.t === 'w') { if (tok !== mpToken || !G || MP || lockShown()) { fail('closed'); return; } done = true; clearTimeout(to); mpStartClient(peer, conn, code, d); }
            else if (d.t === 'full') fail(d.why === 'version' ? 'version' : 'full');
            return;
          }
          if (MP && MP.conn === conn) mpClientRecv(d);
        });
        conn.on('close', function () { if (!done) fail('closed'); else if (MP && MP.conn === conn) mpClientEnd('left'); });
        conn.on('error', function () { if (!done) fail('closed'); });
      });
      peer.on('error', function (err) {
        var t = err && err.type;
        if (!done) fail(t === 'peer-unavailable' ? 'nocode' : 'broker');
      });
    }).catch(function () { if (tok === mpToken) mpFail('cdn'); });
  }
  function mpStartClient(peer, conn, code, w) {
    saveNow(); // solo world saved one last time while we're still solo
    var solo = G, g = newGame(w.seed | 0);
    BACKPACK.forEach(function (k) { g[k] = solo[k]; });
    g.helpSeen = true; g.touchMode = solo.touchMode; g.player.hp = solo.player.hp;
    g.t = +w.tm || 0.02; g.day = w.d | 0 || 1; g.wasNight = daylight(g.t) < 0.3; g.warned1 = solo.warned1;
    if (isFinite(w.hx) && isFinite(w.hy)) { g.player.x = clamp(+w.hx + 0.8, 2, W - 2); g.player.y = clamp(+w.hy, 2, H - 2); }
    g.camX = g.player.x - 12; g.camY = g.player.y - 8; g.lastSave = performance.now();
    G = g;
    MP = mkMP('client', peer, code); MP.conn = conn; MP.myId = w.you | 0; MP.myCi = MP.myId % PCOL.length; MP.hostName = cleanName(w.host); MP.loading = true;
    MP.players[0] = mkPlayer(0, w.host, '');
    UI.hbSig = ''; UI.craftSig = ''; UI.goalSig = ''; UI.hSig = ''; UI.tSig = ''; UI.gSig = ''; UI.rSig = '';
    mpUI.view = 'joined'; mpUI.err = '';
    mpAfterChange();
  }
  function mpClientRecv(d) {
    if (!MP || !G) return;
    MP.lastHost = performance.now();
    var i, m, q;
    switch (d.t) {
      case 'e':
        if (!Array.isArray(d.l)) return;
        for (i = 0; i + 1 < d.l.length; i += 2) {
          var ix = d.l[i] | 0, id = d.l[i + 1] | 0;
          if (ix < 0 || ix >= G.world.length || (id !== AIR && !BLOCKS[id])) continue;
          G.world[ix] = id;
          if (G.mining && G.mining.y * W + G.mining.x === ix) G.mining = null;
        }
        break;
      case 'no': // host said no to a block we placed: undo it and give the block back
        if (getB(G, d.x | 0, d.y | 0) === (d.id | 0)) { var bb = d.b | 0; G.world[(d.y | 0) * W + (d.x | 0)] = BLOCKS[bb] || bb === AIR ? bb : AIR; }
        if (BLOCK_ITEM[d.id | 0]) addItem(BLOCK_ITEM[d.id | 0], 1);
        break;
      case 'r':
        MP.loading = false;
        var p = G.player, guard = 0; while (collides(G, p) && guard++ < 80) p.y -= 1;
        G.camX = p.x - 12; G.camY = p.y - 8;
        toast('👥', 'You joined ' + MP.hostName + '’s world!', 'Your backpack came with you.'); sfx('ach');
        mpAfterChange();
        break;
      case 'ro':
        if (!Array.isArray(d.l)) return;
        var keep = {};
        d.l.forEach(function (r) { var pid = r[0] | 0; if (pid === MP.myId) return; keep[pid] = 1; q = MP.players[pid]; if (!q) q = MP.players[pid] = mkPlayer(pid, r[1], r[2]); else { q.name = cleanName(r[1]); q.av = cleanAv(r[2]); } if (pid === 0) MP.hostName = q.name; });
        Object.keys(MP.players).forEach(function (k) { if (!keep[k]) delete MP.players[k]; });
        mpAfterChange();
        break;
      case 's':
        if (typeof d.tm === 'number') { var dtm = d.tm - G.t; if (Math.abs(dtm) > 0.003 && Math.abs(dtm) < 0.9) G.t = d.tm; else if (Math.abs(dtm) >= 0.9) G.t = d.tm; }
        if (d.d) G.day = d.d | 0;
        if (Array.isArray(d.m)) {
          var seen = {};
          d.m.forEach(function (r) {
            var mid = r[0] | 0; seen[mid] = 1; m = mobById(mid);
            if (!m) { var z = !r[1]; m = { id: mid, type: z ? 'zombie' : 'slime', x: +r[2], y: +r[3], tx: +r[2], ty: +r[3], vx: 0, vy: 0, w: z ? 0.7 : 0.9, h: z ? 1.8 : 0.85, hp: r[7], maxhp: r[8], face: 1, hurtT: 0, onGround: true, anim: Math.random() * 3, age: 0, remote: true }; G.mobs.push(m); }
            if (Math.abs(+r[2] - m.x) > 3 || Math.abs(+r[3] - m.y) > 3) { m.x = +r[2]; m.y = +r[3]; }
            m.tx = +r[2]; m.ty = +r[3]; m.vx = +r[4] || 0; m.vy = +r[5] || 0; m.face = r[6] < 0 ? -1 : 1; m.hp = r[7]; m.maxhp = r[8]; if (r[9]) m.hurtT = Math.max(m.hurtT, 0.12); m.onGround = !!r[10]; m.age = 0;
          });
          for (i = G.mobs.length - 1; i >= 0; i--) { m = G.mobs[i]; if (!seen[m.id]) { burst(m.x, m.y - m.h / 2, '#ffffff', 8, 3); G.mobs.splice(i, 1); } }
        }
        if (Array.isArray(d.p)) d.p.forEach(function (r) { var pid = r[0] | 0; if (pid === MP.myId) return; q = MP.players[pid]; if (!q) q = MP.players[pid] = mkPlayer(pid, '…', ''); mpSetRow(q, r); });
        break;
      case 'hurt': if (!MP.loading) hurtPlayer(clamp(d.n | 0, 1, 3), +d.fx || G.player.x); break;
      case 'k':
        m = mobById(d.id | 0); if (m) G.mobs.splice(G.mobs.indexOf(m), 1);
        var info = { x: +d.x || (m ? m.x : 0), y: +d.y || (m ? m.y : 0), h: m ? m.h : 1, type: d.ty ? 'slime' : 'zombie' };
        if ((d.by | 0) === MP.myId) rewardKill(info);
        else { burst(info.x, info.y - info.h / 2, info.type === 'slime' ? '#7be36a' : '#6fbf55', 18, 5); if (Math.abs(info.x - G.player.x) < 16) sfx('poof'); }
        break;
      case 'emo': q = MP.players[d.id | 0]; if (q) mpEmote(q, d.e, false); break;
      case 'end': mpClientEnd(d.why === 'time' ? 'time' : d.why === 'left' ? 'left' : 'stop'); break;
    }
  }
  function saveBackpack() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(saveKey()) || 'null'); } catch (e) { d = null; }
    if (!d || d.v !== 1 || typeof d.seed !== 'number' || !Array.isArray(d.edits)) d = { v: 1, seed: (Math.random() * 1e9) | 0, edits: [], t: 0.02, day: 1, helpSeen: true };
    BACKPACK.forEach(function (k) { d[k] = G[k]; });
    d.ts = Date.now();
    localStorage.setItem(saveKey(), JSON.stringify(d));
  }
  // Leave as a joiner: save the backpack, say bye, and go back to your own world.
  function mpClientEnd(why, stay) {
    if (!MP || MP.role !== 'client') return;
    try { saveBackpack(); } catch (e) {}
    var m = MP; MP = null; mpToken++;
    if (why === 'self' || why === 'time') sendC(m.conn, { t: 'bye', why: why });
    setTimeout(function () { try { m.conn.close(); } catch (e) {} try { m.peer.destroy(); } catch (e) {} }, 300);
    if (stay === 'stopping') { G = null; return; }
    G = loadGame(); G.helpSeen = true; G.lastSave = performance.now();
    G.warned1 = !!(global.PlayClock && PlayClock.left() <= PlayClock.WARN_AT);
    if (UI) {
      UI.hbSig = ''; UI.craftSig = ''; UI.goalSig = ''; UI.hSig = ''; UI.tSig = ''; UI.gSig = ''; UI.rSig = ''; UI.cSig = '';
      if (UI.muteBtn) UI.muteBtn.textContent = G.muted ? '🔇' : '🔊';
      var host = m.hostName || 'The host';
      var txt = why === 'time' && stay === 'locked' ? null :
        why === 'time' ? '⏰ ' + host + '’s play time is up! Back to your world.' :
        why === 'stop' ? '👋 ' + host + ' ended the game. Back to your world.' :
        why === 'left' ? '👋 ' + host + ' left the game. Back to your world.' :
        why === 'lost' ? '📡 Lost connection to ' + host + '. Back to your world.' : '🏠 Back to your world!';
      mpUI.view = 'menu'; mpUI.err = '';
      if (txt) notify(txt, 4200);
      if (UI.panel === 'mp' && why !== 'self') closePanel();
      mpAfterChange();
    }
  }
  function mpSayBye() { if (!MP) return; if (MP.role === 'host') mpBroadcast({ t: 'end', why: 'left', n: myName() }); else sendC(MP.conn, { t: 'bye', why: 'self' }); }
  function mpLeave() { if (!MP) return; if (MP.role === 'host') { mpHostEnd('stop'); toast('👥', 'Game ended', 'Your friends went back to their worlds.'); } else mpClientEnd('self'); }
  function mpShutdown() { // page/game closing
    mpToken++;
    if (!MP) return;
    if (MP.role === 'host') mpHostEnd('left'); else mpClientEnd('self', 'stopping');
  }
  function mpEmote(q, e, relay) {
    var ok = { wave: '👋', heart: '❤️', star: '⭐' }[e]; if (!ok) return;
    q.emo = { e: ok, t: 2.2 };
    if (relay) mpBroadcast({ t: 'emo', id: q.id, e: e });
  }
  function mpSendEmote(e) {
    if (!MP) return;
    var ok = { wave: '👋', heart: '❤️', star: '⭐' }[e]; if (!ok) return;
    MP.myEmo = { e: ok, t: 2.2 };
    if (MP.role === 'host') mpBroadcast({ t: 'emo', id: 0, e: e }); else mpSend({ t: 'emo', e: e });
  }

  /* --- per-frame networking (runs even while a panel is open, so the shared world keeps going) --- */
  function mpTick(dt) {
    if (!MP || !G) return;
    mpEach(function (q) { mpSmooth(q, dt); });
    if (MP.myEmo && (MP.myEmo.t -= dt) <= 0) MP.myEmo = null;
    var now = performance.now();
    if (MP.role === 'host') {
      if (G.paused && !lockShown()) { // host is in a menu: friends' world keeps running
        G.t += dt / DAY_LEN; if (G.t >= 1) { G.t -= 1; G.day++; }
        updateMobs(dt);
      }
      mpFlushEdits();
      if ((MP.snapT -= dt) <= 0) { MP.snapT = 1 / 12; if (mpCount() > 1) mpBroadcast(mpSnapshot()); }
      if ((MP.chkT -= dt) <= 0) {
        MP.chkT = 1;
        mpEach(function (q) { if (now - q.seen > 15000) mpDropConn(q.conn, 'left'); });
      }
    } else {
      for (var i = 0; i < G.mobs.length; i++) {
        var m = G.mobs[i];
        m.anim += dt; if (m.hurtT > 0) m.hurtT -= dt;
        m.age = (m.age || 0) + dt;
        if (m.age < 0.25) { m.tx += m.vx * dt; m.ty += m.vy * dt; }
        var k = Math.min(1, dt * 12); m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k;
      }
      if (!MP.loading && (MP.sendT -= dt) <= 0) { MP.sendT = 1 / 15; mpSend({ t: 'p', r: myRow() }); }
      if (now - MP.lastHost > 15000) mpClientEnd('lost');
    }
  }
  function mobTargets() {
    var a = [G.player];
    if (MP && MP.role === 'host') mpEach(function (q) { if (q.has) a.push(q); });
    return a;
  }
  function drawCrack(c, T, cx, cy, x, y, frac) {
    var st = clamp(Math.floor(frac * 5), 0, 4), mx = x * T - cx, my = y * T - cy;
    c.strokeStyle = 'rgba(0,0,0,0.65)'; c.lineWidth = Math.max(1, T / 14);
    c.beginPath(); var rr = mulberry32(x * 31 + y);
    for (var s = 0; s <= st; s++) { c.moveTo(mx + T * 0.5, my + T * 0.5); c.lineTo(mx + rr() * T, my + rr() * T); c.lineTo(mx + rr() * T, my + rr() * T); }
    c.stroke();
    c.fillStyle = 'rgba(0,0,0,' + (0.08 * (st + 1)) + ')'; c.fillRect(mx, my, T, T);
  }
  function mpDrawPlayers(c, T, cx, cy) {
    mpEach(function (q) {
      if (!q.has) return;
      if (q.mine && q.mine[2] > 0) drawCrack(c, T, cx, cy, q.mine[0], q.mine[1], q.mine[2] / 100);
      drawHuman(c, T, q.x * T - cx, q.y * T - cy, q);
    });
  }
  function mpDrawTags(c, T, cx, cy) {
    if (!MP) return;
    c.save(); c.textAlign = 'center'; c.textBaseline = 'bottom';
    var fs = Math.max(11, Math.round(T * 0.4));
    mpEach(function (q) {
      if (!q.has) return;
      var sx = q.x * T - cx, sy = q.y * T - cy - 1.95 * T, label = (q.av ? q.av + ' ' : '') + q.name;
      c.font = 'bold ' + fs + 'px system-ui, sans-serif';
      var tw = c.measureText(label).width + 10;
      c.fillStyle = 'rgba(2,8,20,0.72)'; c.fillRect(sx - tw / 2, sy - fs - 4, tw, fs + 6);
      c.strokeStyle = q.color; c.lineWidth = 2; c.strokeRect(sx - tw / 2, sy - fs - 4, tw, fs + 6);
      c.fillStyle = q.color; c.fillText(label, sx, sy);
      if (q.emo) { c.font = Math.round(T * 0.9) + 'px system-ui, sans-serif'; c.fillText(q.emo.e, sx, sy - fs - 6); }
    });
    if (MP.myEmo) { c.font = Math.round(T * 0.9) + 'px system-ui, sans-serif'; c.fillText(MP.myEmo.e, G.player.x * T - cx, G.player.y * T - cy - 2.1 * T); }
    c.restore();
  }

  /* --- lobby panel --- */
  function renderMpPanel() {
    var w = UI.panelWrap, v = mpUI.view, touch = isTouchUI();
    var h = '<div class="bq-panel bq-mp"><div class="bq-panel-h"><h3>👥 Play together</h3><button type="button" class="bq-x" data-close aria-label="Close">✖</button></div>';
    var emo = '<div class="bq-mp-emo"><button type="button" data-emo="wave" aria-label="Wave">👋</button><button type="button" data-emo="heart" aria-label="Heart">❤️</button><button type="button" data-emo="star" aria-label="Star">⭐</button></div>';
    function plist() {
      return '<ul class="bq-mp-list">' + mpRosterList().map(function (p) {
        return '<li style="--pc:' + PCOL[p.id % PCOL.length] + '"><i></i><b>' + esc(p.av ? p.av + ' ' : '') + esc(p.name) + '</b>' + (p.id === 0 ? ' <span>👑 host</span>' : '') + (p.me ? ' <span>(you)</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    if (MP && MP.role === 'host') {
      h += '<div class="bq-mp-lbl">Your game code</div><div class="bq-mp-code" data-code="' + MP.code + '">' + MP.code.split('').map(function (ch) { return '<span>' + ch + '</span>'; }).join('') + '</div>';
      h += '<div class="bq-mp-sub">' + (mpCount() > 1 ? mpCount() + ' players' : 'Friends tap 🔑 Join and type this code') + '</div>' + plist();
      h += '<div class="bq-mp-btns"><button type="button" class="bq-go" data-mp="play">▶ Play</button><button type="button" class="bq-mp-stop" data-mp="end">⏹ End game</button></div>' + emo;
    } else if (MP) {
      h += '<div class="bq-mp-lbl">' + (MP.loading ? '⏳ Joining…' : 'In ' + esc(MP.hostName) + '’s world') + '</div>' + plist();
      h += '<div class="bq-mp-btns"><button type="button" class="bq-go" data-mp="play">▶ Play</button><button type="button" class="bq-mp-stop" data-mp="leave">🚪 Leave</button></div>' + emo;
    } else if (v === 'join') {
      var cd = mpUI.code || '';
      h += (mpUI.err ? '<div class="bq-mp-err">' + esc(mpUI.err) + '</div>' : '') + '<div class="bq-mp-lbl">Type the game code</div>';
      h += '<div class="bq-mp-joinrow"><input class="bq-mp-in" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="' + CODE_LEN + '" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Game code" placeholder="' + '•'.repeat(CODE_LEN) + '" value="' + esc(cd) + '"' + (touch ? ' readonly' : '') + '>';
      h += '<div class="bq-mp-pad">' + '123456789'.split('').map(function (n) { return '<button type="button" data-key="' + n + '">' + n + '</button>'; }).join('') +
        '<button type="button" data-key="del" aria-label="Delete">⌫</button><button type="button" class="bq-mp-joingo" data-mp="dojoin">Join ▶</button></div></div>';
      h += '<div class="bq-mp-btns"><button type="button" class="bq-mp-back" data-mp="back">← Back</button></div>';
    } else if (v === 'busy') {
      h += '<div class="bq-mp-msg">⏳ ' + esc(mpUI.msg) + '</div><div class="bq-mp-btns"><button type="button" class="bq-mp-back" data-mp="cancel">Cancel</button></div>';
    } else {
      h += (mpUI.err ? '<div class="bq-mp-err">' + esc(mpUI.err) + '</div>' : '');
      h += '<div class="bq-mp-big"><button type="button" data-mp="host"><span>🏠</span><b>Host</b></button><button type="button" data-mp="join"><span>🔑</span><b>Join</b></button></div>';
      h += '<div class="bq-mp-sub">Up to 4 players · each on their own device</div>';
    }
    w.innerHTML = h + '</div>';
    var inp = w.querySelector('.bq-mp-in');
    if (inp) {
      inp.addEventListener('input', function () { var s = inp.value.replace(/[^1-9]/g, '').slice(0, CODE_LEN); if (s !== inp.value) inp.value = s; mpUI.code = s; });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); mpJoin(inp.value); } else if (e.key === 'Escape') { e.preventDefault(); closePanel(); } });
      if (!touch) setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 30);
    }
    w.onclick = function (e) {
      if (e.target === w) { closePanel(); return; }
      var t = e.target.closest ? e.target.closest('button') : null; if (!t || !w.contains(t)) return;
      if (t.hasAttribute('data-close')) { closePanel(); return; }
      var k = t.getAttribute('data-key');
      if (k) { var s = mpUI.code || ''; s = k === 'del' ? s.slice(0, -1) : (s + k).slice(0, CODE_LEN); mpUI.code = s; if (inp) inp.value = s; return; }
      var em = t.getAttribute('data-emo'); if (em) { mpSendEmote(em); closePanel(); return; }
      var a = t.getAttribute('data-mp');
      if (a === 'host') mpHost();
      else if (a === 'join') { mpUI.view = 'join'; mpUI.err = ''; renderPanel(); }
      else if (a === 'dojoin') mpJoin(inp ? inp.value : mpUI.code);
      else if (a === 'back' || a === 'cancel') { mpToken++; mpUI.view = 'menu'; mpUI.err = ''; renderPanel(); }
      else if (a === 'play') closePanel();
      else if (a === 'end' || a === 'leave') { mpLeave(); if (UI.panel === 'mp') renderPanel(); }
    };
  }
  function mpHudLabel() { return MP ? '👥 ' + mpCount() : '👥'; }

  /* ---------- loop ---------- */
  var lastT = 0;
  function frame(ts) {
    if (!G) return;
    raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016); lastT = ts;
    if (!UI.root.getClientRects().length) return;
    resize();
    update(dt);
    mpTick(dt);
    if (!G) return;
    render();
    updateHUD();
  }

  /* ---------- lifecycle ---------- */
  function playingClass(on) {
    var scr = document.getElementById('screen-blocks');
    if (scr) scr.classList.toggle('blocks-playing', on);
    document.body.classList.toggle('blocks-playing', on);
  }
  function start(o) {
    opts = o || {};
    var root = document.getElementById('blocks-stage');
    if (!root) return;
    stop(true);
    G = null;
    buildUI(root);
    playingClass(true);
    G = loadGame();
    var touchy = ('ontouchstart' in global) || (navigator.maxTouchPoints > 0) || (global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
    root.classList.toggle('bq-is-touch', !!touchy);
    document.body.classList.toggle('blocks-touch', !!touchy);
    UI.laySig = ''; if (touchy) layoutTouch();
    // Phones/tablets already run the stage full-viewport; only offer the button there if real fullscreen exists (hides the browser bars).
    if (UI.fsBtn && touchy && global.KidsFS && !KidsFS.canNative(root)) UI.fsBtn.style.display = 'none';
    if (global.KidsFS) { UI.offFs = KidsFS.onChange(function () { if (!UI) return; UI.laySig = ''; resize(); setTimeout(function () { if (UI) { UI.laySig = ''; resize(); } }, 150); }); }
    if (touchy && global.visualViewport) global.visualViewport.addEventListener('resize', resize);
    if (touchy) attachStick(root);
    UI.hotbar.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.bq-slot'); if (b) { selectSlot(+b.getAttribute('data-i')); } });
    UI.muteBtn.textContent = G.muted ? '🔇' : '🔊';
    if (global.PlayClock && PlayClock.isLocked()) showLock();
    else if (!G.helpSeen) { UI.help.classList.add('show'); G.paused = true; }
    keys = {}; ptr.down = false; ptr.has = false; inputMode = 'none'; kbPlaceEdge = false;
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('keyup', onKeyUp, true);
    global.addEventListener('blur', onBlur);
    global.addEventListener('resize', resize);
    global.addEventListener('pagehide', onLeave);
    global.addEventListener('beforeunload', onLeave);
    document.addEventListener('visibilitychange', onVis);
    // scroll the stage into view (no scrolling past hub chrome)
    resize();
    try { global.scrollTo(0, 0); root.scrollIntoView({ block: 'start', behavior: 'auto' }); } catch (e) {}
    lastT = performance.now();
    raf = requestAnimationFrame(frame);
    setTimeout(function () { try { global.scrollTo(0, 0); root.scrollIntoView({ block: 'start' }); } catch (e) {} }, 60);
    G.lastSave = performance.now();
    if (opts.onProgress) { try { opts.onProgress(progressSummary()); } catch (e) {} }
  }
  function onVis() { if (document.hidden) saveNow(); }
  function onLeave() { saveNow(); mpSayBye(); }
  function stop(quiet) {
    if (raf) cancelAnimationFrame(raf); raf = 0;
    mpShutdown(); mpUI.view = 'menu'; mpUI.err = '';
    if (global.PlayClock) PlayClock.flush();
    if (G && !quiet) saveNow(); else if (G && quiet && UI) saveNow();
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('keyup', onKeyUp, true);
    global.removeEventListener('blur', onBlur);
    global.removeEventListener('resize', resize);
    if (global.visualViewport) global.visualViewport.removeEventListener('resize', resize);
    document.body.classList.remove('blocks-touch');
    if (UI && UI.offFs) { UI.offFs(); UI.offFs = null; }
    if (UI && UI.fsBtn && global.KidsFS) KidsFS.unbindButton(UI.fsBtn);
    if (UI && UI.root && global.KidsFS) KidsFS.exit(UI.root);
    if (UI && UI.root) { UI.root.style.width = ''; UI.root.style.height = ''; }
    global.removeEventListener('pagehide', onLeave);
    global.removeEventListener('beforeunload', onLeave);
    document.removeEventListener('visibilitychange', onVis);
    playingClass(false);
    keys = {}; ptr.down = false;
    if (stickCtl) { stickCtl.destroy(); stickCtl = null; }
    stk.dx = 0; stk.jump = false;
    btn.left = btn.right = btn.jump = btn.act = btn.down = false;
    G = null;
  }
  function exitGame() { var cb = opts.onExit; stop(); if (cb) cb(); }

  /* ---------- test hooks (harmless in production) ---------- */
  var TEST = {
    state: function () { return G; },
    consts: { W: W, H: H, BLOCKS: BLOCKS },
    setTime: function (t) { if (G) G.t = t; },
    step: function (dt, n) { for (var i = 0; i < (n || 1); i++) update(dt); },
    saveNow: saveNow,
    inputMode: function () { return inputMode; },
    keyInfo: function () { return keyCursorInfo(); },
    exportWorld: exportWorld,
    tilePx: function (tx, ty) { var T = UI.T, r = UI.canvas.getBoundingClientRect(); return { x: r.left + (tx - G.camX) * T * (r.width / UI.canvas.width) + T / 2, y: r.top + (ty - G.camY) * T * (r.height / UI.canvas.height) + T / 2 }; },
    spawnMob: function (type, dx) { spawnMob(type, G.player.x + (dx || 3), G.player.y); return G.mobs[G.mobs.length - 1]; },
    give: function (k, n) { addItem(k, n); },
    setBlock: function (x, y, id) { setB(G, x, y, id); },
    spawnMobAt: function (type, x, y) { spawnMob(type, x, y); return G.mobs[G.mobs.length - 1].id; },
    mp: {
      info: function () { return MP ? { role: MP.role, code: MP.code, myId: MP.myId, loading: MP.loading, hostName: MP.hostName, count: mpCount(), players: mpRosterList(), others: Object.keys(MP.players).map(function (k) { var q = MP.players[k]; return { id: q.id, name: q.name, x: q.x, y: q.y, has: q.has }; }) } : null; },
      ui: function () { return { view: mpUI.view, err: mpUI.err, msg: mpUI.msg }; },
      host: function () { mpHost(); }, join: function (c) { mpJoin(c); }, leave: function () { mpLeave(); }
    },
    craft: craft
  };

  global.BlocksGame = { refreshLockUi: refreshLockUi, start: start, stop: stop, exit: exitGame, isActive: function () { return !!G; }, _test: TEST, GOALS: GOALS, RECIPES: RECIPES };
})(window);

/* Block Quest — 2D block-building adventure for Kids Learning Lab.
   Everything is drawn procedurally on canvas. World = seed + changed blocks (compact save). */
(function (global) {
  'use strict';

  /* ---------- constants ---------- */
  /* ---------- constants ---------- */
  // World v2: 4096 wide x 96 deep. Columns 0..358 keep the classic (v1) coordinates so old worlds load in place.
  var W = 4096, H = 96, SEA = 29, SAVE_PREFIX = 'kidsLearningLab_blocks_v1_';
  var W1 = 360, H1 = 72;          // classic v1 world size (old saves)
  var GEN_VER = 2, SPAWN_X = 180;
  var DAY_LEN = 200;           // seconds per full day
  var REACH = 4.6;             // tiles
  var GRAV = 32, JUMP_V = 10.6, WALK = 5.2;
  var AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, COAL = 4, IRON = 5, GOLD = 6, DIAMOND = 7, WOOD = 8, LEAVES = 9,
    PLANKS = 10, BEDROCK = 11, WATER = 12, TORCH = 13, CHEST = 14, COBBLE = 15, RAINBOW = 16, LAMP = 17,
    SAND = 18, SANDSTONE = 19, CACTUS = 20, SNOW = 21, ICE = 22, PINE = 23, COPPER = 24, GEM = 25, CRYSTAL = 26, DEEP = 27,
    FLOWER_R = 28, FLOWER_Y = 29, FLOWER_B = 30, MUSHROOM = 31, PUMPKIN = 32, GLASS = 33, BRICK = 34, STONEBRICK = 35,
    BOOKSHELF = 36, LANTERN = 37, PAINT_R = 38, PAINT_Y = 39, PAINT_B = 40, GOLDBLOCK = 41, DIAMONDBLOCK = 42, GEMBLOCK = 43,
    JACKO = 44, COPPERBLOCK = 45, SNOWBRICK = 46, CLOUD = 47, TNT = 48, BOUNCE = 49, VAULT = 50;

  var BLOCKS = {};
  BLOCKS[GRASS] = { name: 'Grass', hard: 0.6, tier: 0, drop: 'dirt', solid: true };
  BLOCKS[DIRT] = { name: 'Dirt', hard: 0.5, tier: 0, drop: 'dirt', solid: true };
  BLOCKS[STONE] = { name: 'Stone', hard: 2.4, tier: 1, drop: 'cobble', solid: true };
  BLOCKS[COAL] = { name: 'Coal ore', hard: 2.8, tier: 1, drop: 'coal', solid: true, ore: 1, xp: 3 };
  BLOCKS[IRON] = { name: 'Iron ore', hard: 4, tier: 2, drop: 'iron', solid: true, ore: 1, xp: 6 };
  BLOCKS[GOLD] = { name: 'Gold ore', hard: 4.5, tier: 3, drop: 'gold', solid: true, ore: 1, xp: 10 };
  BLOCKS[DIAMOND] = { name: 'Diamond ore', hard: 5.5, tier: 3, drop: 'diamond', solid: true, ore: 1, xp: 20 };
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
  BLOCKS[SAND] = { name: 'Sand', hard: 0.5, tier: 0, drop: 'sand', solid: true };
  BLOCKS[SANDSTONE] = { name: 'Sandstone', hard: 1.8, tier: 1, drop: 'sandstone', solid: true };
  BLOCKS[CACTUS] = { name: 'Cactus', hard: 0.6, tier: 0, drop: 'cactus', solid: true };
  BLOCKS[SNOW] = { name: 'Snowy grass', hard: 0.6, tier: 0, drop: 'snow', solid: true };
  BLOCKS[ICE] = { name: 'Ice', hard: 0.8, tier: 0, drop: 'ice', solid: true };
  BLOCKS[PINE] = { name: 'Pine needles', hard: 0.25, tier: 0, drop: 'leaves', solid: true };
  BLOCKS[COPPER] = { name: 'Copper ore', hard: 3, tier: 1, drop: 'copper', solid: true, ore: 1, xp: 4 };
  BLOCKS[GEM] = { name: 'Amethyst ore', hard: 5, tier: 3, drop: 'gem', solid: true, ore: 1, xp: 15 };
  BLOCKS[CRYSTAL] = { name: 'Star crystal', hard: 6.5, tier: 4, drop: 'star', solid: true, ore: 1, xp: 30, light: 4 };
  BLOCKS[DEEP] = { name: 'Deep stone', hard: 3.4, tier: 2, drop: 'deep', solid: true };
  BLOCKS[FLOWER_R] = { name: 'Red flower', hard: 0.05, tier: 0, drop: 'flower_r', solid: false, deco: 1 };
  BLOCKS[FLOWER_Y] = { name: 'Yellow flower', hard: 0.05, tier: 0, drop: 'flower_y', solid: false, deco: 1 };
  BLOCKS[FLOWER_B] = { name: 'Blue flower', hard: 0.05, tier: 0, drop: 'flower_b', solid: false, deco: 1 };
  BLOCKS[MUSHROOM] = { name: 'Mushroom', hard: 0.05, tier: 0, drop: 'mushroom', solid: false, deco: 1 };
  BLOCKS[PUMPKIN] = { name: 'Pumpkin', hard: 0.8, tier: 0, drop: 'pumpkin', solid: true };
  BLOCKS[GLASS] = { name: 'Glass', hard: 0.5, tier: 0, drop: 'glass', solid: true };
  BLOCKS[BRICK] = { name: 'Bricks', hard: 2, tier: 1, drop: 'brick', solid: true };
  BLOCKS[STONEBRICK] = { name: 'Stone bricks', hard: 2, tier: 1, drop: 'stonebrick', solid: true };
  BLOCKS[BOOKSHELF] = { name: 'Bookshelf', hard: 1.2, tier: 0, drop: 'bookshelf', solid: true };
  BLOCKS[LANTERN] = { name: 'Lantern', hard: 0.3, tier: 0, drop: 'lantern', solid: false, light: 9 };
  BLOCKS[PAINT_R] = { name: 'Red paint block', hard: 1, tier: 0, drop: 'paint_r', solid: true };
  BLOCKS[PAINT_Y] = { name: 'Yellow paint block', hard: 1, tier: 0, drop: 'paint_y', solid: true };
  BLOCKS[PAINT_B] = { name: 'Blue paint block', hard: 1, tier: 0, drop: 'paint_b', solid: true };
  BLOCKS[GOLDBLOCK] = { name: 'Gold block', hard: 3, tier: 1, drop: 'goldblock', solid: true };
  BLOCKS[DIAMONDBLOCK] = { name: 'Diamond block', hard: 3, tier: 1, drop: 'diamondblock', solid: true };
  BLOCKS[GEMBLOCK] = { name: 'Amethyst block', hard: 3, tier: 1, drop: 'gemblock', solid: true };
  BLOCKS[JACKO] = { name: 'Pumpkin lamp', hard: 0.8, tier: 0, drop: 'jacko', solid: true, light: 8 };
  BLOCKS[COPPERBLOCK] = { name: 'Copper block', hard: 3, tier: 1, drop: 'copperblock', solid: true };
  BLOCKS[SNOWBRICK] = { name: 'Snow bricks', hard: 1, tier: 0, drop: 'snowbrick', solid: true };
  BLOCKS[CLOUD] = { name: 'Sky cloud', hard: 0.35, tier: 0, drop: 'cloud', solid: true };
  BLOCKS[TNT] = { name: 'Mega TNT', hard: 0.25, tier: 0, drop: 'tnt', solid: true, light: 4 };
  BLOCKS[BOUNCE] = { name: 'Jump pad', hard: 0.4, tier: 0, drop: 'bounce', solid: true, light: 6 };
  BLOCKS[VAULT] = { name: 'Brain Vault', hard: 0.08, tier: 0, solid: false, vault: true, light: 9 };

  var ITEM_BLOCK = { dirt: DIRT, cobble: COBBLE, wood: WOOD, planks: PLANKS, leaves: LEAVES, torch: TORCH, rainbow: RAINBOW, lamp: LAMP,
    sand: SAND, sandstone: SANDSTONE, cactus: CACTUS, snow: SNOW, ice: ICE, deep: DEEP, flower_r: FLOWER_R, flower_y: FLOWER_Y, flower_b: FLOWER_B,
    mushroom: MUSHROOM, pumpkin: PUMPKIN, glass: GLASS, brick: BRICK, stonebrick: STONEBRICK, bookshelf: BOOKSHELF, lantern: LANTERN,
    paint_r: PAINT_R, paint_y: PAINT_Y, paint_b: PAINT_B, goldblock: GOLDBLOCK, diamondblock: DIAMONDBLOCK, gemblock: GEMBLOCK, jacko: JACKO,
    copperblock: COPPERBLOCK, snowbrick: SNOWBRICK, cloud: CLOUD, tnt: TNT, bounce: BOUNCE };
  var ITEM_NAME = { dirt: 'Dirt', cobble: 'Cobblestone', wood: 'Log', planks: 'Planks', leaves: 'Leaves', torch: 'Torch', rainbow: 'Rainbow block',
    lamp: 'Lamp', apple: 'Apple', stick: 'Sticks', coal: 'Coal', iron: 'Iron', gold: 'Gold', diamond: 'Diamond',
    sand: 'Sand', sandstone: 'Sandstone', cactus: 'Cactus', snow: 'Snowy grass', ice: 'Ice', deep: 'Deep stone', flower_r: 'Red flower',
    flower_y: 'Yellow flower', flower_b: 'Blue flower', mushroom: 'Mushroom', pumpkin: 'Pumpkin', glass: 'Glass', brick: 'Bricks',
    stonebrick: 'Stone bricks', bookshelf: 'Bookshelf', lantern: 'Lantern', paint_r: 'Red block', paint_y: 'Yellow block', paint_b: 'Blue block',
    goldblock: 'Gold block', diamondblock: 'Diamond block', gemblock: 'Amethyst block', jacko: 'Pumpkin lamp', copperblock: 'Copper block',
    snowbrick: 'Snow bricks', copper: 'Copper', gem: 'Amethyst', star: 'Star shard', pie: 'Pumpkin pie', stew: 'Mushroom soup', cloud: 'Sky cloud', tnt: 'Mega TNT', bounce: 'Jump pad', wand: 'Lightning Wand' };
  var FOOD = { apple: 3, stew: 5, pie: 10 };
  var HOTBAR = ['dirt', 'cobble', 'planks', 'wood', 'leaves', 'torch', 'rainbow', 'lamp', 'apple']; // default hotbar (players can change it in the Bag)
  var AUTO_SLOTS = [6, 7];  // slots that get new blocks automatically while they are empty
  var RES_ITEMS = ['stick', 'coal', 'copper', 'iron', 'gold', 'diamond', 'gem', 'star'];
  var PICK_SPEED = [1, 2.2, 3.5, 5, 8];
  var SWORD_DMG = [1, 2, 3, 4, 6];
  var ARMOR_BLOCK = [0, 0.25, 0.4, 0.55, 0.7];   // chance a hit is blocked
  var ARMOR_NAME = ['No', 'Copper', 'Iron', 'Diamond', 'Star'];
  var ARMOR_COLOR = ['#888', '#e08a4a', '#e8e8f0', '#4ff0e6', '#ffd23a'];
  var TIER_NAME = ['Hand', 'Wood', 'Stone', 'Iron', 'Diamond'];
  var TIER_COLOR = ['#e0b48a', '#c58a43', '#b4b4bc', '#f2f2f2', '#4ff0e6'];

  /* Crafting: tap a recipe, no grid to remember. lvl = player level needed (🔒 until then). */
  var RECIPES = [
    { id: 'planks', cat: 'basic', name: 'Planks x4', out: { planks: 4 }, cost: { wood: 1 }, hint: 'Turn a log into planks', xp: 1 },
    { id: 'sticks', cat: 'basic', name: 'Sticks x4', out: { stick: 4 }, cost: { planks: 2 }, hint: 'Handles for tools', xp: 1 },
    { id: 'torch', cat: 'basic', name: 'Torches x4', out: { torch: 4 }, cost: { coal: 1, stick: 1 }, hint: 'Light up caves!', xp: 2 },
    { id: 'pick1', cat: 'tools', name: 'Wood Pickaxe', tool: 'pick', tier: 1, cost: { planks: 3, stick: 2 }, hint: 'Mines stone, coal & copper', xp: 10 },
    { id: 'sword1', cat: 'tools', name: 'Wood Sword', tool: 'sword', tier: 1, cost: { planks: 2, stick: 1 }, hint: 'Fight monsters', xp: 8 },
    { id: 'pick2', cat: 'tools', name: 'Stone Pickaxe', tool: 'pick', tier: 2, cost: { cobble: 3, stick: 2 }, hint: 'Mines iron & deep stone', xp: 15 },
    { id: 'sword2', cat: 'tools', name: 'Stone Sword', tool: 'sword', tier: 2, cost: { cobble: 2, stick: 1 }, hint: 'Stronger hits', xp: 12 },
    { id: 'armor1', cat: 'tools', name: 'Copper Armor', tool: 'armor', tier: 1, cost: { copper: 5 }, hint: 'Blocks some monster hits', xp: 20 },
    { id: 'pick3', cat: 'tools', name: 'Iron Pickaxe', tool: 'pick', tier: 3, cost: { iron: 3, stick: 2 }, hint: 'Mines gold, gems & diamonds!', xp: 25 },
    { id: 'sword3', cat: 'tools', name: 'Iron Sword', tool: 'sword', tier: 3, cost: { iron: 2, stick: 1 }, hint: 'Super strong', xp: 20 },
    { id: 'armor2', cat: 'tools', name: 'Iron Armor', tool: 'armor', tier: 2, cost: { iron: 5 }, hint: 'Blocks more hits', xp: 30 },
    { id: 'pick4', cat: 'tools', name: 'Diamond Pickaxe', tool: 'pick', tier: 4, cost: { diamond: 3, stick: 2 }, hint: 'Fastest! Mines star crystals', xp: 50 },
    { id: 'sword4', cat: 'tools', name: 'Diamond Sword', tool: 'sword', tier: 4, cost: { diamond: 2, stick: 1 }, hint: 'Monster crusher', xp: 40 },
    { id: 'armor3', cat: 'tools', name: 'Diamond Armor', tool: 'armor', tier: 3, cost: { diamond: 5 }, hint: 'Super shield', xp: 60 },
    { id: 'armor4', cat: 'tools', name: 'Star Armor', tool: 'armor', tier: 4, cost: { star: 3, gem: 3 }, hint: 'The best armor in the world!', xp: 100 },
    { id: 'rainbow', cat: 'build', name: 'Rainbow x4', out: { rainbow: 4 }, cost: { planks: 2, leaves: 1 }, hint: 'Pretty building blocks', xp: 2 },
    { id: 'stonebrick', cat: 'build', name: 'Stone bricks x4', out: { stonebrick: 4 }, cost: { cobble: 4 }, hint: 'Castle walls', xp: 2, lvl: 2 },
    { id: 'glass', cat: 'build', name: 'Glass x2', out: { glass: 2 }, cost: { sand: 2, coal: 1 }, hint: 'See-through windows', xp: 3, lvl: 2 },
    { id: 'sandstone', cat: 'build', name: 'Sandstone x2', out: { sandstone: 2 }, cost: { sand: 4 }, hint: 'Desert building block', xp: 2, lvl: 2 },
    { id: 'brick', cat: 'build', name: 'Bricks x4', out: { brick: 4 }, cost: { dirt: 2, coal: 1 }, hint: 'Cozy red bricks', xp: 3, lvl: 3 },
    { id: 'snowbrick', cat: 'build', name: 'Snow bricks x4', out: { snowbrick: 4 }, cost: { snow: 2, ice: 1 }, hint: 'Build an igloo!', xp: 3, lvl: 3 },
    { id: 'paint_r', cat: 'build', name: 'Red blocks x4', out: { paint_r: 4 }, cost: { planks: 2, flower_r: 1 }, hint: 'Paint with flowers', xp: 2, lvl: 3 },
    { id: 'paint_y', cat: 'build', name: 'Yellow blocks x4', out: { paint_y: 4 }, cost: { planks: 2, flower_y: 1 }, hint: 'Paint with flowers', xp: 2, lvl: 3 },
    { id: 'paint_b', cat: 'build', name: 'Blue blocks x4', out: { paint_b: 4 }, cost: { planks: 2, flower_b: 1 }, hint: 'Paint with flowers', xp: 2, lvl: 3 },
    { id: 'lantern', cat: 'build', name: 'Lanterns x2', out: { lantern: 2 }, cost: { copper: 1, torch: 1 }, hint: 'Bright hanging light', xp: 4, lvl: 4 },
    { id: 'copperblock', cat: 'build', name: 'Copper block', out: { copperblock: 1 }, cost: { copper: 4 }, hint: 'Shiny orange block', xp: 4, lvl: 4 },
    { id: 'jacko', cat: 'build', name: 'Pumpkin lamp', out: { jacko: 1 }, cost: { pumpkin: 1, torch: 1 }, hint: 'A smiley glowing pumpkin', xp: 4, lvl: 5 },
    { id: 'lamp', cat: 'build', name: 'Lamps x2', out: { lamp: 2 }, cost: { gold: 1, coal: 1 }, hint: 'Super bright light', xp: 5 },
    { id: 'bookshelf', cat: 'build', name: 'Bookshelf', out: { bookshelf: 1 }, cost: { planks: 3, paint_r: 1 }, hint: 'For your library', xp: 4, lvl: 6 },
    { id: 'goldblock', cat: 'build', name: 'Gold block', out: { goldblock: 1 }, cost: { gold: 4 }, hint: 'Treasure you can build with', xp: 8, lvl: 8 },
    { id: 'gemblock', cat: 'build', name: 'Amethyst block', out: { gemblock: 1 }, cost: { gem: 4 }, hint: 'Sparkly purple', xp: 10, lvl: 10 },
    { id: 'diamondblock', cat: 'build', name: 'Diamond block', out: { diamondblock: 1 }, cost: { diamond: 4 }, hint: 'The fanciest block!', xp: 15, lvl: 12 },
    { id: 'stew', cat: 'food', name: 'Mushroom soup', out: { stew: 1 }, cost: { mushroom: 2 }, hint: 'Heals 5 hearts', xp: 2 },
    { id: 'pie', cat: 'food', name: 'Pumpkin pie', out: { pie: 1 }, cost: { pumpkin: 1, apple: 1 }, hint: 'Heals ALL your hearts', xp: 3, lvl: 2 }
  ];
  RECIPES.push(
    { id: 'tnt', cat: 'basic', name: 'Mega TNT x4', hint: 'BOOM! Blasts a big crater', cost: { coal: 2, sand: 2 }, out: { tnt: 4 }, xp: 14 },
    { id: 'bounce', cat: 'basic', name: 'Jump Pad x2', hint: 'Boing! Launches you sky-high', cost: { planks: 2, rainbow: 1 }, out: { bounce: 2 }, xp: 14 },
    { id: 'wand', cat: 'tools', name: 'Lightning Wand', hint: 'Shoots glowing zap bolts!', cost: { stick: 2, gold: 2 }, out: { wand: 1 }, xp: 35 }
  );
  var RECIPE_CATS = [['basic', '🪵 Basics'], ['tools', '⛏️ Tools'], ['build', '🧱 Blocks'], ['food', '🍎 Food']];

  /* Quests: 5 tiers, 64 goals. The first 14 ids are the classic goals (old saves keep them). */
  function st(g, k) { return (g.stats && g.stats[k]) || 0; }
  function nb(g) { var b = g.stats && g.stats.biomes; return b ? Object.keys(b).length : 0; }
  function seenN(g) { return g.seen ? Object.keys(g.seen).length : 0; }
  var TIERS = ['🌱 Getting started', '🧭 Explorer', '⛏️ Miner', '🦸 Hero', '👑 Legend'];
  var GOALS = [
    { id: 'first', t: 0, xp: 10, icon: '⛏️', title: 'First dig!', desc: 'Break your first block.', test: function (g) { return g.stats.broken >= 1; }, reward: { dirt: 8 } },
    { id: 'tree', t: 0, xp: 15, icon: '🌳', title: 'Lumberjack', desc: 'Chop a tree to get logs.', test: function (g) { return !!g.flags.got_wood; }, reward: { planks: 6, stick: 4 } },
    { id: 'pick1', t: 0, xp: 25, icon: '🪓', title: 'Craft a wood pickaxe', desc: 'Open Craft: logs → planks → sticks → pickaxe.', test: function (g) { return g.pick >= 1; }, reward: { apple: 2, torch: 2 } },
    { id: 'coal', t: 0, xp: 20, icon: '⚫', title: 'Find coal', desc: 'Dig into stone and find black dots.', test: function (g) { return !!g.flags.got_coal; }, reward: { stick: 4, planks: 4 } },
    { id: 'torch', t: 0, xp: 20, icon: '🔦', title: 'Let there be light', desc: 'Craft torches (coal + stick).', test: function (g) { return !!g.flags.made_torch; }, reward: { torch: 6, apple: 2 } },
    { id: 'pick2', t: 1, xp: 40, icon: '🪨', title: 'Craft a stone pickaxe', desc: 'Use cobblestone + sticks.', test: function (g) { return g.pick >= 2; }, reward: { apple: 3, cobble: 10 } },
    { id: 'mobs', t: 1, xp: 40, icon: '🧟', title: 'Monster buster', desc: 'Defeat 5 monsters.', test: function (g) { return g.stats.kills >= 5; }, reward: { apple: 4, torch: 4 } },
    { id: 'iron', t: 1, xp: 40, icon: '🟠', title: 'Find iron', desc: 'Look deeper underground.', test: function (g) { return !!g.flags.got_iron; }, reward: { coal: 4, stick: 4 } },
    { id: 'night', t: 1, xp: 40, icon: '🌙', title: 'Survive a night', desc: 'Stay alive until the sun comes up!', test: function (g) { return g.stats.nights >= 1; }, reward: { apple: 5, rainbow: 8 } },
    { id: 'pick3', t: 2, xp: 70, icon: '⚒️', title: 'Craft an iron pickaxe', desc: 'Iron + sticks = digging power.', test: function (g) { return g.pick >= 3; }, reward: { iron: 2, apple: 4, torch: 6 } },
    { id: 'gold', t: 2, xp: 60, icon: '🟡', title: 'Find gold', desc: 'Shiny and deep. Needs an iron pickaxe.', test: function (g) { return !!g.flags.got_gold; }, reward: { lamp: 2, apple: 3 } },
    { id: 'build', t: 0, xp: 25, icon: '🏠', title: 'Master builder', desc: 'Place 25 blocks.', test: function (g) { return g.stats.placed >= 25; }, reward: { rainbow: 12, planks: 12 } },
    { id: 'deep', t: 2, xp: 60, icon: '🕳️', title: 'Deep explorer', desc: 'Dig down to the deep caves.', test: function (g) { return g.stats.deepest >= 50; }, reward: { torch: 8, apple: 4 } },
    { id: 'diamond', t: 2, xp: 100, icon: '💎', title: 'Find diamond!', desc: 'The rarest treasure of all!', test: function (g) { return !!g.flags.got_diamond; }, reward: { diamond: 1, apple: 6, lamp: 4 } },
    // --- new in Block Quest 2 ---
    { id: 'eat', t: 0, xp: 10, icon: '🍎', title: 'Snack time', desc: 'Eat an apple when you lose hearts.', test: function (g) { return st(g, 'ate') >= 1; }, reward: { apple: 3 } },
    { id: 'sword1', t: 0, xp: 15, icon: '🗡️', title: 'Ready for night', desc: 'Craft a wood sword.', test: function (g) { return g.sword >= 1; }, reward: { torch: 4 } },
    { id: 'walk1', t: 0, xp: 15, icon: '👟', title: 'Take a walk', desc: 'Walk 200 steps.', test: function (g) { return st(g, 'walked') >= 200; }, reward: { apple: 2 } },
    { id: 'level2', t: 0, xp: 0, icon: '⭐', title: 'Level up!', desc: 'Reach level 2.', test: function (g) { return levelOf(g.xp || 0) >= 2; }, reward: { rainbow: 6 } },
    { id: 'pet', t: 1, xp: 30, icon: '🐶', title: 'Best friend', desc: 'Reach level 3 and pick a pet in the Bag (🎨 Style).', test: function (g) { return !!g.pet; }, reward: { apple: 3 } },
    { id: 'copper', t: 1, xp: 30, icon: '🟤', title: 'Find copper', desc: 'Orange dots in the stone.', test: function (g) { return !!g.flags.got_copper; }, reward: { torch: 4, stick: 4 } },
    { id: 'meadow', t: 1, xp: 30, icon: '🌼', title: 'Flower meadow', desc: 'Walk to a meadow full of flowers.', test: function (g) { return !!(g.stats.biomes && g.stats.biomes.meadow); }, reward: { flower_b: 2 } },
    { id: 'desert', t: 1, xp: 30, icon: '🌵', title: 'Desert explorer', desc: 'Find the sandy desert.', test: function (g) { return !!(g.stats.biomes && g.stats.biomes.desert); }, reward: { sand: 10 } },
    { id: 'snowland', t: 1, xp: 30, icon: '❄️', title: 'Snow day', desc: 'Find the snowy land.', test: function (g) { return !!(g.stats.biomes && g.stats.biomes.snow); }, reward: { snow: 8, ice: 4 } },
    { id: 'ocean', t: 1, xp: 30, icon: '🌊', title: 'Big blue sea', desc: 'Find the ocean.', test: function (g) { return !!(g.stats.biomes && g.stats.biomes.ocean); }, reward: { glass: 4 } },
    { id: 'village', t: 1, xp: 40, icon: '🏘️', title: 'Hello, neighbor!', desc: 'Find a village.', test: function (g) { return st(g, 'villages') >= 1; }, reward: { apple: 4, bookshelf: 1 } },
    { id: 'trade1', t: 1, xp: 30, icon: '🤝', title: 'First trade', desc: 'Tap a village trader and trade.', test: function (g) { return st(g, 'trades') >= 1; }, reward: { copper: 3 } },
    { id: 'sand', t: 1, xp: 20, icon: '🏖️', title: 'Sand castle', desc: 'Collect 20 sand.', test: function (g) { return st(g, 'sand') >= 20; }, reward: { coal: 3 } },
    { id: 'flowers', t: 1, xp: 25, icon: '💐', title: 'Bouquet', desc: 'Pick red, yellow and blue flowers.', test: function (g) { return !!(g.seen && g.seen.flower_r && g.seen.flower_y && g.seen.flower_b); }, reward: { paint_r: 4, paint_y: 4, paint_b: 4 } },
    { id: 'glass', t: 1, xp: 25, icon: '🪟', title: 'Window maker', desc: 'Craft glass (sand + coal).', test: function (g) { return !!(g.seen && g.seen.glass); }, reward: { lantern: 2 } },
    { id: 'walk2', t: 1, xp: 40, icon: '🥾', title: 'Long walk', desc: 'Walk 1,000 steps.', test: function (g) { return st(g, 'walked') >= 1000; }, reward: { apple: 4, pie: 1 } },
    { id: 'armor1', t: 1, xp: 30, icon: '🛡️', title: 'Suit up', desc: 'Craft copper armor.', test: function (g) { return (g.armor || 0) >= 1; }, reward: { apple: 4 } },
    { id: 'book15', t: 1, xp: 30, icon: '📖', title: 'Collector', desc: 'Discover 15 things for your Book.', test: function (g) { return seenN(g) >= 15; }, reward: { rainbow: 8 } },
    { id: 'chest1', t: 2, xp: 50, icon: '🗝️', title: 'Hidden treasure', desc: 'Find a treasure chest in a cave or village.', test: function (g) { return st(g, 'chests') >= 1; }, reward: { gold: 1, apple: 3 } },
    { id: 'mine200', t: 2, xp: 50, icon: '🪨', title: 'Busy miner', desc: 'Break 200 blocks.', test: function (g) { return g.stats.broken >= 200; }, reward: { torch: 10 } },
    { id: 'deepstone', t: 2, xp: 60, icon: '🌑', title: 'Way down deep', desc: 'Reach the dark deep stone.', test: function (g) { return g.stats.deepest >= 72; }, reward: { lantern: 3, apple: 3 } },
    { id: 'gem', t: 2, xp: 70, icon: '🟣', title: 'Purple sparkle', desc: 'Find amethyst deep underground.', test: function (g) { return !!g.flags.got_gem; }, reward: { gem: 1 } },
    { id: 'lamp', t: 2, xp: 30, icon: '💡', title: 'Bright idea', desc: 'Have a lamp or lantern.', test: function (g) { return !!(g.seen && (g.seen.lamp || g.seen.lantern)); }, reward: { coal: 4 } },
    { id: 'sword3', t: 2, xp: 50, icon: '⚔️', title: 'Iron hero', desc: 'Craft an iron sword.', test: function (g) { return g.sword >= 3; }, reward: { apple: 5 } },
    { id: 'armor2', t: 2, xp: 60, icon: '🛡️', title: 'Iron shield', desc: 'Craft iron armor.', test: function (g) { return (g.armor || 0) >= 2; }, reward: { pie: 2 } },
    { id: 'kills25', t: 2, xp: 60, icon: '💥', title: 'Monster patrol', desc: 'Defeat 25 monsters.', test: function (g) { return g.stats.kills >= 25; }, reward: { iron: 2 } },
    { id: 'nights3', t: 2, xp: 60, icon: '🌜', title: 'Night owl', desc: 'Survive 3 nights.', test: function (g) { return g.stats.nights >= 3; }, reward: { lantern: 4 } },
    { id: 'build100', t: 2, xp: 60, icon: '🏰', title: 'Castle builder', desc: 'Place 100 blocks.', test: function (g) { return g.stats.placed >= 100; }, reward: { stonebrick: 20, glass: 8 } },
    { id: 'trade5', t: 2, xp: 50, icon: '🛒', title: 'Good customer', desc: 'Make 5 trades.', test: function (g) { return st(g, 'trades') >= 5; }, reward: { gold: 2 } },
    { id: 'villages3', t: 2, xp: 60, icon: '🗺️', title: 'Village visitor', desc: 'Find 3 different villages.', test: function (g) { return st(g, 'villages') >= 3; }, reward: { pie: 2, copper: 4 } },
    { id: 'level10', t: 2, xp: 0, icon: '🌟', title: 'Level 10!', desc: 'Reach level 10.', test: function (g) { return levelOf(g.xp || 0) >= 10; }, reward: { diamond: 1 } },
    { id: 'pick4', t: 3, xp: 120, icon: '💠', title: 'Diamond digger', desc: 'Craft a diamond pickaxe.', test: function (g) { return g.pick >= 4; }, reward: { pie: 3 } },
    { id: 'sword4', t: 3, xp: 100, icon: '🗡️', title: 'Diamond blade', desc: 'Craft a diamond sword.', test: function (g) { return g.sword >= 4; }, reward: { apple: 8 } },
    { id: 'armor3', t: 3, xp: 120, icon: '🛡️', title: 'Diamond shield', desc: 'Craft diamond armor.', test: function (g) { return (g.armor || 0) >= 3; }, reward: { gem: 2 } },
    { id: 'crystal', t: 3, xp: 150, icon: '🌠', title: 'Star crystal', desc: 'Mine a glowing star crystal at the very bottom.', test: function (g) { return !!g.flags.got_star; }, reward: { star: 1 } },
    { id: 'chest5', t: 3, xp: 100, icon: '🧰', title: 'Treasure hunter', desc: 'Open 5 hidden chests.', test: function (g) { return st(g, 'chests') >= 5; }, reward: { diamond: 1, gold: 2 } },
    { id: 'mine1000', t: 3, xp: 100, icon: '⛰️', title: 'Mountain mover', desc: 'Break 1,000 blocks.', test: function (g) { return g.stats.broken >= 1000; }, reward: { lantern: 6 } },
    { id: 'kills75', t: 3, xp: 100, icon: '🏅', title: 'Town protector', desc: 'Defeat 75 monsters.', test: function (g) { return g.stats.kills >= 75; }, reward: { pie: 3 } },
    { id: 'nights10', t: 3, xp: 100, icon: '🌌', title: 'Brave all night', desc: 'Survive 10 nights.', test: function (g) { return g.stats.nights >= 10; }, reward: { jacko: 4 } },
    { id: 'build300', t: 3, xp: 100, icon: '🏙️', title: 'City builder', desc: 'Place 300 blocks.', test: function (g) { return g.stats.placed >= 300; }, reward: { goldblock: 2, glass: 16 } },
    { id: 'walk3', t: 3, xp: 100, icon: '🧭', title: 'World traveler', desc: 'Walk 3,000 steps.', test: function (g) { return st(g, 'walked') >= 3000; }, reward: { pie: 2 } },
    { id: 'book40', t: 3, xp: 100, icon: '📚', title: 'Super collector', desc: 'Discover 40 things for your Book.', test: function (g) { return seenN(g) >= 40; }, reward: { gem: 2 } },
    { id: 'biomes', t: 3, xp: 100, icon: '🌍', title: 'Seen it all', desc: 'Visit forest, meadow, desert, snow and ocean.', test: function (g) { return nb(g) >= 5; }, reward: { diamond: 1 } },
    { id: 'level20', t: 3, xp: 0, icon: '🏆', title: 'Level 20!', desc: 'Reach level 20.', test: function (g) { return levelOf(g.xp || 0) >= 20; }, reward: { star: 1 } },
    { id: 'armor4', t: 4, xp: 200, icon: '✨', title: 'Star armor', desc: 'Craft star armor (3 star shards + 3 amethyst).', test: function (g) { return (g.armor || 0) >= 4; }, reward: { diamondblock: 2 } },
    { id: 'diamondblock', t: 4, xp: 120, icon: '💎', title: 'Bling!', desc: 'Have a diamond block.', test: function (g) { return !!(g.seen && g.seen.diamondblock); }, reward: { gemblock: 2 } },
    { id: 'trade25', t: 4, xp: 120, icon: '🏪', title: 'Trading master', desc: 'Make 25 trades.', test: function (g) { return st(g, 'trades') >= 25; }, reward: { star: 1 } },
    { id: 'chest12', t: 4, xp: 150, icon: '👑', title: 'Pirate king', desc: 'Open 12 hidden chests.', test: function (g) { return st(g, 'chests') >= 12; }, reward: { diamond: 3 } },
    { id: 'edge', t: 4, xp: 200, icon: '🏁', title: 'End of the world', desc: 'Travel all the way east to the world’s edge.', test: function (g) { return st(g, 'farthest') >= W - 30; }, reward: { star: 2 } },
    { id: 'bookall', t: 4, xp: 250, icon: '📕', title: 'Complete Book', desc: 'Discover everything in the Book.', test: function (g) { return seenN(g) >= BOOK_KEYS.length; }, reward: { star: 2, diamondblock: 2 } },
    { id: 'level30', t: 4, xp: 0, icon: '👑', title: 'Level 30 legend', desc: 'Reach level 30.', test: function (g) { return levelOf(g.xp || 0) >= 30; }, reward: { star: 3 } }
  ];
  var BOOK_KEYS = Object.keys(ITEM_NAME);

  /* Levels: XP needed for the next level grows slowly. Rewards: skins (shirt colours) and pets. */
  function xpForLevel(L) { return 50 + 30 * (L - 1) + (L - 1) * (L - 1); } // XP to go from L to L+1
  function levelOf(xp) { var L = 1; while (L < 99 && xp >= xpForLevel(L)) { xp -= xpForLevel(L); L++; } return L; }
  function levelProgress(xp) { var L = 1; while (L < 99 && xp >= xpForLevel(L)) { xp -= xpForLevel(L); L++; } return { lvl: L, cur: xp, need: xpForLevel(L) }; }
  var SKINS = [
    { id: 'blue', name: 'Blue', col: '#2f86f6', hi: '#5aa4ff', lvl: 1 }, { id: 'red', name: 'Red', col: '#e8394a', hi: '#ff7a86', lvl: 2 },
    { id: 'green', name: 'Green', col: '#2fae4a', hi: '#6fdc82', lvl: 4 }, { id: 'purple', name: 'Purple', col: '#8a4ff0', hi: '#b48aff', lvl: 6 },
    { id: 'orange', name: 'Orange', col: '#ff8a1f', hi: '#ffb46a', lvl: 9 }, { id: 'pink', name: 'Pink', col: '#ff4fd8', hi: '#ff9ae8', lvl: 12 },
    { id: 'tron', name: 'Tron', col: '#0b1a2e', hi: '#00e5ff', lvl: 15 }, { id: 'gold', name: 'Gold', col: '#e0b020', hi: '#fff07a', lvl: 18 },
    { id: 'rainbow', name: 'Rainbow', col: 'rainbow', hi: '#ffffff', lvl: 22 }
  ];
  var PETS = [
    { id: 'dog', name: 'Puppy', icon: '🐶', body: '#c98a4a', ear: '#7a4a22', lvl: 1, perk: 'Sniffs chests' }, { id: 'owl', name: 'Wise Owl', icon: '🦉', body: '#9b6b3e', ear: '#ffd23a', lvl: 2, perk: '+15s Brain Boost' }, { id: 'cat', name: 'Kitty', icon: '🐱', body: '#f0a040', ear: '#c06a10', lvl: 5 },
    { id: 'bunny', name: 'Bunny', icon: '🐰', body: '#f4f4f4', ear: '#ffb0c8', lvl: 7 }, { id: 'fox', name: 'Fox', icon: '🦊', body: '#ff7a1a', ear: '#2a1a10', lvl: 10 },
    { id: 'chick', name: 'Chick', icon: '🐤', body: '#ffe14a', ear: '#ff9a1a', lvl: 13 }, { id: 'panda', name: 'Panda', icon: '🐼', body: '#ffffff', ear: '#1a1a1a', lvl: 16 },
    { id: 'axo', name: 'Axolotl', icon: '🦎', body: '#ff9ad0', ear: '#ff4fa0', lvl: 19 }, { id: 'dragon', name: 'Baby dragon', icon: '🐉', body: '#3fd07a', ear: '#ffd23a', lvl: 24 }
  ];
  var BIOMES = { forest: { name: 'Forest', icon: '🌳' }, meadow: { name: 'Flower meadow', icon: '🌼' }, desert: { name: 'Desert', icon: '🌵' }, snow: { name: 'Snowy land', icon: '❄️' }, ocean: { name: 'Ocean', icon: '🌊' } };
  var BIOME_IDS = ['forest', 'meadow', 'desert', 'snow', 'ocean'];
  var FACTS = {
    forest:  { icon: '🌳', title: 'Forests', text: 'Trees drink water through their roots and make fresh oxygen for us to breathe!' },
    meadow:  { icon: '🌼', title: 'Flower Meadows', text: 'Bees visit up to 2,000 flowers a day, carrying pollen so new seeds can grow!' },
    desert:  { icon: '🌵', title: 'Deserts', text: 'Cacti store rainwater inside their thick stems so they can survive dry desert summers!' },
    snow:    { icon: '❄️', title: 'Snowy Lands', text: 'Every snowflake is an ice crystal with 6 sides, and almost no two look exactly alike!' },
    ocean:   { icon: '🌊', title: 'Oceans', text: 'Oceans cover over 70% of Earth and hold more than half of all living species!' },
    sky:     { icon: '☁️', title: 'Sky Clouds', text: 'Clouds look fluffy, but they are made of billions of tiny floating water droplets and ice crystals!' },
    coal:    { icon: '⚫', title: 'Coal', text: 'Coal formed from giant prehistoric plants pressed deep underground for 300 million years!' },
    copper:  { icon: '🟠', title: 'Copper', text: 'Copper carries electricity super well — it is inside wires, phones, and even the Statue of Liberty!' },
    iron:    { icon: '⚪', title: 'Iron', text: 'Earth’s giant core is mostly iron, and iron even gives our red blood cells their color!' },
    gold:    { icon: '🟡', title: 'Gold', text: 'Gold never rusts and is so bendy that 1 ounce can be hammered into a giant thin sheet!' },
    diamond: { icon: '💎', title: 'Diamonds', text: 'Diamonds are the hardest natural mineral on Earth, squeezed deep underground by intense heat!' },
    gem:     { icon: '💜', title: 'Amethyst', text: 'Amethyst is a purple quartz crystal that grows inside hollow volcanic rocks called geodes!' },
    crystal: { icon: '🔮', title: 'Deep Crystals', text: 'Crystals grow when mineral atoms lock together in neat repeating geometric patterns!' },
    meteor:  { icon: '🌠', title: 'Shooting Stars', text: 'Shooting stars are tiny space rocks burning up brightly as they zoom into Earth’s sky!' }
  };
  var FACT_KEYS = Object.keys(FACTS);
  var XP = { goal: 0, kill: 8, chest: 25, biome: 30, trade: 6, discover: 5, night: 20, village: 30 };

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
      case SAND: fill('#e8d18a'); speckle(['#d9bf70', '#f4e2a6', '#cfb062', '#fff0c0'], 60); break;
      case SANDSTONE:
        fill('#d8b870'); x.fillStyle = '#c2a058'; x.fillRect(0, 4, 16, 1); x.fillRect(0, 10, 16, 1);
        x.fillStyle = '#ecd08a'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 5, 16, 1); x.fillRect(0, 11, 16, 1); speckle(['#c9a95e', '#e6c983'], 20); break;
      case CACTUS:
        fill('#3a9a3a'); x.fillStyle = '#2a7a2a'; x.fillRect(2, 0, 1, 16); x.fillRect(7, 0, 2, 16); x.fillRect(13, 0, 1, 16);
        x.fillStyle = '#6fd06a'; x.fillRect(4, 0, 1, 16); x.fillRect(10, 0, 1, 16);
        for (var ci = 0; ci < 8; ci++) px((rnd() * 16) | 0, (rnd() * 16) | 0, '#e8f0c0'); break;
      case SNOW:
        fill('#8a5a34'); speckle(['#6f4526', '#a06b40'], 30);
        x.fillStyle = '#f4faff'; x.fillRect(0, 0, 16, 5);
        for (var si = 0; si < 16; si++) if (rnd() < 0.55) { x.fillStyle = '#f4faff'; x.fillRect(si, 5, 1, 1 + ((rnd() * 2) | 0)); }
        speckle(['#dcecff', '#ffffff'], 10); break;
      case ICE: fill('#a8dcff'); speckle(['#c8ecff', '#8ccaf4'], 30); x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(2, 3, 5, 1); x.fillRect(3, 4, 2, 1); x.fillRect(9, 10, 4, 1); break;
      case PINE: fill('#1f6a3a'); speckle(['#2a804a', '#175a30', '#3a9a5a', '#124a26'], 70); break;
      case COPPER: stoneBase(); blob('#e0783a', '#ffb07a'); break;
      case GEM: fill('#4a4a58'); speckle(['#3e3e4a', '#5a5a68', '#33333e'], 50); blob('#a04af0', '#e6c4ff'); break;
      case CRYSTAL:
        fill('#3a3a48'); speckle(['#2e2e3a', '#4a4a5a'], 40);
        x.fillStyle = '#7af0ff'; x.fillRect(7, 2, 2, 12); x.fillRect(3, 6, 2, 7); x.fillRect(11, 5, 2, 8);
        x.fillStyle = '#ffffff'; x.fillRect(7, 3, 1, 4); x.fillRect(3, 7, 1, 2); x.fillRect(11, 6, 1, 2);
        x.fillStyle = '#ffe14a'; px(8, 1, '#ffe14a'); px(4, 5, '#ffe14a'); px(12, 4, '#ffe14a'); break;
      case DEEP: fill('#4a4a58'); speckle(['#3e3e4a', '#5a5a68', '#33333e', '#62627a'], 60); x.fillStyle = '#2e2e3a'; x.fillRect(0, 7, 16, 1); break;
      case FLOWER_R: case FLOWER_Y: case FLOWER_B:
        var pc = id === FLOWER_R ? '#ff3a4a' : id === FLOWER_Y ? '#ffd83a' : '#4a8aff';
        x.fillStyle = '#2f9a35'; x.fillRect(7, 8, 2, 8); x.fillRect(4, 11, 3, 2); x.fillRect(9, 12, 3, 2);
        x.fillStyle = pc; x.fillRect(5, 3, 6, 5); x.fillRect(6, 2, 4, 7); x.fillStyle = '#fff4a0'; x.fillRect(7, 4, 2, 2); break;
      case MUSHROOM:
        x.fillStyle = '#f4ead8'; x.fillRect(6, 9, 4, 7);
        x.fillStyle = '#e8283a'; x.fillRect(2, 4, 12, 5); x.fillRect(4, 2, 8, 2);
        x.fillStyle = '#ffffff'; x.fillRect(4, 5, 2, 2); x.fillRect(9, 3, 2, 2); x.fillRect(11, 6, 2, 1); break;
      case PUMPKIN: case JACKO:
        fill('#ff8a1c'); x.fillStyle = '#d96a10'; x.fillRect(4, 0, 1, 16); x.fillRect(11, 0, 1, 16); x.fillStyle = '#ffb04a'; x.fillRect(1, 1, 2, 14);
        x.fillStyle = '#3a8a2a'; x.fillRect(7, 0, 2, 2);
        if (id === JACKO) { x.fillStyle = '#fff36a'; x.fillRect(4, 5, 2, 2); x.fillRect(10, 5, 2, 2); x.fillRect(4, 10, 8, 2); x.fillRect(5, 12, 6, 1); }
        break;
      case GLASS:
        fill('rgba(190,235,255,0.35)'); x.fillStyle = '#d8f4ff'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16);
        x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillRect(3, 3, 1, 4); x.fillRect(4, 3, 2, 1); x.fillRect(10, 9, 3, 1); break;
      case BRICK:
        fill('#b04a34'); x.fillStyle = '#d8c8b0';
        for (var by = 3; by < 16; by += 4) x.fillRect(0, by, 16, 1);
        for (var br = 0; br < 4; br++) { var off = br % 2 ? 4 : 0; x.fillRect(off + 3, br * 4, 1, 3); x.fillRect(off + 11, br * 4, 1, 3); }
        speckle(['#c25a40', '#963c2a'], 20); break;
      case STONEBRICK:
        fill('#8e8e98'); x.fillStyle = '#5e5e68'; x.fillRect(0, 7, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(7, 0, 1, 7); x.fillRect(3, 8, 1, 7); x.fillRect(12, 8, 1, 7);
        x.fillStyle = '#a8a8b2'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 8, 16, 1); speckle(['#80808a', '#9a9aa4'], 16); break;
      case BOOKSHELF:
        fill('#a9763a'); x.fillStyle = '#6a4420'; x.fillRect(0, 0, 16, 2); x.fillRect(0, 7, 16, 2); x.fillRect(0, 14, 16, 2);
        var bk = ['#e8394a', '#2f86f6', '#2fae4a', '#ffd23a', '#8a4ff0', '#ff8a1f'];
        for (var bi = 0; bi < 7; bi++) { x.fillStyle = bk[(bi * 5 + 1) % 6]; x.fillRect(1 + bi * 2, 2, 2, 5); x.fillStyle = bk[(bi * 3 + 2) % 6]; x.fillRect(1 + bi * 2, 9, 2, 5); }
        break;
      case LANTERN:
        x.fillStyle = '#3a3a44'; x.fillRect(7, 0, 2, 3); x.fillRect(4, 3, 8, 2); x.fillRect(4, 13, 8, 2);
        x.fillStyle = '#ffd34a'; x.fillRect(5, 5, 6, 8); x.fillStyle = '#fff6b0'; x.fillRect(6, 6, 3, 4); x.fillStyle = '#3a3a44'; x.fillRect(4, 5, 1, 8); x.fillRect(11, 5, 1, 8); break;
      case PAINT_R: case PAINT_Y: case PAINT_B:
        var pcol = id === PAINT_R ? ['#e8394a', '#ff6a78', '#b82030'] : id === PAINT_Y ? ['#ffd23a', '#fff07a', '#d8a810'] : ['#2f86f6', '#6aaaff', '#1a5ac0'];
        fill(pcol[0]); x.fillStyle = pcol[1]; x.fillRect(0, 0, 16, 2); x.fillRect(0, 0, 2, 16); x.fillStyle = pcol[2]; x.fillRect(0, 14, 16, 2); x.fillRect(14, 0, 2, 16); break;
      case GOLDBLOCK: case DIAMONDBLOCK: case GEMBLOCK: case COPPERBLOCK:
        var mc = id === GOLDBLOCK ? ['#ffd23a', '#fff3a0', '#c89a10'] : id === DIAMONDBLOCK ? ['#3fe6dc', '#d8fffb', '#1aa8a0'] : id === GEMBLOCK ? ['#a04af0', '#e6c4ff', '#6a20b0'] : ['#e0783a', '#ffc08a', '#a8501e'];
        fill(mc[0]); x.fillStyle = mc[1]; x.fillRect(1, 1, 14, 2); x.fillRect(1, 1, 2, 14); x.fillStyle = mc[2]; x.fillRect(1, 13, 14, 2); x.fillRect(13, 1, 2, 14);
        x.fillStyle = mc[1]; x.fillRect(5, 5, 3, 1); x.fillRect(5, 5, 1, 3); break;
      case SNOWBRICK:
        fill('#f0f8ff'); x.fillStyle = '#c0d8ec'; x.fillRect(0, 7, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(7, 0, 1, 7); x.fillRect(3, 8, 1, 7); x.fillRect(12, 8, 1, 7); break;
      case CLOUD:
        fill('#eef8ff'); x.fillStyle = '#ffffff'; x.fillRect(1, 1, 7, 4); x.fillRect(7, 3, 8, 4); x.fillRect(3, 6, 9, 4); x.fillStyle = '#cce4ff'; x.fillRect(0, 12, 16, 4); x.fillStyle = '#ffffff'; x.fillRect(2, 2, 6, 3); x.fillRect(9, 4, 5, 3); break;
      case TNT:
        fill('#d92626'); x.fillStyle = '#a81818'; for (i = 0; i < 16; i += 4) x.fillRect(i, 0, 1, 16);
        x.fillStyle = '#fff5e6'; x.fillRect(0, 5, 16, 6);
        x.fillStyle = '#1a1a2a'; x.fillRect(2, 6, 3, 1); x.fillRect(3, 6, 1, 4); x.fillRect(6, 6, 1, 4); x.fillRect(7, 7, 1, 1); x.fillRect(8, 6, 1, 4); x.fillRect(10, 6, 3, 1); x.fillRect(11, 6, 1, 4);
        x.fillStyle = '#ffd93d'; x.fillRect(7, 1, 2, 3); break;
      case BOUNCE:
        fill('#251c47'); x.fillStyle = '#ff4fd8'; x.fillRect(0, 0, 16, 5); x.fillStyle = '#ffe14a'; x.fillRect(2, 1, 12, 2);
        x.fillStyle = '#00e5ff'; x.fillRect(3, 6, 10, 2); x.fillRect(5, 9, 6, 2); x.fillRect(3, 12, 10, 2); break;
      case VAULT:
        fill('#2d165e'); x.fillStyle = '#ffd93d'; x.fillRect(1, 2, 14, 13); x.fillStyle = '#a465ff'; x.fillRect(2, 3, 12, 11);
        x.fillStyle = '#00e5ff'; x.fillRect(2, 7, 12, 2); x.fillStyle = '#ffe14a'; x.fillRect(6, 5, 4, 6);
        x.fillStyle = '#ffffff'; x.fillRect(7, 6, 2, 2); x.fillRect(3, 4, 2, 1); x.fillRect(11, 4, 2, 1); break;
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
    } else if (kind === 'armor') {
      var ac = ARMOR_COLOR[tier] || '#888';
      x.fillStyle = ac; x.fillRect(3, 3, 10, 10); x.fillRect(1, 3, 3, 5); x.fillRect(12, 3, 3, 5);
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(6, 3, 4, 2); x.fillRect(3, 12, 10, 1);
      x.fillStyle = 'rgba(255,255,255,0.45)'; x.fillRect(4, 5, 2, 6);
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
    } else if (key === 'star') {
      x.fillStyle = '#ffd23a'; x.beginPath();
      for (var si = 0; si < 10; si++) { var sa = -Math.PI / 2 + si * Math.PI / 5, sr = si % 2 ? 3 : 7; x.lineTo(8 + Math.cos(sa) * sr, 8.5 + Math.sin(sa) * sr); }
      x.closePath(); x.fill(); x.fillStyle = '#fff7b0'; x.fillRect(7, 5, 2, 2);
    } else if (key === 'pie') {
      x.fillStyle = '#d08a3a'; x.fillRect(2, 8, 12, 5); x.fillStyle = '#f0b860'; x.fillRect(2, 7, 12, 2); x.fillStyle = '#ff8a1f'; x.fillRect(4, 9, 2, 2); x.fillRect(9, 10, 2, 2); x.fillStyle = '#8a5020'; x.fillRect(2, 13, 12, 1);
    } else if (key === 'wand') {
      for (var wi = 0; wi < 9; wi++) { x.fillStyle = '#7a4a22'; x.fillRect(2 + wi, 13 - wi, 2, 2); }
      x.fillStyle = '#00e5ff'; x.fillRect(9, 2, 5, 5);
      x.fillStyle = '#ffe14a'; x.fillRect(10, 3, 3, 3);
      x.fillStyle = '#ffffff'; x.fillRect(11, 4, 1, 1); x.fillRect(8, 1, 1, 1); x.fillRect(14, 1, 1, 1); x.fillRect(14, 7, 1, 1);
    } else if (key === 'stew') {
      x.fillStyle = '#7a4a22'; x.fillRect(2, 8, 12, 5); x.fillRect(3, 13, 10, 1); x.fillStyle = '#c86a3a'; x.fillRect(3, 7, 10, 2); x.fillStyle = '#e8d8b0'; x.fillRect(5, 7, 2, 1); x.fillRect(9, 7, 2, 1);
    } else {
      var map = { coal: ['#1c1c22', '#555560'], iron: ['#d9a77c', '#fbe3c8'], gold: ['#ffd23a', '#fff7b0'], diamond: ['#3fe6dc', '#e0fffd'], copper: ['#e0783a', '#ffc08a'], gem: ['#a04af0', '#e6c4ff'] }[key] || ['#ccc', '#fff'];
      if (key === 'diamond' || key === 'gem') {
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
        case 'level': [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach(function (f, i) { tone(f, f, 0.14, 'triangle', 0.08, i * 0.09); }); break;
        case 'ore': noise(0.1, 0.08, 900); tone(1200, 1800, 0.12, 'sine', 0.06, 0.04); break;
        case 'trade': tone(660, 880, 0.1, 'sine', 0.06); tone(880, 1175, 0.12, 'sine', 0.06, 0.1); break;
        case 'biome': [440, 554, 659, 880].forEach(function (f, i) { tone(f, f, 0.22, 'sine', 0.06, i * 0.12); }); break;
        case 'fly': tone(320, 760, 0.18, 'sine', 0.07); noise(0.16, 0.04, 1600); break;
        case 'boom': noise(0.45, 0.18, 260); tone(140, 34, 0.42, 'sawtooth', 0.12); tone(90, 28, 0.35, 'triangle', 0.1, 0.04); break;
        case 'zap': tone(1400, 340, 0.14, 'sawtooth', 0.07); tone(900, 1800, 0.09, 'square', 0.05, 0.03); break;
        case 'boing': tone(220, 780, 0.22, 'sine', 0.09); tone(440, 980, 0.16, 'triangle', 0.06, 0.05); break;
        case 'star': [880, 1175, 1568, 2093].forEach(function (f, i) { tone(f, f * 1.08, 0.2, 'sine', 0.07, i * 0.08); }); break;
        case 'fanfare': [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { tone(f, f, 0.2, 'triangle', 0.09, i * 0.08); }); break;
        case 'ring': var rf = 523 * Math.pow(1.122, clamp((G && G.ringCombo) || 1, 1, 10) - 1); tone(rf, rf * 1.25, 0.16, 'sine', 0.09); tone(rf * 1.5, rf * 1.5, 0.14, 'triangle', 0.06, 0.05); break;
      }
    } catch (e) {}
  }

  /* ---------- world generation ---------- */
  /* ---------- world generation ---------- */
  function smoothNoise(rng, n) {
    var a = []; for (var i = 0; i < n + 2; i++) a.push(rng());
    return function (x) {
      var i0 = Math.floor(x), f = x - i0, t = (1 - Math.cos(f * Math.PI)) / 2;
      return a[i0] * (1 - t) + a[i0 + 1] * t;
    };
  }
  // The classic Block Quest 1 world (360 x 72). Kept exactly so old saves keep their builds: it becomes the west end of the big world.
  function generateV1(seed) {
    var W = W1, H = H1;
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
      for (var stp = 0; stp < len; stp++) {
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

  var LEGACY_W = W1 - 1;   // columns 0..358 come from the classic world in migrated saves
  var TRADES = [
    { give: { dirt: 8 }, get: { apple: 2 } }, { give: { coal: 3 }, get: { torch: 8 } }, { give: { copper: 3 }, get: { iron: 1 } },
    { give: { iron: 3 }, get: { gold: 1 } }, { give: { gold: 3 }, get: { diamond: 1 } }, { give: { diamond: 2 }, get: { gem: 1 } },
    { give: { cobble: 10 }, get: { glass: 4 } }, { give: { apple: 2 }, get: { pie: 1 } }, { give: { leaves: 6 }, get: { flower_b: 2 } },
    { give: { sand: 8 }, get: { cactus: 2, sandstone: 4 } }, { give: { gem: 3 }, get: { star: 1 } }, { give: { wood: 4 }, get: { lantern: 2 } },
    { give: { stick: 6 }, get: { copper: 2 } }, { give: { planks: 6 }, get: { bookshelf: 1 } }, { give: { mushroom: 3 }, get: { stew: 2 } },
    { give: { snow: 6 }, get: { snowbrick: 6 } }, { give: { pumpkin: 2 }, get: { jacko: 2 } }, { give: { flower_r: 2 }, get: { paint_r: 6 } }
  ];
  var TRADER_NAMES = ['Mo', 'Pip', 'Lulu', 'Bo', 'Kiki', 'Tumble', 'Nori', 'Bix', 'Daisy', 'Ollie', 'Zuzu', 'Pepper'];
  function villageTrades(seed, k) {
    var r = mulberry32((seed ^ (k * 2654435761)) >>> 0), list = [], pool = TRADES.map(function (t, i) { return i; });
    list.push(k % 2 ? 1 : 0); pool.splice(pool.indexOf(list[0]), 1);
    while (list.length < 5) { var j = (r() * pool.length) | 0; list.push(pool[j]); pool.splice(j, 1); }
    return list;
  }

  // Block Quest 2 world: 4096 x 96 with biomes, deep layers, caves, villages and hidden chests.
  function generate(seed, legacy) {
    var rng = mulberry32((seed ^ 0x5bd1e995) >>> 0), world = new Uint8Array(W * H), surf = new Array(W), biome = new Uint8Array(W), x, y, i;
    function idx(a, b) { return b * W + a; }
    var n1 = smoothNoise(rng, W / 40 + 4), n2 = smoothNoise(rng, W / 14 + 4), n3 = smoothNoise(rng, W / 5 + 4), n4 = smoothNoise(rng, W / 9 + 4);
    // biome zones: home forest, then meadow / desert / snow in a shuffled order, then random (ocean allowed)
    var zones = [[0, 340, 0]], first = [1, 2, 3];
    for (i = 2; i > 0; i--) { var j0 = (rng() * (i + 1)) | 0, tmp = first[i]; first[i] = first[j0]; first[j0] = tmp; }
    var zx = 340, prev = 0, zi = 0;
    while (zx < W) {
      var bz = zi < 3 ? first[zi] : (function () { var c; do { c = (rng() * 5) | 0; } while (c === prev); return c; })();
      var len = bz === 4 ? 60 + rng() * 50 : 150 + rng() * 140;
      zones.push([zx, Math.min(W, Math.round(zx + len)), bz]); prev = bz; zx = Math.round(zx + len); zi++;
    }
    function hfun(b, x) {
      var a = n1(x / 40) - 0.5, c = n2(x / 14) - 0.5, d = n3(x / 5) - 0.5;
      if (b === 1) return 25 + a * 6 + c * 3;
      if (b === 2) return 26 + a * 8 + c * 5 + d;
      if (b === 3) return 20 + a * 22 + c * 8 + d * 2;
      if (b === 4) return SEA + 7 + c * 4;
      return 25 + a * 14 + c * 6 + d * 2;
    }
    var zk = 0;
    for (x = 0; x < W; x++) {
      while (zk < zones.length - 1 && x >= zones[zk][1]) zk++;
      var z = zones[zk], bb = z[2], h = hfun(bb, x), dl = x - z[0], dr = z[1] - x, t;
      if (dl < 10 && zk > 0) { t = 0.5 + dl / 20; t = t * t * (3 - 2 * t); h = h * t + hfun(zones[zk - 1][2], x) * (1 - t); }
      else if (dr < 10 && zk < zones.length - 1) { t = 0.5 + dr / 20; t = t * t * (3 - 2 * t); h = h * t + hfun(zones[zk + 1][2], x) * (1 - t); }
      var sd = Math.abs(x - SPAWN_X), sb = clamp((sd - 6) / 18, 0, 1); sb = sb * sb * (3 - 2 * sb);
      h = 24.5 * (1 - sb) + h * sb;
      biome[x] = bb;
      surf[x] = clamp(Math.round(h), 9, SEA + 10);
    }
    var old = null;
    if (legacy) {
      old = generateV1(seed);
      for (x = 0; x < LEGACY_W; x++) { surf[x] = old.surf[x]; biome[x] = 0; }
      for (x = LEGACY_W; x < LEGACY_W + 30 && x < W; x++) { var tt = (x - LEGACY_W + 1) / 31; tt = tt * tt * (3 - 2 * tt); surf[x] = Math.round(old.surf[LEGACY_W - 1] * (1 - tt) + surf[x] * tt); }
    }
    for (x = 0; x < W; x++) {
      var s = surf[x], b = biome[x], dirtD = 3 + ((rng() * 3) | 0), under = s > SEA - 1, deepY = Math.round(70 + (n4(x / 9) - 0.5) * 6);
      for (y = s; y < H; y++) {
        var id;
        if (y >= H - 1) id = BEDROCK;
        else if (y >= H - 2) id = rng() < 0.5 ? BEDROCK : DEEP;
        else if (y === s) id = under ? (b === 0 && x < 340 ? DIRT : SAND) : b === 2 ? SAND : b === 3 ? SNOW : GRASS;
        else if (y < s + dirtD) id = (b === 2 || b === 4 || (under && x >= 340)) ? SAND : DIRT;
        else if (b === 2 && y < s + dirtD + 4) id = SANDSTONE;
        else id = y >= deepY ? DEEP : STONE;
        world[idx(x, y)] = id;
      }
      for (y = SEA; y < s; y++) world[idx(x, y)] = (b === 3 && y === SEA) ? ICE : WATER;
    }
    function carve(cx, cy, r) {
      for (var yy = Math.floor(cy - r); yy <= Math.ceil(cy + r); yy++) for (var xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) {
        if (xx < 2 || xx >= W - 2 || yy < 0 || yy >= H - 3) continue;
        if (yy < surf[xx] + 4) continue;
        if ((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) > r * r) continue;
        var bk = world[idx(xx, yy)]; if (bk !== BEDROCK && bk !== WATER) world[idx(xx, yy)] = AIR;
      }
    }
    var nW = Math.round(W * 95 / 360);
    for (i = 0; i < nW; i++) {
      var wx = Math.floor(6 + rng() * (W - 12)), wy, ang = rng() * 6.283, ln = 70 + rng() * 150;
      wy = surf[wx] + 8 + rng() * (H - surf[wx] - 14);
      for (var stp = 0; stp < ln; stp++) {
        ang += (rng() - 0.5) * 0.9; wx += Math.cos(ang) * 1.1; wy += Math.sin(ang) * 0.7;
        if (wy < surf[clamp(Math.round(wx), 0, W - 1)] + 5) { wy += 1; ang = Math.abs(ang); }
        if (wy > H - 5) { wy -= 1; ang = -Math.abs(ang); }
        carve(wx, wy, 1.1 + rng() * 1.2);
      }
    }
    var nC = Math.round(W * 30 / 360);
    for (i = 0; i < nC; i++) { var rx = 10 + rng() * (W - 20); carve(rx, surf[Math.floor(rx)] + 14 + rng() * (H - surf[Math.floor(rx)] - 22), 3 + rng() * 3); }
    function vein(type, count, y0, y1, size) {
      for (var k = 0; k < count; k++) {
        var vx = 3 + ((rng() * (W - 6)) | 0), lo = Math.max(y0, surf[vx] + 3), vy = Math.floor(lo + rng() * Math.max(1, y1 - lo));
        if (vy >= H - 2 || vy < lo) continue;
        var n = size + ((rng() * 3) | 0);
        for (var j = 0; j < n; j++) {
          if (vx > 1 && vx < W - 1 && vy > 0 && vy < H - 2) { var cur = world[idx(vx, vy)]; if (cur === STONE || cur === DEEP) world[idx(vx, vy)] = type; }
          vx += ((rng() * 3) | 0) - 1; vy += ((rng() * 3) | 0) - 1;
        }
      }
    }
    var sc = W / 360;
    vein(COAL, Math.round(300 * sc), 20, 72, 6);
    vein(COPPER, Math.round(170 * sc), 28, 80, 5);
    vein(IRON, Math.round(170 * sc), 36, 90, 4);
    vein(GOLD, Math.round(80 * sc), 50, 93, 3);
    vein(GEM, Math.round(45 * sc), 66, 93, 3);
    vein(DIAMOND, Math.round(55 * sc), 60, 93, 2);
    vein(CRYSTAL, Math.round(14 * sc), 84, 94, 1);
    // surface life: trees, pines, cacti, flowers, mushrooms, pumpkins
    function tree(tx, sx, pine) {
      var th = (pine ? 5 : 4) + ((rng() * 2) | 0), top = sx - th, ly, lx;
      for (var yy = sx - 1; yy >= top; yy--) world[idx(tx, yy)] = WOOD;
      if (pine) {
        for (ly = top - 2; ly <= top + 3; ly++) { var hw = ly <= top - 1 ? 0 : ly <= top + 1 ? 1 : 2; for (lx = tx - hw; lx <= tx + hw; lx++) if (lx > 0 && lx < W - 1 && ly >= 0 && world[idx(lx, ly)] === AIR) world[idx(lx, ly)] = PINE; }
      } else {
        for (ly = top - 2; ly <= top + 1; ly++) { var half = (ly === top - 2) ? 1 : 2; for (lx = tx - half; lx <= tx + half; lx++) if (lx > 0 && lx < W - 1 && ly >= 0 && world[idx(lx, ly)] === AIR) world[idx(lx, ly)] = LEAVES; }
      }
    }
    var startX = legacy ? LEGACY_W + 2 : 4, tx = startX;
    while (tx < W - 5) {
      var sx = surf[tx], bt = biome[tx], topB = world[idx(tx, sx)], free = world[idx(tx, sx - 1)] === AIR && sx < SEA;
      if (!free || Math.abs(tx - SPAWN_X) <= 2) { tx++; continue; }
      if (bt === 0 && topB === GRASS) {
        if (rng() < 0.33) { tree(tx, sx, false); tx += 4 + ((rng() * 5) | 0); continue; }
        var rf = rng(); if (rf < 0.08) world[idx(tx, sx - 1)] = MUSHROOM; else if (rf < 0.14) world[idx(tx, sx - 1)] = rng() < 0.5 ? FLOWER_R : FLOWER_Y; else if (rf < 0.15) world[idx(tx, sx - 1)] = PUMPKIN;
      } else if (bt === 1 && topB === GRASS) {
        if (rng() < 0.04) { tree(tx, sx, false); tx += 4; continue; }
        var rm = rng(); if (rm < 0.4) world[idx(tx, sx - 1)] = rm < 0.17 ? FLOWER_R : rm < 0.34 ? FLOWER_Y : FLOWER_B; else if (rm < 0.44) world[idx(tx, sx - 1)] = PUMPKIN;
      } else if (bt === 2 && topB === SAND) {
        if (rng() < 0.12) { var ch = 1 + ((rng() * 3) | 0); for (var cy2 = 1; cy2 <= ch; cy2++) world[idx(tx, sx - cy2)] = CACTUS; tx += 3; continue; }
      } else if (bt === 3 && topB === SNOW) {
        if (rng() < 0.28) { tree(tx, sx, true); tx += 4 + ((rng() * 5) | 0); continue; }
      }
      tx += 1;
    }
    // villages: flattened plot with huts, a trader, a lantern post and a chest
    var villages = [], vk = 0;
    for (var vx = 520 + ((rng() * 80) | 0); vx < W - 60; vx += 380 + ((rng() * 220) | 0)) {
      var vb = biome[vx], vb2 = biome[vx + 26];
      if (vb === 4 || vb2 === 4) { vx -= 200; if (vk > 99) break; vk++; continue; }
      var hs = []; for (x = vx; x < vx + 26; x++) hs.push(surf[x]); hs.sort(function (a, c) { return a - c; });
      var h0 = Math.min(hs[13], SEA - 2);
      var topId = vb === 2 ? SAND : vb === 3 ? SNOW : GRASS, wall = vb === 2 ? SANDSTONE : vb === 3 ? SNOWBRICK : PLANKS, roof = vb === 2 ? SANDSTONE : vb === 3 ? STONEBRICK : BRICK;
      for (x = vx - 2; x < vx + 28; x++) {
        for (y = Math.max(0, h0 - 14); y < h0; y++) world[idx(x, y)] = AIR;
        for (y = h0; y < h0 + 5; y++) { var cur2 = world[idx(x, y)]; if (y === h0) world[idx(x, y)] = topId; else if (cur2 === AIR || cur2 === WATER || cur2 === LEAVES || cur2 === WOOD || cur2 === PINE || cur2 === CACTUS) world[idx(x, y)] = vb === 2 ? SAND : DIRT; }
        surf[x] = h0;
      }
      var huts = [vx + 1, vx + 15];
      huts.forEach(function (x0, hi) {
        var yy;
        for (yy = h0 - 4; yy <= h0 - 1; yy++) { world[idx(x0, yy)] = wall; world[idx(x0 + 7, yy)] = wall; }
        for (var rx2 = x0 - 1; rx2 <= x0 + 8; rx2++) world[idx(rx2, h0 - 5)] = roof;
        for (rx2 = x0 + 1; rx2 <= x0 + 6; rx2++) world[idx(rx2, h0 - 6)] = roof;
        world[idx(x0, h0 - 1)] = AIR; world[idx(x0, h0 - 2)] = AIR;               // door
        world[idx(x0 + 7, h0 - 3)] = GLASS;                                      // window
        world[idx(x0 + 3, h0 - 4)] = LANTERN;
        if (hi === 0) world[idx(x0 + 6, h0 - 1)] = BOOKSHELF; else world[idx(x0 + 5, h0 - 1)] = CHEST;
      });
      // garden + lantern post between the huts
      world[idx(vx + 11, h0 - 1)] = PLANKS; world[idx(vx + 11, h0 - 2)] = PLANKS; world[idx(vx + 11, h0 - 3)] = LANTERN;
      if (vb !== 2 && vb !== 3) { world[idx(vx + 10, h0 - 1)] = PUMPKIN; world[idx(vx + 12, h0 - 1)] = FLOWER_R; world[idx(vx + 13, h0 - 1)] = FLOWER_Y; }
      var tid = villages.length;
      villages.push({ id: tid, x: vx, w: 26, y: h0, biome: vb, npc: { x: vx + 1 + 4.5, y: h0, name: TRADER_NAMES[(seed + tid * 7) % TRADER_NAMES.length] }, trades: villageTrades(seed, tid) });
    }
    // hidden cave chests
    var nChest = Math.round(W / 85);
    for (i = 0; i < nChest * 6 && nChest > 0; i++) {
      var cx2 = 380 + ((rng() * (W - 400)) | 0), cy3 = 40 + ((rng() * (H - 44)) | 0);
      if (world[idx(cx2, cy3)] === AIR && world[idx(cx2, cy3 - 1)] === AIR && world[idx(cx2, cy3 + 1)] !== AIR && world[idx(cx2, cy3 + 1)] !== WATER) { world[idx(cx2, cy3)] = CHEST; nChest--; }
    }
    for (y = 0; y < H; y++) { world[idx(0, y)] = BEDROCK; world[idx(W - 1, y)] = BEDROCK; }
    if (old) {
      for (y = 0; y < H1 - 2; y++) for (x = 0; x < LEGACY_W; x++) world[idx(x, y)] = old.world[y * W1 + x];
    }
    // Floating Sky Castles & Cloud Temples + Rainbow Sky Rings!
    function skyIsland(cx, cy, rad, castle) {
      for (var ix = cx - rad; ix <= cx + rad; ix++) {
        if (ix < 4 || ix >= W - 4) continue;
        var d = Math.abs(ix - cx);
        var th = d <= rad - 2 ? 2 : 1;
        for (var dy = 0; dy < th; dy++) {
          var iy = cy + dy;
          if (iy < 3 || iy > 14) continue;
          if (world[idx(ix, iy)] === AIR) world[idx(ix, iy)] = (dy === 0 && d <= Math.max(2, rad - 3)) ? RAINBOW : CLOUD;
        }
      }
      if (castle && cy - 4 >= 2) {
        // Cloud castle pillars + rainbow arch!
        for (var py2 = cy - 3; py2 <= cy - 1; py2++) {
          if (world[idx(cx - 3, py2)] === AIR) world[idx(cx - 3, py2)] = CLOUD;
          if (world[idx(cx + 3, py2)] === AIR) world[idx(cx + 3, py2)] = CLOUD;
        }
        for (var ax2 = cx - 3; ax2 <= cx + 3; ax2++) if (world[idx(ax2, cy - 4)] === AIR) world[idx(ax2, cy - 4)] = RAINBOW;
      }
      if (cy - 1 >= 3) {
        if (world[idx(cx, cy - 1)] === AIR) world[idx(cx, cy - 1)] = castle ? VAULT : CHEST;
        if (cx - 2 > 4 && world[idx(cx - 2, cy - 1)] === AIR) world[idx(cx - 2, cy - 1)] = LANTERN;
        if (cx + 2 < W - 4 && world[idx(cx + 2, cy - 1)] === AIR) world[idx(cx + 2, cy - 1)] = BOUNCE;
      }
    }
    // Starter Sky Castle right above spawn + a ground Brain Vault nearby so kids can discover it fast!
    skyIsland(SPAWN_X + 6, 10, 7, true);
    var vgx = SPAWN_X + 9, vgy = surf[vgx] - 1;
    if (vgy > 4 && world[idx(vgx, vgy)] === AIR) world[idx(vgx, vgy)] = VAULT;
    var rings = [];
    // Welcoming Sky Ring arc right above spawn!
    [[SPAWN_X - 8, 13], [SPAWN_X - 2, 9], [SPAWN_X + 16, 8], [SPAWN_X + 25, 10], [SPAWN_X + 34, 8]].forEach(function (pt, ri) {
      rings.push({ id: ri, x: pt[0], y: pt[1], cd: 0 });
    });
    for (var sx2 = 60; sx2 < W - 40; sx2 += 110 + ((rng() * 100) | 0)) {
      if (Math.abs(sx2 - (SPAWN_X + 6)) < 45) continue;
      var sy2 = 7 + ((rng() * 6) | 0);
      skyIsland(sx2, sy2, 5 + ((rng() * 3) | 0), rng() < 0.55);
      rings.push({ id: rings.length, x: sx2 - 14, y: Math.max(5, sy2 - 1), cd: 0 });
      rings.push({ id: rings.length, x: sx2 + 14, y: Math.max(5, sy2 - 2), cd: 0 });
    }
    // Also tuck Brain Vaults into villages
    villages.forEach(function (v) { var vx2 = v.x + 12, vy2 = v.y - 1; if (vy2 > 4 && world[idx(vx2, vy2)] === AIR) world[idx(vx2, vy2)] = VAULT; });
    return { world: world, surf: surf, biome: biome, villages: villages, zones: zones, rings: rings };
  }
  // loot for chests that come with the world (caves / villages): deeper = better
  function chestLoot(seed, x, y) {
    var r = mulberry32((seed ^ (x * 73856093) ^ (y * 19349663)) >>> 0), d = y, loot = {};
    function add(k, n) { loot[k] = (loot[k] || 0) + n; }
    add('apple', 2 + ((r() * 3) | 0)); add('torch', 3 + ((r() * 4) | 0));
    if (d < 55) { add(r() < 0.5 ? 'copper' : 'coal', 3 + ((r() * 3) | 0)); add('iron', 1 + ((r() * 2) | 0)); }
    else if (d < 75) { add('iron', 2 + ((r() * 2) | 0)); add('gold', 1 + ((r() * 2) | 0)); if (r() < 0.35) add('diamond', 1); }
    else { add('gold', 2); add(r() < 0.5 ? 'diamond' : 'gem', 1 + ((r() * 2) | 0)); if (r() < 0.25) add('star', 1); }
    if (r() < 0.4) add('pie', 1);
    return loot;
  }

  /* ---------- game state ---------- */
  var G = null;
  var UI = null;
  var raf = 0;
  var opts = {};
  var keys = {};
  var built = false;

  function freshStats() { return { broken: 0, placed: 0, kills: 0, nights: 0, deepest: 0, walked: 0, ate: 0, trades: 0, chests: 0, villages: 0, sand: 0, farthest: 0, biomes: {} }; }
  function newGame(seed, legacy) {
    var gen = generate(seed, !!legacy);
    var spawnX = SPAWN_X + 0.5;
    var g = {
      seed: seed, legacy: !!legacy, world: gen.world, base: new Uint8Array(gen.world), surf: gen.surf, biome: gen.biome, villages: gen.villages, rings: gen.rings || [],
      inv: {}, pick: 0, sword: 0, armor: 0, sel: 0, hotbar: HOTBAR.slice(), flags: {}, stats: freshStats(), goals: {}, xp: 0, seen: {}, facts: {}, pet: '', skin: 'blue', vseen: {},
      t: 0.02, day: 1, muted: false, helpSeen: false, welcomed: false,
      spawn: { x: spawnX, y: gen.surf[SPAWN_X] },
      player: { x: spawnX, y: gen.surf[SPAWN_X], vx: 0, vy: 0, w: 0.7, h: 1.8, face: 1, onGround: false, hp: 10, inv: 0, lastHurt: -99, swing: 0, regen: 0, anim: 0, inWater: false, fly: false },
      petE: { x: spawnX - 1.2, y: gen.surf[SPAWN_X], vy: 0, face: 1, anim: 0 },
      mobs: [], particles: [], floats: [], tnts: [], bolts: [], meteors: [], meteorTimer: 38, bossTimer: 75, shake: 0, waves: [], eshots: [], bossesBeaten: {}, wandCd: 0, boostT: 0, ringCombo: 0, ringTimer: 0, petCd: 2.5, strikeFx: null, mining: null, camX: 0, camY: 0, time: 0, mobTimer: 2, caveTimer: 5,
      nightPhase: 0, nightDied: false, wasNight: false, dirty: false, lastSave: 0, paused: false, atkCd: 0, placeCd: 0, hurtFlash: 0, goalTimer: 0,
      touchMode: 'mine', stars: [], mobSeq: 1, lastBiome: -1, walkAcc: 0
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
      v: 2, gv: GEN_VER, seed: G.seed, legacy: G.legacy ? 1 : 0, edits: edits, inv: G.inv, pick: G.pick, sword: G.sword, armor: G.armor, sel: G.sel, hotbar: G.hotbar,
      flags: G.flags, stats: G.stats, goals: G.goals, xp: G.xp, seen: G.seen, facts: G.facts || {}, pet: G.pet, skin: G.skin, vseen: G.vseen, welcomed: !!G.welcomed,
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
  function cleanInv(o) { var inv = {}; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { var v = o[k]; if (ITEM_NAME[k] && Number.isFinite(v) && v > 0) inv[k] = Math.min(99999, Math.floor(v)); }); return inv; }
  function cleanHotbar(a) { var out = HOTBAR.slice(); if (Array.isArray(a)) for (var i = 0; i < 9; i++) if (typeof a[i] === 'string' && (ITEM_BLOCK[a[i]] || FOOD[a[i]])) out[i] = a[i]; return out; }
  function cleanSeen(o) { var s = {}; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { if (ITEM_NAME[k]) s[k] = 1; }); return s; }
  function cleanStats(o) {
    var s = freshStats();
    if (o && typeof o === 'object') Object.keys(s).forEach(function (k) { if (k === 'biomes') { if (o.biomes && typeof o.biomes === 'object') BIOME_IDS.forEach(function (b) { if (o.biomes[b]) s.biomes[b] = 1; }); } else if (Number.isFinite(o[k])) s[k] = Math.max(0, o[k]); });
    return s;
  }
  function validateWorld(d) {
    if (!d || typeof d !== 'object' || (d.v !== 1 && d.v !== 2) || typeof d.seed !== 'number' || !isFinite(d.seed) || !Array.isArray(d.edits) || d.edits.length % 2) return null;
    var n = d.v === 1 ? W1 * H1 : W * H, i, e = d.edits;
    for (i = 0; i < e.length; i += 2) { if (!Number.isInteger(e[i]) || e[i] < 0 || e[i] >= n || !Number.isInteger(e[i + 1]) || (e[i + 1] !== AIR && !BLOCKS[e[i + 1]])) return null; }
    var goals = {}; if (d.goals && typeof d.goals === 'object') GOALS.forEach(function (g) { if (d.goals[g.id]) goals[g.id] = d.goals[g.id]; });
    var num = function (v, lo, hi, def) { return Number.isFinite(v) ? clamp(v, lo, hi) : def; };
    var chests = {}; if (d.chests && typeof d.chests === 'object') Object.keys(d.chests).forEach(function (k) { if (/^\d+,\d+$/.test(k) && d.chests[k] && typeof d.chests[k] === 'object') chests[k] = cleanInv(d.chests[k]); });
    var clean = {
      v: d.v, seed: d.seed, legacy: d.v === 1 ? 1 : (d.legacy ? 1 : 0), edits: e.slice(), inv: cleanInv(d.inv), pick: clamp(d.pick | 0, 0, PICK_SPEED.length - 1), sword: clamp(d.sword | 0, 0, SWORD_DMG.length - 1),
      armor: clamp(d.armor | 0, 0, ARMOR_BLOCK.length - 1), sel: clamp(d.sel | 0, 0, 8), hotbar: cleanHotbar(d.hotbar),
      flags: d.flags && typeof d.flags === 'object' ? d.flags : {}, stats: cleanStats(d.stats), goals: goals, xp: num(d.xp, 0, 1e7, 0), seen: cleanSeen(d.seen),
      pet: PETS.some(function (p) { return p.id === d.pet; }) ? d.pet : '', skin: SKINS.some(function (s) { return s.id === d.skin; }) ? d.skin : 'blue', welcomed: !!d.welcomed,
      t: num(d.t, 0, 1, 0.02), day: clamp(d.day | 0, 1, 99999), muted: !!d.muted, helpSeen: true,
      px: num(d.px, 2, (d.v === 1 ? W1 : W) - 2, SPAWN_X), py: num(d.py, 2, H - 2, 20), hp: clamp(d.hp | 0, 1, 10), ts: Date.now()
    };
    if (d.v === 1) { delete clean.xp; delete clean.hotbar; delete clean.seen; }
    return { clean: clean, chests: chests };
  }
  function applyWorld(v) {
    try { localStorage.setItem(saveKey(), JSON.stringify(v.clean)); localStorage.setItem(saveKey() + '_c', JSON.stringify(v.chests)); } catch (e) { toast('⚠️', 'Couldn’t load that world', 'Browser storage is full or blocked.', 'bq-warn'); return false; }
    G = loadGame(); G.helpSeen = true; closePanel(); UI.hbSig = ''; UI.craftSig = ''; UI.goalSig = ''; UI.gSig = ''; UI.tSig = '';
    if (UI.muteBtn) UI.muteBtn.textContent = G.muted ? '🔇' : '🔊';
    G.camX = G.player.x - 12; G.camY = G.player.y - 8; G.warned1 = !!(global.PlayClock && PlayClock.left() <= PlayClock.WARN_AT);
    toast('📂', 'World loaded ✓', ''); saveNow(); afterLoad(); return true;
  }
  function progressSummary() { return { goals: Object.keys(G.goals).length, total: GOALS.length, level: levelOf(G.xp || 0) }; }
  // Fair XP for players who come from Block Quest 1: every finished goal plus a bit for blocks, monsters and nights.
  function legacyXP(d) {
    var xp = 0, s = d.stats || {};
    GOALS.forEach(function (gl) { if (d.goals && d.goals[gl.id]) xp += gl.xp; });
    xp += Math.min(3000, (s.broken | 0)) + Math.min(1500, (s.kills | 0) * 5) + Math.min(800, (s.nights | 0) * 20);
    return xp;
  }
  function validSave(d) { return d && (d.v === 1 || d.v === 2) && typeof d.seed === 'number' && Array.isArray(d.edits); }
  function loadGame() {
    var raw = null, d = null;
    try { raw = localStorage.getItem(saveKey()); if (raw) d = JSON.parse(raw); } catch (e) { d = null; }
    if (!validSave(d)) { var fresh = newGame((Math.random() * 1e9) | 0, false); fresh.welcomed = true; return fresh; }
    var g, i, ix;
    if (d.v === 1) {
      // Block Quest 1 save: the old 360-wide world becomes the west end of the new big world (same spots, same builds).
      g = newGame(d.seed, true);
      for (i = 0; i + 1 < d.edits.length; i += 2) {
        ix = d.edits[i]; var ox = ix % W1, oy = Math.floor(ix / W1), id = d.edits[i + 1];
        if (ix >= 0 && ix < W1 * H1 && ox < LEGACY_W && oy < H1 - 2 && (id === AIR || BLOCKS[id])) g.world[oy * W + ox] = id;
      }
      g.xp = Math.max(Number(d.xp) || 0, legacyXP(d));
      g.migrated = true;
    } else {
      g = newGame(d.seed, !!d.legacy);
      for (i = 0; i + 1 < d.edits.length; i += 2) { ix = d.edits[i]; if (ix >= 0 && ix < g.world.length && (d.edits[i + 1] === AIR || BLOCKS[d.edits[i + 1]])) g.world[ix] = d.edits[i + 1]; }
      g.xp = Number.isFinite(d.xp) ? Math.max(0, d.xp) : 0;
      g.welcomed = !!d.welcomed;
    }
    g.inv = cleanInv(d.inv); g.pick = clamp(d.pick | 0, 0, 4); g.sword = clamp(d.sword | 0, 0, 4); g.armor = clamp(d.armor | 0, 0, 4); g.sel = clamp(d.sel | 0, 0, 8);
    g.hotbar = cleanHotbar(d.hotbar);
    g.flags = d.flags && typeof d.flags === 'object' ? d.flags : {}; g.stats = cleanStats(d.stats); g.goals = d.goals && typeof d.goals === 'object' ? d.goals : {};
    g.seen = cleanSeen(d.seen);
    if (d.v === 1) Object.keys(g.inv).forEach(function (k) { g.seen[k] = 1; });
    g.pet = PETS.some(function (p) { return p.id === d.pet; }) ? d.pet : ''; g.skin = SKINS.some(function (s) { return s.id === d.skin; }) ? d.skin : 'blue';
    g.vseen = d.vseen && typeof d.vseen === 'object' ? d.vseen : {};
    g.facts = (d.facts && typeof d.facts === 'object') ? d.facts : {};
    g.t = typeof d.t === 'number' ? d.t : 0.02; g.day = d.day || 1; g.muted = !!d.muted; g.helpSeen = !!d.helpSeen;
    if (typeof d.px === 'number' && typeof d.py === 'number') {
      g.player.x = clamp(d.px, 2, W - 2); g.player.y = clamp(d.py, 2, H - 2);
      // make sure we aren't stuck inside blocks after loading
      var guard = 0; while (collides(g, g.player) && guard++ < 80) g.player.y -= 1;
    }
    g.player.hp = typeof d.hp === 'number' ? clamp(d.hp | 0, 1, 10) : 10;
    g.petE.x = g.player.x - 1.2; g.petE.y = g.player.y;
    g.camX = g.player.x - 12; g.camY = g.player.y - 8;
    return g;
  }
  // After a load: quietly hand out goals that are already done (no chest pile-up) and say hello to Block Quest 2.
  function afterLoad() {
    if (!G) return;
    var got = 0, xp = 0, lv0 = levelOf(G.xp || 0);
    var first = !G.welcomed;
    if (first) {
      for (var pass = 0; pass < 3; pass++) GOALS.forEach(function (gl) {
        if (G.goals[gl.id] || !gl.test(G)) return;
        G.goals[gl.id] = Date.now(); got++; xp += gl.xp;
        Object.keys(gl.reward).forEach(function (k) { G.inv[k] = (G.inv[k] || 0) + gl.reward[k]; G.seen[k] = 1; });
      });
      G.xp = (G.xp || 0) + xp;
      G.welcomed = true; G.dirty = true;
      var lv = levelOf(G.xp);
      if (G.migrated || got || lv > 1) {
        setTimeout(function () {
          if (!G || !UI) return;
          toast('🎉', 'Welcome to Block Quest 2!', 'Your world is 11× bigger now — explore east ➡️', 'bq-goal', 6000);
          if (got) toast('🏆', 'You already earned ' + got + ' new goal' + (got > 1 ? 's' : '') + '!', 'Rewards are in your backpack. You are level ' + lv + ' ⭐', 'bq-goal', 6000);
          else if (lv > 1) toast('⭐', 'You start at level ' + lv + '!', 'For everything you did before.', 'bq-goal', 6000);
        }, 900);
      }
      if (opts.onStars && got) { try { opts.onStars(got); } catch (e) {} }
      if (UI) { UI.gSig = ''; UI.hbSig = ''; }
    }
    if (!G.flags.bq3toys) {
      G.flags.bq3toys = 1;
      if (!have('wand')) G.inv.wand = 1;
      if (have('tnt') < 6) G.inv.tnt = (G.inv.tnt || 0) + 6;
      if (have('bounce') < 4) G.inv.bounce = (G.inv.bounce || 0) + 4;
      G.seen.wand = 1; G.seen.tnt = 1; G.seen.bounce = 1;
      // Place Wand and TNT onto empty/default hotbar slots so kids can play with them right away
      if (G.hotbar[4] === 'leaves' && !have('leaves')) G.hotbar[4] = 'wand';
      if (G.hotbar[7] === 'lamp' && !have('lamp')) G.hotbar[7] = 'tnt';
      G.dirty = true;
    }
    if (!G.pet && !G.flags.bq4pet) { G.flags.bq4pet = 1; G.pet = 'dog'; G.dirty = true; }
    G.lastLevel = levelOf(G.xp || 0);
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
    var fl = { wood: 'got_wood', coal: 'got_coal', iron: 'got_iron', gold: 'got_gold', diamond: 'got_diamond', copper: 'got_copper', gem: 'got_gem', star: 'got_star' }[key];
    if (fl) G.flags[fl] = 1;
    if (key === 'sand') G.stats.sand = (G.stats.sand || 0) + n;
    if (G.seen && !G.seen[key] && ITEM_NAME[key]) { G.seen[key] = 1; discovered(key); }
    if (UI) UI.hbSig = '';
  }
  function discovered(key) {
    gainXP(XP.discover, true);
    toast('📖', 'New in your Book: ' + ITEM_NAME[key] + '!', '+' + XP.discover + ' XP', 'bq-book');
    // new building blocks hop into a free hotbar slot so kids can use them right away
    if (ITEM_BLOCK[key] && G.hotbar.indexOf(key) < 0) {
      for (var i = 0; i < AUTO_SLOTS.length; i++) { var s = AUTO_SLOTS[i]; if (!have(G.hotbar[s])) { G.hotbar[s] = key; break; } }
    }
  }
  /* ---------- XP & levels ---------- */
  function gainXP(n, quiet) {
    if (!G || !n) return;
    if (G && G.boostT > 0) n = Math.round(n * 2);
    G.xp = (G.xp || 0) + n; G.dirty = true;
    var lv = levelOf(G.xp);
    if (lv > (G.lastLevel || 1)) { var from = G.lastLevel || 1; G.lastLevel = lv; levelUp(lv, from); }
    if (!quiet && n >= 3) floatText(G.player.x, G.player.y - 2.4, '+' + n + ' XP', '#7ff6ff');
  }
  function unlocksBetween(from, to) {
    var u = [];
    SKINS.forEach(function (s) { if (s.lvl > from && s.lvl <= to) u.push('👕 ' + s.name + ' outfit'); });
    PETS.forEach(function (p) { if (p.lvl > from && p.lvl <= to) u.push(p.icon + ' ' + p.name + ' pet'); });
    RECIPES.forEach(function (r) { if (r.lvl && r.lvl > from && r.lvl <= to) u.push('🔨 ' + r.name.replace(/ x\d+$/, '')); });
    return u;
  }
  function levelUp(lv, from) {
    sfx('level');
    var p = G.player, cols = ['#ff4d4d', '#ffe14a', '#4ccf5b', '#4aa6ff', '#ff4fd8', '#00e5ff'];
    for (var i = 0; i < 6; i++) burst(p.x, p.y - 1.2, cols[i], 8, 7, 6);
    var u = unlocksBetween(from, lv);
    toast('⭐', 'Level ' + lv + '!', u.length ? 'Unlocked: ' + u.join(', ') : 'You are getting stronger!', 'bq-goal bq-level', 5200);
    if (!isTouchUI() && UI && UI.banner) notify('⭐ LEVEL ' + lv + '! ⭐', 2600);
    if (UI) { UI.gSig = ''; UI.craftSig = ''; }
    G.levelFlash = 1.6;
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
    var xpTxt = goal.xp ? ' +' + goal.xp + ' XP' : '';
    if (MP && MP.role === 'client') {
      toast(goal.icon, 'Goal complete: ' + goal.title + '!', 'Treasure went into your backpack! 🎁 +1 ⭐' + xpTxt, 'bq-goal');
      Object.keys(goal.reward).forEach(function (k) { addItem(k, goal.reward[k]); });
    } else {
      toast(goal.icon, 'Goal complete: ' + goal.title + '!', 'A treasure chest appeared nearby! 🎁 +1 ⭐' + xpTxt, 'bq-goal');
      spawnChest(goal);
    }
    if (opts.onStars) { try { opts.onStars(1); } catch (e) {} }
    UI.goalSig = ''; UI.gSig = '';
    gainXP(goal.xp, true);
    saveNow();
  }
  function goalOrder() { return GOALS.map(function (g, i) { return [g.t * 1000 + i, g]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (a) { return a[1]; }); }
  var GOALS_SORTED = null;
  function nextGoal() { GOALS_SORTED = GOALS_SORTED || goalOrder(); for (var i = 0; i < GOALS_SORTED.length; i++) if (!G.goals[GOALS_SORTED[i].id]) return GOALS_SORTED[i]; return null; }
  function checkGoals() {
    if (G._chk) return;
    G._chk = true;
    try { GOALS.forEach(function (goal) { if (!G.goals[goal.id] && goal.test(G)) unlockGoal(goal); }); } finally { G._chk = false; }
  }
  /* ---------- Educational Fun: Grade-Matched Quizzes, Brain Vaults, Brain Boost, Discovery Facts ---------- */
  function discoverFact(key) {
    if (!G || !FACTS[key]) return;
    if (!G.facts) G.facts = {};
    if (G.facts[key]) return;
    G.facts[key] = 1; G.dirty = true;
    var f = FACTS[key];
    toast('🔬', 'Fun Fact: ' + f.title + '!', f.text + ' (+10 XP)', 'bq-goal');
    gainXP(10, true);
  }
  function makeQuizQuestion() {
    if (global.KidsLearn && opts) { var lq = KidsLearn.next(opts.grade, !!(opts.adult || opts.readingGate)); if (lq) return lq; }
    var gr = (opts && (opts.adult || opts.readingGate)) ? 'adult' : ((opts && opts.grade) || 'grade2');
    function shuf(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
    if (gr === 'prek') {
      if (Math.random() < 0.5) {
        var emojis = [['🍎', 'apples'], ['⭐', 'stars'], ['🐸', 'frogs'], ['🦋', 'butterflies'], ['🌈', 'rainbows']];
        var em = pick(emojis), cnt = 2 + ((Math.random() * 5) | 0);
        var opts3 = [String(cnt)];
        while (opts3.length < 3) { var w = String(clamp(cnt + ((Math.random() < 0.5 ? -1 : 1) * (1 + ((Math.random() * 2) | 0))), 1, 9)); if (opts3.indexOf(w) < 0) opts3.push(w); }
        return { q: em[0].repeat(cnt) + '  How many ' + em[1] + '?', a: String(cnt), ch: shuf(opts3), hint: 'Count them slowly with your finger: 1, 2, 3…' };
      }
      var pk = pick([
        { q: '🍌 What color is a banana?', a: 'Yellow 💛', ch: ['Yellow 💛', 'Blue 💙', 'Purple 💜'], hint: 'Bananas are bright like the sun!' },
        { q: '🐮 Which animal says MOO?', a: 'Cow 🐮', ch: ['Cow 🐮', 'Duck 🦆', 'Cat 🐱'], hint: 'It lives on a farm and gives milk!' },
        { q: '🔺 How many sides does a triangle have?', a: '3', ch: ['3', '4', '2'], hint: 'Count the corners: 1, 2, 3!' },
        { q: '🐶 "Dog" starts with which letter?', a: 'D', ch: ['D', 'M', 'S'], hint: 'Say D-d-dog out loud!' },
        { q: '🐸 Which animal hops and says RIBBIT?', a: 'Frog 🐸', ch: ['Frog 🐸', 'Fish 🐟', 'Bear 🐻'], hint: 'It is green and loves ponds!' },
        { q: '☀️ When do we see the bright sun?', a: 'Daytime ☀️', ch: ['Daytime ☀️', 'Bedtime 🌙', 'Underground ⛏️'], hint: 'We wake up when the sun comes up!' }
      ]);
      return { q: pk.q, a: pk.a, ch: shuf(pk.ch), hint: pk.hint };
    }
    if (gr === 'grade2') {
      if (Math.random() < 0.55) {
        var add = Math.random() < 0.65;
        var a = add ? 6 + ((Math.random() * 19) | 0) : 14 + ((Math.random() * 18) | 0);
        var b = add ? 4 + ((Math.random() * 14) | 0) : 3 + ((Math.random() * 11) | 0);
        var ans = add ? a + b : a - b;
        var c2 = [String(ans)];
        while (c2.length < 4) { var w2 = String(Math.max(1, ans + ((Math.random() < 0.5 ? -1 : 1) * (1 + ((Math.random() * 4) | 0))))); if (c2.indexOf(w2) < 0) c2.push(w2); }
        return { q: '🧮 What is ' + a + (add ? ' + ' : ' − ') + b + '?', a: String(ans), ch: shuf(c2), hint: add ? 'Start at ' + a + ' and count up ' + b + '!' : 'Start at ' + a + ' and count back ' + b + '!' };
      }
      var g2 = pick([
        { q: '🌱 What do plants need from the sky to make food?', a: 'Sunlight ☀️', ch: ['Sunlight ☀️', 'Rocks 🪨', 'Shoes 👟', 'Metal 🔩'], hint: 'Green leaves soak up bright rays!' },
        { q: '🕷️ How many legs does a spider have?', a: '8', ch: ['8', '6', '4', '10'], hint: 'More than an insect (6)!' },
        { q: '📖 Which word is spelled right?', a: 'friend', ch: ['friend', 'frend', 'freind', 'frind'], hint: 'Remember: fri-END!' },
        { q: '🔢 Count by 5s: 5, 10, 15, ___?', a: '20', ch: ['20', '18', '25', '16'], hint: 'Add 5 to 15!' },
        { q: '❄️ Frozen water is called…', a: 'Ice', ch: ['Ice', 'Steam', 'Sand', 'Mud'], hint: 'You put cubes of it in cold drinks!' },
        { q: '🌍 What is the star closest to Earth?', a: 'The Sun ☀️', ch: ['The Sun ☀️', 'The Moon 🌙', 'Mars 🔴', 'Jupiter 🟠'], hint: 'It lights up our daytime sky!' }
      ]);
      return { q: g2.q, a: g2.a, ch: shuf(g2.ch), hint: g2.hint };
    }
    if (gr === 'grade3') {
      if (Math.random() < 0.55) {
        var mul = Math.random() < 0.65;
        var m1 = 3 + ((Math.random() * 7) | 0), m2 = 3 + ((Math.random() * 7) | 0);
        var prod = m1 * m2, ans3 = mul ? prod : m1;
        var q3 = mul ? '✖️ What is ' + m1 + ' × ' + m2 + '?' : '➗ What is ' + prod + ' ÷ ' + m2 + '?';
        var c3 = [String(ans3)];
        while (c3.length < 4) { var w3 = String(Math.max(1, ans3 + ((Math.random() < 0.5 ? -1 : 1) * (1 + ((Math.random() * 5) | 0))))); if (c3.indexOf(w3) < 0) c3.push(w3); }
        return { q: q3, a: String(ans3), ch: shuf(c3), hint: mul ? 'Think of ' + m1 + ' groups of ' + m2 + '!' : 'What times ' + m2 + ' equals ' + prod + '?' };
      }
      var g3 = pick([
        { q: '🪐 Which planet is known as the Red Planet?', a: 'Mars', ch: ['Mars', 'Venus', 'Saturn', 'Neptune'], hint: 'Its rusty red dust gives it that nickname!' },
        { q: '🍎 What invisible force pulls things toward Earth?', a: 'Gravity', ch: ['Gravity', 'Magnetism', 'Wind', 'Friction'], hint: 'It keeps our feet on the ground!' },
        { q: '📚 What does the word "enormous" mean?', a: 'Huge', ch: ['Huge', 'Tiny', 'Fast', 'Quiet'], hint: 'Like a giant dinosaur!' },
        { q: '🍕 What is half (1/2) of 16?', a: '8', ch: ['8', '6', '4', '10'], hint: 'Split 16 into 2 equal groups!' },
        { q: '🌋 Hot melted rock underground is called…', a: 'Magma', ch: ['Magma', 'Granite', 'Fossil', 'Quartz'], hint: 'When it erupts out, it becomes lava!' },
        { q: '🧭 Which direction does the sun rise?', a: 'East', ch: ['East', 'West', 'North', 'South'], hint: 'The opposite of West!' }
      ]);
      return { q: g3.q, a: g3.a, ch: shuf(g3.ch), hint: g3.hint };
    }
    // adult (Dad)
    if (Math.random() < 0.35) {
      var a4 = 12 + ((Math.random() * 14) | 0), b4 = 6 + ((Math.random() * 9) | 0), ans4 = a4 * b4;
      var c4 = [String(ans4)];
      while (c4.length < 4) { var w4 = String(ans4 + ((Math.random() < 0.5 ? -1 : 1) * (2 + ((Math.random() * 12) | 0)))); if (c4.indexOf(w4) < 0) c4.push(w4); }
      return { q: '🧮 Quick mental math: ' + a4 + ' × ' + b4 + ' = ?', a: String(ans4), ch: shuf(c4), hint: 'Break it into ' + (a4 - (a4 % 10)) + '×' + b4 + ' + ' + (a4 % 10) + '×' + b4 + '.' };
    }
    var ad = pick([
      { q: '🚀 In what year did Apollo 11 land on the Moon?', a: '1969', ch: ['1969', '1965', '1972', '1961'], hint: 'The very end of the 1960s.' },
      { q: '🧪 What is the chemical symbol for Tungsten?', a: 'W', ch: ['W', 'Tu', 'Tg', 'Tn'], hint: 'Named after the mineral wolframite.' },
      { q: '🌊 Which ocean is the deepest on Earth?', a: 'Pacific', ch: ['Pacific', 'Atlantic', 'Indian', 'Arctic'], hint: 'Home to the Mariana Trench.' },
      { q: '📖 What does "ubiquitous" mean?', a: 'Found everywhere', ch: ['Found everywhere', 'Extremely rare', 'Short-lived', 'Hidden'], hint: 'Think smartphones today.' },
      { q: '⚡ Roughly how fast does light travel in a vacuum?', a: '300,000 km/s', ch: ['300,000 km/s', '30,000 km/s', '3,000 km/s', '1,000,000 km/s'], hint: 'About 186,000 miles per second.' },
      { q: '🏛️ Which ancient civilization built Machu Picchu?', a: 'Inca', ch: ['Inca', 'Maya', 'Aztec', 'Olmec'], hint: 'High in the Andes mountains of Peru.' }
    ]);
    return { q: ad.q, a: ad.a, ch: shuf(ad.ch), hint: ad.hint };
  }
  function openQuiz(kind, payload) {
    if (!G || lockShown()) return;
    UI.quiz = { kind: kind, payload: payload || {}, q: makeQuizQuestion(), wrong: '' };
    togglePanel('quiz');
  }
  function openBrainVault(x, y) {
    if (getB(G, x, y) !== VAULT) return;
    openQuiz('vault', { x: x, y: y });
  }
  function triggerBrainStrike() {
    var boss = null;
    for (var i = 0; i < G.mobs.length; i++) if (isBossType(G.mobs[i].type) && Math.abs(G.mobs[i].x - G.player.x) < 28) { boss = G.mobs[i]; break; }
    if (!boss) return;
    openQuiz('strike', { id: boss.id });
  }
  function finishQuizSuccess() {
    var qz = UI.quiz; if (!qz) return;
    var kind = qz.kind, pl = qz.payload || {};
    var owlBonus = G.pet === 'owl' ? 1.25 : 1;
    closePanel();
    if (kind === 'vault') {
      if (getB(G, pl.x, pl.y) === VAULT) {
        setB(G, pl.x, pl.y, AIR); G.dirty = true;
        if (MP && MP.role === 'client') mpSend({ t: 'vault', x: pl.x, y: pl.y });
      }
      addItem('diamond', 2); addItem('gem', 2); addItem('tnt', 3); addItem('rainbow', 8); addItem('star', 1);
      G.stats.chests = (G.stats.chests || 0) + 1;
      var xpV = Math.round(60 * owlBonus);
      gainXP(xpV, true); sfx('fanfare'); G.shake = Math.max(G.shake, 0.35);
      burst(pl.x + 0.5, pl.y + 0.5, '#ffe14a', 32, 9); burst(pl.x + 0.5, pl.y + 0.5, '#00e5ff', 24, 7);
      if (opts.onStars) opts.onStars(1);
      toast('🏆', 'Brain Vault Unlocked!', '💎2 💜2 🧨3 🌈8 ⭐1 · +' + xpV + ' XP', 'bq-goal');
      checkGoals();
    } else if (kind === 'boost') {
      var secs = G.pet === 'owl' ? 75 : 60;
      G.boostT = Math.max(G.boostT || 0, secs);
      toggleFly(true);
      var xpB = Math.round(25 * owlBonus);
      gainXP(xpB, true); sfx('fanfare');
      burst(G.player.x, G.player.y - 1, '#00e5ff', 28, 8); burst(G.player.x, G.player.y - 1, '#ffe14a', 24, 7);
      toast('⚡', 'BRAIN BOOST ACTIVE!', secs + 's of Super Turbo Flight, 2× XP & Turbo Wand!', 'bq-goal');
    } else if (kind === 'strike') {
      var bm = mobById(pl.id);
      if (!bm) for (var i = 0; i < G.mobs.length; i++) if (isBossType(G.mobs[i].type)) { bm = G.mobs[i]; break; }
      if (bm) {
        G.strikeFx = { x: bm.x, y: bm.y - bm.h / 2, t: 0.75 };
        G.shake = Math.max(G.shake, 0.55); sfx('boom'); sfx('fanfare');
        burst(bm.x, bm.y - bm.h / 2, '#00e5ff', 36, 10); burst(bm.x, bm.y - bm.h / 2, '#ffe14a', 32, 9);
        if (MP && MP.role === 'client') { mpSend({ t: 'hit', id: bm.id, d: 12 }); bm.hurtT = 0.35; }
        else {
          bm.hp -= 12; bm.hurtT = 0.35; bm.vy = -8;
          if (bm.hp <= 0) {
            var idxB = G.mobs.indexOf(bm); if (idxB >= 0) G.mobs.splice(idxB, 1);
            if (MP && MP.role === 'host') mpBroadcast({ t: 'k', id: bm.id, by: 0, x: r2(bm.x), y: r2(bm.y), ty: MOB_TYPES.indexOf(bm.type) });
            rewardKill(bm);
          }
        }
        toast('⚡', 'MEGA BRAIN STRIKE!', '12 massive rainbow lightning damage!', 'bq-goal');
      }
    }
  }
  function openChest(x, y) {
    var natural = G.base[y * W + x] === CHEST;
    if (MP && MP.role === 'client') {
      if (natural) { if (G.placeCd <= 0) { mpSend({ t: 'chest', x: x, y: y }); G.placeCd = 0.6; } return; }
      if (G.placeCd <= 0) { toast('🎁', 'That’s ' + MP.hostName + '’s treasure!', 'Finish goals to earn your own.', 'bq-warn'); G.placeCd = 0.8; } return;
    }
    var key = x + ',' + y, loot = (G.chests && G.chests[key]);
    if (!loot) { try { var all = JSON.parse(localStorage.getItem(saveKey() + '_c') || '{}'); loot = all[key]; } catch (e) {} }
    var hidden = false;
    if (!loot && natural) { loot = chestLoot(G.seed, x, y); hidden = true; }
    if (!loot) loot = { apple: 2, torch: 2, planks: 4 };
    setB(G, x, y, AIR);
    if (G.chests) delete G.chests[key];
    try { var all2 = JSON.parse(localStorage.getItem(saveKey() + '_c') || '{}'); delete all2[key]; localStorage.setItem(saveKey() + '_c', JSON.stringify(all2)); } catch (e) {}
    giveLoot(x, y, loot, hidden);
  }
  function giveLoot(x, y, loot, hidden) {
    Object.keys(loot).forEach(function (k, i) { if (!ITEM_NAME[k]) return; addItem(k, loot[k]); floatText(x + 0.5, y - i * 0.5, '+' + loot[k] + ' ' + ITEM_NAME[k], '#ffe36a'); });
    sfx('chest');
    burst(x + 0.5, y + 0.5, '#ffe36a', 30, 6, 6);
    if (hidden) { G.stats.chests = (G.stats.chests || 0) + 1; gainXP(XP.chest); toast('🗝️', 'Hidden treasure!', rewardLabel(loot)); }
    else toast('🎁', 'Treasure!', rewardLabel(loot));
    checkGoals();
  }
  /* ---------- crafting ---------- */
  function playerLevel() { return levelOf(G.xp || 0); }
  function toolLevel(kind) { return kind === 'pick' ? G.pick : kind === 'sword' ? G.sword : G.armor; }
  function canCraft(r) {
    if (r.tool && toolLevel(r.tool) >= r.tier) return false;
    if (r.lvl && playerLevel() < r.lvl) return false;
    return Object.keys(r.cost).every(function (k) { return have(k) >= r.cost[k]; });
  }
  function craft(id) {
    var r = RECIPES.filter(function (x) { return x.id === id; })[0];
    if (!r || !canCraft(r)) { sfx('hurt'); return false; }
    Object.keys(r.cost).forEach(function (k) { takeItem(k, r.cost[k]); });
    if (r.tool === 'pick') G.pick = Math.max(G.pick, r.tier);
    else if (r.tool === 'sword') G.sword = Math.max(G.sword, r.tier);
    else if (r.tool === 'armor') G.armor = Math.max(G.armor || 0, r.tier);
    else Object.keys(r.out).forEach(function (k) { addItem(k, r.out[k]); });
    if (r.id === 'torch') G.flags.made_torch = 1;
    G.dirty = true;
    sfx('craft');
    toast(r.tool ? (r.tool === 'pick' ? '⛏️' : r.tool === 'sword' ? '⚔️' : '🛡️') : '🔨', 'Crafted ' + r.name + '!', r.xp ? '+' + r.xp + ' XP' : '');
    UI.craftSig = ''; UI.tSig = '';
    gainXP(r.xp || 1, true);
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
    burst(m.x, m.y - m.h / 2, mobColor(m), 8, 4);
    floatText(m.x, m.y - m.h - 0.2, '-' + dmg, '#ff7777');
    m.hurtT = 0.3;
    if (MP && MP.role === 'client') { m.hp = Math.max(0, m.hp - dmg); mpSend({ t: 'hit', id: m.id, d: dmg }); return; } // the host decides
    m.hp -= dmg;
    m.vx = dir * 6; m.vy = -5;
    if (m.hp <= 0) killMob(m);
  }
  function killMob(m) {
    var i = G.mobs.indexOf(m); if (i >= 0) G.mobs.splice(i, 1);
    if (MP && MP.role === 'host') mpBroadcast({ t: 'k', id: m.id, by: 0, x: r2(m.x), y: r2(m.y), ty: MOB_TYPES.indexOf(m.type) });
    rewardKill(m);
  }
  function rewardKill(m) {
    G.stats.kills++; G.dirty = true;
    burst(m.x, m.y - m.h / 2, mobColor(m), 18, 5);
    sfx('poof');
    var r = Math.random();
    if (r < 0.45) { addItem('apple', 1); floatText(m.x, m.y - 1, '+1 Apple', '#ff8a8a'); }
    else if (r < 0.75) { addItem('stick', 1 + ((Math.random() * 2) | 0)); floatText(m.x, m.y - 1, '+Sticks', '#e8c590'); }
    else if (r < 0.9) { addItem('coal', 1); floatText(m.x, m.y - 1, '+1 Coal', '#ccc'); }
    else { addItem(m.type === 'cslime' ? 'gem' : 'copper', 1); floatText(m.x, m.y - 1, m.type === 'cslime' ? '+1 Amethyst' : '+1 Copper', '#ffb07a'); }
    if (CAVE_BOSSES.indexOf(m.type) >= 0) {
      G.bossesBeaten = G.bossesBeaten || {}; G.bossesBeaten[m.type] = 1;
      var lootTxt;
      if (m.type === 'golem') { addItem('diamond', 3); addItem('gem', 3); addItem('star', 1); lootTxt = '💎3 💜3 ⭐1'; }
      else if (m.type === 'spider') { addItem('iron', 5); addItem('gold', 3); addItem('tnt', 4); lootTxt = '⚪5 🟡3 🧨4'; }
      else { addItem('diamond', 4); addItem('gem', 4); addItem('rainbow', 12); addItem('star', 2); lootTxt = '💎4 💜4 🌈12 ⭐2'; }
      G.shake = Math.max(G.shake, 0.5); sfx('fanfare');
      burst(m.x, m.y - 1, BOSS_INFO[m.type].col, 40, 10); burst(m.x, m.y - 1, '#ffe14a', 30, 8);
      toast('🏆', 'You beat the ' + BOSS_INFO[m.type].name.replace(/^\S+\s/, '') + '!', lootTxt + ' · +' + (m.xpv || 120) + ' XP', 'bq-goal');
    }
    if (m.type === 'boss' || m.type === 'dragon') {
      addItem('diamond', 3); addItem('gem', 3); addItem('star', 1); addItem('tnt', 4); addItem('rainbow', 12);
      G.shake = Math.max(G.shake, 0.5); sfx('fanfare');
      burst(m.x, m.y - 1, '#ffe14a', 40, 10); burst(m.x, m.y - 1, '#00e5ff', 30, 8);
      toast('👑', 'You beat the Giant King Slime!', '💎3 💜3 ⭐1 🧨4 🌈12 · +120 XP', 'bq-goal');
    }
    gainXP(m.xpv || XP.kill);
    checkGoals();
  }
  function mobColor(m) { return m.type === 'slime' ? '#7be36a' : m.type === 'cslime' ? '#c08aff' : '#6fbf55'; }
  function hurtPlayer(n, fromX) {
    var p = G.player;
    if (p.inv > 0 || G.paused) return;
    if ((G.armor || 0) > 0 && Math.random() < ARMOR_BLOCK[G.armor]) {
      p.inv = 0.7; p.vx = (p.x < fromX ? -1 : 1) * 3; p.vy = -3;
      sfx('block'); burst(p.x, p.y - 1, ARMOR_COLOR[G.armor], 8, 3); floatText(p.x, p.y - 2.1, '🛡️ Blocked!', ARMOR_COLOR[G.armor]);
      return;
    }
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
    if (def.vault) { openBrainVault(tx, ty); G.mining = null; return; }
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
    var b = getB(G, tx, ty), def = BLOCKS[b], natural = G.base[ty * W + tx] === b;
    setB(G, tx, ty, AIR); G.mining = null; G.stats.broken++;
    if (MP && MP.role === 'client') mpSend({ t: 'brk', x: tx, y: ty });
    sfx(def.ore ? 'ore' : 'break');
    burst(tx + 0.5, ty + 0.5, blockColor(b), def.ore ? 16 : 10, 4);
    if (def.ore) burst(tx + 0.5, ty + 0.5, '#ffffff', 6, 3, 2);
    var drop = def.drop;
    if (b === LEAVES || b === PINE) { var r = Math.random(); drop = r < 0.55 ? 'leaves' : r < 0.8 ? 'stick' : r < 0.9 ? 'apple' : null; }
    if (drop) { addItem(drop, 1); sfx('pickup'); floatText(tx + 0.5, ty, '+1 ' + ITEM_NAME[drop], def.ore ? '#7ff6ff' : '#fff'); }
    if (natural) gainXP(def.xp || 1);
    if (def.ore && def.drop && FACTS[def.drop]) discoverFact(def.drop);
    if (b === CLOUD) discoverFact('sky');
    // a torch / flower on top of a broken block would float — pop it
    var above = getB(G, tx, ty - 1), ad = BLOCKS[above];
    if (ad && (above === TORCH || ad.deco) && !isSolid(G, tx - 1, ty - 1) && !isSolid(G, tx + 1, ty - 1)) { setB(G, tx, ty - 1, AIR); if (ad.drop) addItem(ad.drop, 1); }
    checkGoals();
  }
  function curItem() { return G.hotbar[G.sel]; }
  function igniteTNT(x, y, remote) {
    for (var i = 0; i < G.tnts.length; i++) if (G.tnts[i].x === x && G.tnts[i].y === y) return;
    G.tnts.push({ x: x, y: y, t: 0.9 });
    sfx('tick');
    burst(x + 0.5, y + 0.2, '#ffe14a', 10, 4);
    if (!remote && MP && MP.role === 'client') mpSend({ t: 'tnt', x: x, y: y });
  }
  function explodeTNT(tx, ty, fromNet) {
    var rad = 3.2;
    sfx('boom');
    G.shake = Math.max(G.shake, 0.45);
    burst(tx + 0.5, ty + 0.5, '#ff6b1a', 34, 9);
    burst(tx + 0.5, ty + 0.5, '#ffe14a', 24, 7);
    burst(tx + 0.5, ty + 0.5, '#ffffff', 14, 5);
    if (!MP || MP.role === 'host') {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          if (dx * dx + dy * dy > rad * rad) continue;
          var bx = tx + dx, by = ty + dy;
          if (bx < 1 || bx >= W - 1 || by < 1 || by >= H - 2) continue;
          var b = getB(G, bx, by), def = BLOCKS[b];
          if (!def || b === AIR || def.liquid || def.unbreakable || def.chest) continue;
          if (b === TNT && !(dx === 0 && dy === 0)) { setB(G, bx, by, AIR); igniteTNT(bx, by, true); continue; }
          setB(G, bx, by, AIR);
          if (!fromNet && def.drop && Math.random() < 0.75) addItem(def.drop, 1);
          G.stats.broken++;
        }
      }
      // Also blast nearby monsters!
      for (var mi = G.mobs.length - 1; mi >= 0; mi--) {
        var m = G.mobs[mi], md = Math.hypot(m.x - (tx + 0.5), (m.y - m.h / 2) - (ty + 0.5));
        if (md < 4.5) {
          m.hp -= 8; m.hurtT = 0.25; m.vy = -8; m.vx = (m.x >= tx ? 1 : -1) * 7;
          if (m.hp <= 0) {
            G.mobs.splice(mi, 1);
            if (MP && MP.role === 'host') mpBroadcast({ t: 'k', id: m.id, by: 0, x: r2(m.x), y: r2(m.y), ty: MOB_TYPES.indexOf(m.type) });
            rewardKill(m);
          }
        }
      }
    }
  }
  function fireWand(wx, wy, remote) {
    if (!remote && G.wandCd > 0) return false;
    var p = G.player, sx = p.x + p.face * 0.4, sy = p.y - 1.1;
    var dx = (wx != null ? wx : sx + p.face * 8) - sx, dy = (wy != null ? wy : sy) - sy;
    var len = Math.hypot(dx, dy) || 1;
    var spd = 22;
    G.bolts.push({ x: sx, y: sy, vx: dx / len * spd, vy: dy / len * spd, life: 0.75, owner: remote ? 1 : 0 });
    if (!remote) {
      G.wandCd = G.boostT > 0 ? 0.16 : 0.28; p.swing = 0.2;
      sfx('zap');
      burst(sx, sy, '#00e5ff', 8, 4);
      if (MP) {
        if (MP.role === 'client') mpSend({ t: 'zap', sx: r2(sx), sy: r2(sy), vx: r2(dx / len * spd), vy: r2(dy / len * spd) });
        else mpBroadcast({ t: 'zap', sx: r2(sx), sy: r2(sy), vx: r2(dx / len * spd), vy: r2(dy / len * spd) });
      }
    }
    return true;
  }
  function placeBlock(tx, ty) {
    var key = curItem();
    if (FOOD[key]) { eat(); return true; }
    if (key === 'wand') { return fireWand(tx + 0.5, ty + 0.5); }
    if (!have(key)) { if (G.placeCd <= 0) { toast('🎒', 'You have no ' + ITEM_NAME[key] + '!', 'Mine or craft some first.', 'bq-warn'); G.placeCd = 0.6; } return false; }
    var cur = getB(G, tx, ty);
    if (cur !== AIR && cur !== WATER) return false;
    if (!inReach(tx, ty)) return false;
    var p = G.player;
    var id = ITEM_BLOCK[key];
    if (!id) return false;
    if (BLOCKS[id].solid) {
      var box = { x: p.x, y: p.y, w: p.w, h: p.h };
      if (tx + 1 > box.x - box.w / 2 && tx < box.x + box.w / 2 && ty + 1 > box.y - box.h && ty < box.y) return false;
    }
    var sup = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { var nb = getB(G, tx + d[0], ty + d[1]); return nb !== AIR && nb !== WATER && !BLOCKS[nb].chest; });
    if (!sup) return false;
    setB(G, tx, ty, id); takeItem(key, 1); G.stats.placed++;
    if (MP && MP.role === 'client') mpSend({ t: 'plc', x: tx, y: ty, id: id });
    sfx('place'); p.swing = 0.2;
    if (id === TNT) igniteTNT(tx, ty);
    burst(tx + 0.5, ty + 0.9, 'rgba(255,255,255,0.8)', 4, 1.5, 2);
    checkGoals();
    return true;
  }
  function eat() {
    var key = FOOD[curItem()] ? curItem() : 'apple', heal = FOOD[key];
    if (!have(key)) { if (G.placeCd <= 0) { toast('🍎', 'No ' + ITEM_NAME[key] + ' yet!', key === 'apple' ? 'Monsters and leaves sometimes drop them.' : 'Craft some in 🔨 Craft → Food.', 'bq-warn'); G.placeCd = 0.6; } return; }
    if (G.player.hp >= 10) { if (G.placeCd <= 0) { toast('😋', 'You’re already full of hearts!', ''); G.placeCd = 0.6; } return; }
    takeItem(key, 1); var before = G.player.hp; G.player.hp = Math.min(10, G.player.hp + heal); sfx('eat');
    floatText(G.player.x, G.player.y - 2, '+' + (G.player.hp - before) + ' ❤', '#ff6b7a'); G.placeCd = 0.4;
    G.stats.ate = (G.stats.ate || 0) + 1; checkGoals();
  }
  /* ---------- input ---------- */
  var ptr = { down: false, x: 0, y: 0, mode: 'mine', has: false };
  var jumpLatch = false;
  var inputMode = 'none'; // 'key' while the keyboard was used last (shows the target cursor); 'ptr' for mouse/touch
  var kbPlaceEdge = false; // E/K/Z was just pressed (eat apples once per press)
  var lastJumpTap = 0;
  function toggleFly(force) {
    if (!G || !G.player) return;
    var p = G.player, next = force !== undefined ? !!force : !p.fly;
    if (p.fly === next) return;
    p.fly = next;
    if (p.fly) { p.vy = -4.5; burst(p.x, p.y - 0.8, '#00e5ff', 14, 5); burst(p.x, p.y - 0.8, '#ffe14a', 10, 4); sfx('fly'); notify('🦋 Fly mode ON! Zip up to the Sky Islands!', 2000); }
    else { sfx('fly'); }
    if (UI && UI.flyBtn) UI.flyBtn.classList.toggle('on', p.fly);
    if (UI && UI.hudFlyBtn) UI.hudFlyBtn.classList.toggle('on', p.fly);
  }
  function digHeld() { return !!(keys.j || keys.x); }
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
    var flying = !!(G && G.player && G.player.fly);
    stk.jump = s.ry < -(flying ? 0.25 : STICK_JUMP);
    if (stk.jump && !was) jumpLatch = true;
    btn.down = flying ? s.ry > 0.25 : (s.ry > STICK_DOWN && s.ry > ax * 0.8);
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
      var nv = ptr.mode === 'mine' && !m ? npcNear(a.wx, a.wy, 0.9, 1.3) : null;
      if (nv && Math.abs(nv.npc.x - p.x) < REACH + 1) { ptr.down = false; openTrade(nv); return; }
      if (curItem() === 'wand' && have('wand')) {
        fireWand(a.wx, a.wy);
        if (a.wx > p.x + 0.2) p.face = 1; else if (a.wx < p.x - 0.2) p.face = -1;
      } else if (ptr.mode === 'mine') {
        if (m && Math.abs(m.x - p.x) < REACH) { attack(m); G.mining = null; mining = true; }
        else { doMine(a.x, a.y, dt); mining = true; if (a.wx > p.x + 0.2) p.face = 1; else if (a.wx < p.x - 0.2) p.face = -1; }
      } else {
        if (G.placeCd <= 0) { if (placeBlock(a.x, a.y)) G.placeCd = 0.17; else if (!FOOD[curItem()]) G.placeCd = 0.08; }
        if (a.wx > p.x + 0.2) p.face = 1; else if (a.wx < p.x - 0.2) p.face = -1;
        mining = true;
      }
    }
    if (btn.act || (btn.down && !p.fly)) {
      var mode = G.touchMode === 'place' && !btn.down ? 'place' : (btn.down ? 'down' : 'mine');
      var mob = mode === 'mine' ? mobNear(p.face, 2.4) : null;
      var nv2 = mode === 'mine' && !mob ? npcNear(p.x + p.face * 0.9, p.y - 0.9, 1.6, 1.4) : null;
      if (nv2) { btn.act = false; openTrade(nv2); return; }
      if (curItem() === 'wand' && have('wand') && btn.act) { fireWand(p.x + p.face * 8, p.y - 1.1); }
      else if (mob) { attack(mob); G.mining = null; }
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
        var nv3 = aim === 'front' && !kmob ? npcNear(p.x + p.face * 0.9, p.y - 0.9, 1.6, 1.4) : null;
        if (nv3) { keys = {}; openTrade(nv3); return; }
        if (kmob) { attack(kmob); G.mining = null; }
        else { var kt = keyDigTarget(aim); doMine(kt.x, kt.y, dt); }
        mining = true;
      }
      if (placeHeld() && G.placeCd <= 0) {
        if (FOOD[curItem()]) { if (kbPlaceEdge) { kbPlaceEdge = false; eat(); } }
        else { var pt = keyPlaceTarget(aim); var done = placeBlock(pt.x, pt.y); if (done) G.placeCd = 0.2; else if (G.placeCd <= 0) G.placeCd = 0.1; }
      }
    }
    if (!placeHeld()) kbPlaceEdge = false;
    if (!mining) G.mining = null;
  }

  var KEY_HELD = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'a', 'd', 'w', 's', 'j', 'x', 'e', 'k', 'z'];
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
    if (kl === 'g') { togglePanel('goals', 'quests'); e.preventDefault(); return; }
    if (kl === 'b') { togglePanel('goals', 'bag'); e.preventDefault(); return; }
    if (kl === 'f') { if (!e.repeat) toggleFly(); e.preventDefault(); return; }
    if (kl === 'm') { toggleMute(); return; }
    if (kl === 'p') { inputMode = 'key'; if (!e.repeat) saveNow('manual'); e.preventDefault(); return; }
    if (/^[1-9]$/.test(k)) { inputMode = 'key'; selectSlot(+k - 1); e.preventDefault(); return; }
    if (k === '[' || k === '{' || kl === 'q') { inputMode = 'key'; if (!e.repeat) selectSlot((G.sel + 8) % 9); e.preventDefault(); return; }
    if (k === ']' || k === '}' || kl === 'r') { inputMode = 'key'; if (!e.repeat) selectSlot((G.sel + 1) % 9); e.preventDefault(); return; }
    if (KEY_HELD.indexOf(kl) >= 0) {
      inputMode = 'key';
      var kk = kl === ' ' ? 'space' : kl;
      // ↑/W jumps, unless a dig/place key is held (then it aims upward instead)
      if (kk === 'space' || ((kk === 'w' || kk === 'ArrowUp') && !aimHeld())) {
        jumpLatch = true;
        if (!e.repeat) {
          var nowT = performance.now();
          if (nowT - lastJumpTap < 320) { toggleFly(); lastJumpTap = 0; }
          else lastJumpTap = nowT;
        }
      }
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
    row.appendChild(hbtn('🏆 <span>Goals</span>', 'Goals (G)', function () { togglePanel('goals', 'quests'); }, 'bq-btn-goals'));
    UI.hudFlyBtn = hbtn('🦋 <span>Fly</span>', 'Toggle Fly mode (F or double-tap Jump)', function () { toggleFly(); }, 'bq-btn-fly');
    row.appendChild(UI.hudFlyBtn);
    UI.boostBtn = hbtn('⚡ <span>Boost</span>', 'Brain Boost: 60s Super Flight + 2x XP!', function () { openQuiz('boost'); }, 'bq-btn-boost');
    row.appendChild(UI.boostBtn);
    row.appendChild(hbtn('🎒 <span>Bag</span>', 'Bag, Book & Style (B)', function () { togglePanel('goals', 'bag'); }, 'bq-btn-bag'));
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
    UI.strikeBtn = el('button', 'bq-strike-btn', '⚡ Brain Strike!'); UI.strikeBtn.type = 'button';
    UI.strikeBtn.addEventListener('click', function (e) { e.stopPropagation(); triggerBrainStrike(); });
    root.appendChild(UI.strikeBtn);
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
    UI.flyBtn = el('button', 'bq-tbtn bq-tfly', '🦋'); UI.flyBtn.type = 'button'; UI.flyBtn.setAttribute('aria-label', 'Toggle Fly mode');
    UI.flyBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); inputMode = 'ptr'; toggleFly(); });
    rcl.appendChild(UI.flyBtn);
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
      '<ul class="bq-keys"><li>⌨️ <b>Move</b> ← → / A D · <b>Jump</b> ↑ / Space · <b>🦋 Fly</b> press <b>F</b> or double-tap Jump!</li>' +
      '<li><b>Dig / Fight</b> click or J / X · <b>Place / ⚡ Wand</b> right-click or E / K / Z</li>' +
      '<li><b>Aim</b> hold F or E, then ↑ or ↓ · <b>Pillar up</b> Space + E</li>' +
      '<li><b>Hotbar</b> 1–9, Q / R · <b>Craft</b> C · <b>Goals</b> G · <b>Bag</b> B · <b>Save</b> P</li>' +
      '<li>🖱️ Hold click to dig · right-click to place</li>' +
      '<li>🪵 Chop a tree → 🔨 craft a pickaxe → ⛏️ dig deep for 🟠 copper, 🟡 gold, 💎 diamonds and 💜 gems!</li>' +
      '<li>🌍 The world is HUGE. Walk east to find 🌸 flowers, 🏜️ desert, ❄️ snow, 🌊 ocean and 🏘️ villages with traders.</li>' +
      '<li>⭐ Earn XP to level up and unlock 👕 outfits and 🐾 pets. Check 🏆 Goals for what to do next!</li>' +
      '<li>🌙 At night monsters come out. Craft a ⚔️ sword, 🛡️ armor and place 🔦 torches!</li>' +
      '<li>📱 Touch: drag the glowing stick (left side) to walk, push up to jump. Tap the world to dig. Switch ⛏️ / 🧱 to dig or build.</li></ul>' +
      '<div class="bq-help-btns"><button type="button" class="bq-go">Let’s go! ▶</button><button type="button" class="bq-gomp">👥 Play together</button></div></div>');
    UI.help.querySelector('.bq-go').addEventListener('click', closeHelp);
    UI.help.querySelector('.bq-gomp').addEventListener('click', function () { closeHelp(); togglePanel('mp'); });
    root.appendChild(UI.help);
    UI.panelWrap = el('div', 'bq-panel-wrap'); root.appendChild(UI.panelWrap);
    UI.lock = el('div', 'bq-lock'); root.appendChild(UI.lock);
    UI.team = el('div', 'bq-lock bq-team'); root.appendChild(UI.team);
    UI.goalPill.addEventListener('click', function (e) { e.stopPropagation(); togglePanel('goals', 'quests'); });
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
  function togglePanel(name, tab) {
    if (UI.help.classList.contains('show') || lockShown()) return;
    if (UI.panel === name && (!tab || tab === UI.tab)) { closePanel(); return; }
    if (name === 'mp' && !MP && !mpUI.custom && !famConnecting && !famSolo && !famSoloParam()) { setTimeout(function () { if (UI.panel === 'mp' && !MP && !mpUI.custom && !famConnecting) mpFamily(); }, 0); }
    if (name === 'mp' && !MP && mpUI.custom && mpUI.view !== 'busy' && mpUI.view !== 'join') { mpUI.view = 'menu'; }
    if (tab) UI.tab = tab; else if (name === 'goals' && UI.panel !== 'goals') UI.tab = UI.tab || 'quests';
    UI.panel = name; G.paused = true; G.mining = null; ptr.down = false; keys = {}; btn.left = btn.right = btn.act = btn.down = btn.jump = false;
    UI.craftSig = ''; UI.goalSig = '';
    renderPanel();
    UI.panelWrap.classList.add('show');
  }
  function openTrade(v) {
    if (!v || UI.panel) return;
    UI.tradeV = v;
    if (!G.vseen[v.id]) visitVillage(v);
    sfx('trade');
    togglePanel('trade');
  }
  function doTrade(v, i) {
    var tr = TRADES[v.trades[i]]; if (!tr) return false;
    if (!Object.keys(tr.give).every(function (k) { return have(k) >= tr.give[k]; })) { sfx('hurt'); return false; }
    Object.keys(tr.give).forEach(function (k) { takeItem(k, tr.give[k]); });
    Object.keys(tr.get).forEach(function (k) { addItem(k, tr.get[k]); });
    G.stats.trades = (G.stats.trades || 0) + 1;
    sfx('trade'); gainXP(XP.trade, true);
    toast('🤝', 'Thanks, friend!', 'You got ' + rewardLabel(tr.get) + ' · +' + XP.trade + ' XP');
    checkGoals();
    return true;
  }
  function costHTML(cost) {
    return Object.keys(cost).map(function (k) {
      var ok = have(k) >= cost[k];
      return '<span class="bq-cost ' + (ok ? 'ok' : 'no') + '"><img src="' + itemIcon(k) + '" alt="">' + cost[k] + '<i>' + ITEM_NAME[k] + '</i><small>(have ' + have(k) + ')</small></span>';
    }).join('');
  }
  function itemCell(k, extra, cls) {
    return '<button type="button" class="bq-item ' + (cls || '') + '" ' + extra + '><img src="' + itemIcon(k) + '" alt=""><b>' + ITEM_NAME[k] + '</b><i>' + (have(k) || '') + '</i></button>';
  }
  function xpBarHTML() {
    var lp = levelProgress(G.xp || 0);
    return '<div class="bq-lvl"><b>⭐ Level ' + lp.lvl + '</b><span class="bq-xpbar"><i style="width:' + Math.round(lp.cur / lp.need * 100) + '%"></i></span><small>' + Math.floor(lp.cur) + ' / ' + lp.need + ' XP</small></div>';
  }
  function renderPanel() {
    if (!UI.panel) return;
    if (UI.panel === 'mp') { renderMpPanel(); return; }
    UI.panelWrap.onclick = null;
    var w = UI.panelWrap, html, lvl = playerLevel();
    if (UI.panel === 'craft') {
      var cat = UI.craftCat || 'basic';
      html = '<div class="bq-panel"><div class="bq-panel-h"><h3>🔨 Crafting</h3><button type="button" class="bq-x" data-close>✖ Close</button></div>';
      html += '<div class="bq-tabs">' + RECIPE_CATS.map(function (c) { return '<button type="button" class="bq-tab' + (c[0] === cat ? ' on' : '') + '" data-cat="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div><div class="bq-recipes">';
      RECIPES.filter(function (r) { return r.cat === cat; }).forEach(function (r) {
        var owned = r.tool && toolLevel(r.tool) >= r.tier;
        var locked = r.lvl && lvl < r.lvl;
        var ok = canCraft(r);
        var icon = r.tool ? toolIcon(r.tool, r.tier) : itemIcon(Object.keys(r.out)[0]);
        html += '<div class="bq-recipe ' + (ok ? 'can' : '') + (owned ? ' owned' : '') + (locked ? ' locked' : '') + '" data-id="' + r.id + '"><img class="bq-ri" src="' + icon + '" alt="">' +
          '<div class="bq-rb"><b>' + r.name + '</b><small>' + r.hint + '</small><div class="bq-costs">' + costHTML(r.cost) + '</div></div>' +
          '<button type="button" class="bq-craft" data-craft="' + r.id + '"' + (ok ? '' : ' disabled') + '>' + (owned ? 'Have it ✓' : locked ? '🔒 Level ' + r.lvl : ok ? 'Craft!' : 'Need more') + '</button></div>';
      });
      html += '</div></div>';
    } else if (UI.panel === 'quiz' && UI.quiz) {
      var qz = UI.quiz, title = qz.kind === 'vault' ? '🏆 Brain Vault Challenge!' : qz.kind === 'strike' ? '⚡ Mega Brain Strike!' : '⚡ Brain Boost Power-Up!';
      var sub = qz.kind === 'vault' ? 'Answer 1 question to burst open the treasure vault!' : qz.kind === 'strike' ? 'Answer 1 question to zap the boss with rainbow lightning!' : 'Answer 1 question for 60s of Super Turbo Flight & 2× XP!';
      html = '<div class="bq-panel bq-quiz"><div class="bq-panel-h"><h3>' + title + '</h3><button type="button" class="bq-x" data-close>✖</button></div>' +
        '<p class="bq-say">' + sub + '</p><div class="bq-quiz-q">' + esc(qz.q.q) + '</div>' +
        (qz.wrong ? '<div class="bq-quiz-hint">💡 ' + esc(qz.wrong) + '</div>' : '') +
        '<div class="bq-quiz-ch">' + qz.q.ch.map(function (ch, idx2) { return '<button type="button" class="bq-quiz-btn" data-qa="' + idx2 + '">' + esc(ch) + '</button>'; }).join('') + '</div></div>';
    } else if (UI.panel === 'trade') {
      var v = UI.tradeV;
      html = '<div class="bq-panel bq-trade"><div class="bq-panel-h"><h3>🏘️ ' + v.npc.name + '’s shop</h3><button type="button" class="bq-x" data-close>✖ Close</button></div>' +
        '<p class="bq-say">👋 Hi! I trade cool stuff. What do you need?</p><div class="bq-recipes">';
      v.trades.forEach(function (ti, i) {
        var tr = TRADES[ti], ok = Object.keys(tr.give).every(function (k) { return have(k) >= tr.give[k]; }), gk = Object.keys(tr.get)[0];
        html += '<div class="bq-recipe ' + (ok ? 'can' : '') + '"><img class="bq-ri" src="' + itemIcon(gk) + '" alt=""><div class="bq-rb"><b>Get ' + rewardLabel(tr.get) + '</b><div class="bq-costs">' + costHTML(tr.give) + '</div></div>' +
          '<button type="button" class="bq-craft" data-trade="' + i + '"' + (ok ? '' : ' disabled') + '>' + (ok ? 'Trade!' : 'Need more') + '</button></div>';
      });
      html += '</div></div>';
    } else {
      var tab = UI.tab || 'quests', done = Object.keys(G.goals).length;
      var tabs = [['quests', '🏆 Goals ' + done + '/' + GOALS.length], ['bag', '🎒 Bag'], ['book', '📖 Book'], ['style', '🎨 Style']];
      html = '<div class="bq-panel bq-book"><div class="bq-panel-h"><h3>' + (tab === 'quests' ? '🏆 Goals ' + done + '/' + GOALS.length : tab === 'bag' ? '🎒 Bag' : tab === 'book' ? '📖 Collection Book' : '🎨 Style & Pets') + '</h3><button type="button" class="bq-x" data-close>✖ Close</button></div>';
      html += '<div class="bq-tabs">' + tabs.map(function (t) { return '<button type="button" class="bq-tab' + (t[0] === tab ? ' on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
      html += xpBarHTML();
      if (tab === 'quests') {
        var nx = nextGoal();
        html += '<div class="bq-goals">';
        TIERS.forEach(function (tn, ti) {
          var list = GOALS.filter(function (g) { return g.t === ti; }), dn = list.filter(function (g) { return G.goals[g.id]; }).length;
          html += '<h4 class="bq-tier">' + tn + ' <small>' + dn + '/' + list.length + '</small></h4>';
          list.forEach(function (gl) {
            var d = !!G.goals[gl.id];
            html += '<div class="bq-goal ' + (d ? 'done' : '') + (nx === gl ? ' next' : '') + '"><span class="bq-gi">' + (d ? '✅' : gl.icon) + '</span><div><b>' + (nx === gl ? '👉 ' : '') + gl.title + '</b><small>' + gl.desc + '</small><small class="bq-rw">🎁 ' + rewardLabel(gl.reward) + (gl.xp ? ' · ⭐ ' + gl.xp + ' XP' : '') + '</small></div></div>';
          });
        });
        html += '</div>';
      } else if (tab === 'bag') {
        html += '<p class="bq-say">Pick a slot, then tap a block or food to put it there.</p><div class="bq-bagbar">' + G.hotbar.map(function (k, i) {
          return '<button type="button" class="bq-slot ' + (i === G.sel ? 'sel' : '') + '" data-slot="' + i + '"><img src="' + itemIcon(k) + '" alt=""><span class="n">' + (i + 1) + '</span><span class="c">' + have(k) + '</span></button>';
        }).join('') + '</div><div class="bq-items">';
        var ks = Object.keys(G.inv).filter(function (k) { return have(k) > 0 && ITEM_NAME[k]; });
        ks.sort(function (a, b) { return (ITEM_BLOCK[b] || FOOD[b] || b === 'wand' ? 1 : 0) - (ITEM_BLOCK[a] || FOOD[a] || a === 'wand' ? 1 : 0) || BOOK_KEYS.indexOf(a) - BOOK_KEYS.indexOf(b); });
        if (!ks.length) html += '<p class="bq-say">Your bag is empty. Go dig! ⛏️</p>';
        ks.forEach(function (k) { var use = ITEM_BLOCK[k] || FOOD[k] || k === 'wand'; html += itemCell(k, use ? 'data-bag="' + k + '"' : 'disabled', use ? (G.hotbar.indexOf(k) >= 0 ? 'inbar' : '') : 'mat'); });
        html += '</div>';
      } else if (tab === 'book') {
        var sn = seenN(G);
        html += '<p class="bq-say">📖 ' + sn + ' / ' + BOOK_KEYS.length + ' discovered · 🌍 ' + nb(G) + '/5 lands · 🏘️ ' + st(G, 'villages') + ' villages · 🗝️ ' + st(G, 'chests') + ' hidden chests</p>';
        html += '<div class="bq-lands">' + BIOME_IDS.map(function (b) { var s2 = G.stats.biomes && G.stats.biomes[b]; return '<span class="' + (s2 ? 'on' : '') + '">' + (s2 ? BIOMES[b].icon + ' ' + BIOMES[b].name : '❔ ???') + '</span>'; }).join('') + '</div><div class="bq-items">';
        BOOK_KEYS.forEach(function (k) { var s3 = G.seen[k]; html += s3 ? itemCell(k, 'disabled', 'seen') : '<button type="button" class="bq-item unseen" disabled><span class="q">?</span><b>???</b></button>'; });
        var fGot = G.facts ? Object.keys(G.facts).length : 0;
        html += '</div><h4 class="bq-tier">🔬 Science & Nature Fun Facts (' + fGot + '/' + FACT_KEYS.length + ')</h4><div class="bq-facts">';
        FACT_KEYS.forEach(function (fk) {
          var gotF = G.facts && G.facts[fk], fc = FACTS[fk];
          html += gotF ? '<div class="bq-fact"><b>' + fc.icon + ' ' + fc.title + '</b><small>' + fc.text + '</small></div>'
                       : '<div class="bq-fact locked"><b>❔ ???</b><small>Explore & mine to discover this fact!</small></div>';
        });
        html += '</div>';
      } else {
        html += '<h4 class="bq-tier">👕 Outfits</h4><div class="bq-items">' + SKINS.map(function (s) {
          var lk = lvl < s.lvl, bg = s.col === 'rainbow' ? 'linear-gradient(90deg,#ff4d4d,#ffe14a,#4ccf5b,#4aa6ff,#a465ff)' : s.col;
          return '<button type="button" class="bq-item ' + (G.skin === s.id ? 'inbar' : '') + '" data-skin="' + s.id + '"' + (lk ? ' disabled' : '') + '><span class="sw" style="background:' + bg + ';border-color:' + s.hi + '"></span><b>' + s.name + '</b><i>' + (lk ? '🔒 Lv ' + s.lvl : G.skin === s.id ? '✓' : '') + '</i></button>';
        }).join('') + '</div><h4 class="bq-tier">🐾 Pets</h4><div class="bq-items">' +
        '<button type="button" class="bq-item ' + (!G.pet ? 'inbar' : '') + '" data-pet=""><span class="q">🚫</span><b>No pet</b></button>' + PETS.map(function (p) {
          var lk = lvl < p.lvl;
          return '<button type="button" class="bq-item ' + (G.pet === p.id ? 'inbar' : '') + '" data-pet="' + p.id + '"' + (lk ? ' disabled' : '') + '><span class="q">' + (lk ? '🔒' : p.icon) + '</span><b>' + p.name + '</b><i>' + (lk ? 'Lv ' + p.lvl : G.pet === p.id ? '✓' : '') + '</i></button>';
        }).join('') + '</div>';
      }
      if (MP) html += '<div class="bq-panel-f"><small>👥 World tools are off while playing together</small></div></div>';
      else html += '<div class="bq-panel-f"><button type="button" class="bq-newworld">🌍 New world</button><button type="button" class="bq-wbtn bq-export">⬇️ Download world</button><button type="button" class="bq-wbtn bq-import">⬆️ Load world</button><input type="file" class="bq-file" accept=".json,application/json" hidden><small>💾 Auto-saves</small></div></div>';
    }
    w.innerHTML = html;
    var close = w.querySelector('[data-close]'); if (close) close.addEventListener('click', closePanel);
    w.addEventListener('click', function (e) { if (e.target === w) closePanel(); }, { once: true });
    function each(sel, fn) { Array.prototype.forEach.call(w.querySelectorAll(sel), function (b) { b.addEventListener('click', function () { fn(b); }); }); }
    each('[data-craft]', function (b) { craft(b.getAttribute('data-craft')); renderPanel(); });
    each('[data-qa]', function (b) {
      if (!UI.quiz) return;
      var pickA = UI.quiz.q.ch[+b.getAttribute('data-qa')];
      if (pickA === UI.quiz.q.a) { finishQuizSuccess(); }
      else { sfx('hurt'); UI.quiz.wrong = 'Almost! ' + UI.quiz.q.hint; renderPanel(); }
    });
    each('[data-cat]', function (b) { UI.craftCat = b.getAttribute('data-cat'); renderPanel(); });
    each('[data-tab]', function (b) { UI.tab = b.getAttribute('data-tab'); renderPanel(); });
    each('[data-trade]', function (b) { doTrade(UI.tradeV, +b.getAttribute('data-trade')); renderPanel(); });
    each('[data-slot]', function (b) { selectSlot(+b.getAttribute('data-slot')); renderPanel(); });
    each('[data-bag]', function (b) { setHotbar(G.sel, b.getAttribute('data-bag')); sfx('pickup'); renderPanel(); });
    each('[data-skin]', function (b) { G.skin = b.getAttribute('data-skin'); G.dirty = true; sfx('pickup'); renderPanel(); });
    each('[data-pet]', function (b) { G.pet = b.getAttribute('data-pet'); G.dirty = true; if (G.pet) { G.petE.x = G.player.x - 1; G.petE.y = G.player.y; sfx('ach'); } checkGoals(); renderPanel(); });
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
        if (f.size > 12e6) { toast('⚠️', 'That file is too big', '', 'bq-warn'); return; }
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
      // a new world, but you keep your level, outfits and pets
      var keep = { xp: G.xp, seen: G.seen, skin: G.skin, pet: G.pet };
      G = newGame((Math.random() * 1e9) | 0, false); Object.assign(G, keep); G.welcomed = true; G.lastLevel = levelOf(G.xp || 0); G.helpSeen = true;
      closePanel(); UI.hbSig = ''; UI.gSig = ''; UI.tSig = ''; toast('🌍', 'A brand-new world!', 'You kept your level, outfits and pets.'); saveNow();
    });
  }
  function setHotbar(i, key) {
    if (!(ITEM_BLOCK[key] || FOOD[key] || key === 'wand')) return;
    var j = G.hotbar.indexOf(key);
    if (j >= 0 && j !== i) G.hotbar[j] = G.hotbar[i];
    G.hotbar[i] = key; G.dirty = true; UI.hbSig = '';
  }
  /* ---------- shared play-clock lock screen ---------- */
  function lockShown() { return !!(UI && UI.lock && UI.lock.classList.contains('show')); }
  var soloQ = null;
  function soloNeed() { return global.PlayClock ? PlayClock.QUESTIONS : 3; }
  function quizChoicesHTML(q, attr) {
    return '<div class="bq-quiz-ch">' + q.ch.map(function (ch, i) { return '<button type="button" class="bq-quiz-btn" ' + attr + '="' + i + '">' + esc(ch) + '</button>'; }).join('') + '</div>';
  }
  function renderLock() {
    var need = soloNeed(), done = global.PlayClock ? PlayClock.done() : 0;
    if (!soloQ || soloQ.done !== done) soloQ = { done: done, q: makeQuizQuestion(), wrong: '' };
    var num = Math.min(need, done + 1);
    UI.lock.innerHTML = '<div class="bq-lock-card bq-lock-quiz"><div class="bq-lock-emoji">🧠</div><h2>Brain break! Answer 3 questions</h2>' +
      '<p>⏰ World saved 💾 · Question <b>' + num + ' of ' + need + '</b> · get all ' + need + ' right to keep playing!</p>' +
      '<div class="bq-lock-prog" aria-label="Correct answers toward unlock">⭐ ' + done + '/' + need + '</div>' +
      '<div class="bq-quiz-q">' + esc(soloQ.q.q) + '</div>' +
      (soloQ.wrong ? '<div class="bq-quiz-hint">💡 ' + esc(soloQ.wrong) + '</div>' : '') +
      quizChoicesHTML(soloQ.q, 'data-sq') +
      '<button type="button" class="bq-lock-exit">🏠 Home</button></div>';
    Array.prototype.forEach.call(UI.lock.querySelectorAll('[data-sq]'), function (b) {
      b.addEventListener('click', function () {
        if (!soloQ) return;
        var pick = soloQ.q.ch[+b.getAttribute('data-sq')];
        if (pick === soloQ.q.a) {
          sfx('star');
          var res = opts.onGateCorrect ? opts.onGateCorrect(soloQ.q.q) : null;
          soloQ = null;
          if (global.PlayClock && !PlayClock.isLocked()) { UI.lock.classList.remove('show'); G.paused = false; sfx('fanfare'); notify('🎉 Unlocked! +15:00 of play time!', 3600); famSchedule(400); }
          else renderLock();
        } else { sfx('hurt'); soloQ.wrong = 'Almost! ' + soloQ.q.hint + ' Try again!'; renderLock(); }
      });
    });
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
    sig = 't' + G.pick + G.sword + (G.armor || 0);
    if (sig !== UI.tSig) {
      UI.tSig = sig;
      UI.tools.innerHTML = '<span title="' + TIER_NAME[G.pick] + ' pick"><img src="' + toolIcon('pick', G.pick) + '" alt=""><i class="bq-lbl">' + TIER_NAME[G.pick] + ' pick</i></span><span title="' + TIER_NAME[G.sword] + ' sword"><img src="' + toolIcon('sword', G.sword) + '" alt=""><i class="bq-lbl">' + TIER_NAME[G.sword] + ' sword</i></span>' +
        (G.armor ? '<span title="' + ARMOR_NAME[G.armor] + ' armor"><img src="' + toolIcon('armor', G.armor) + '" alt=""><i class="bq-lbl">' + ARMOR_NAME[G.armor] + '</i></span>' : '');
    }
    if (MP) {
      var tl = MP.role === 'host' ? (MP.team ? MP.team.left : TEAM_TIME) : (MP.teamLeft != null ? MP.teamLeft : TEAM_TIME), ts2 = 't' + Math.ceil(tl);
      if (ts2 !== UI.pSig) { UI.pSig = ts2; UI.playClock.innerHTML = '⏱️ <span class="bq-lbl">Team time</span> <b>' + PlayClock.format(tl) + '</b>' + (tl > 0 && tl <= 60 ? ' ⚠️' : ''); UI.playClock.classList.toggle('bq-low', tl <= 60); }
    } else if (global.PlayClock) {
      var pl = PlayClock.isLocked() ? 0 : PlayClock.left(), ps = 'p' + Math.ceil(pl);
      if (ps !== UI.pSig) { UI.pSig = ps; UI.playClock.innerHTML = '⏱️ <span class="bq-lbl">Play time</span> <b>' + PlayClock.format(pl) + '</b>' + (pl > 0 && pl <= PlayClock.WARN_AT ? ' ⚠️' : ''); UI.playClock.classList.toggle('bq-low', pl <= PlayClock.WARN_AT); }
    }
    if (UI.boostBtn) {
      var bs2 = G.boostT > 0 ? 'b' + Math.ceil(G.boostT) : 'b0';
      if (bs2 !== UI.bSig) { UI.bSig = bs2; UI.boostBtn.classList.toggle('on', G.boostT > 0); UI.boostBtn.innerHTML = G.boostT > 0 ? '⚡ <span>' + Math.ceil(G.boostT) + 's</span>' : '⚡ <span>Boost</span>'; }
    }
    sig = MP ? 'mp' + MP.role + mpCount() + (MP.loading ? 'l' : '') : 'mp0';
    if (sig !== UI.mpSig && UI.mpBtn) { UI.mpSig = sig; UI.mpBtn.innerHTML = mpHudLabel(); UI.mpBtn.classList.toggle('bq-mp-on', !!MP); }
    var done = Object.keys(G.goals).length, next = nextGoal(), lp = levelProgress(G.xp || 0);
    sig = 'g' + done + '|' + lp.lvl + '|' + Math.round(lp.cur / lp.need * 20);
    if (sig !== UI.gSig) {
      UI.gSig = sig;
      UI.goalPill.innerHTML = '<b class="bq-lv">⭐' + lp.lvl + '</b><i class="bq-xpbar"><i style="width:' + Math.round(lp.cur / lp.need * 100) + '%"></i></i> 🏆 ' + done + '/' + GOALS.length + (next ? ' · <span>Next: ' + next.icon + ' ' + next.title + '</span>' : ' · <span>All goals done! 🎉</span>');
    }
    var res = RES_ITEMS.filter(function (k, i) { return i < 2 || have(k) > 0; });
    sig = 'r' + res.map(function (k) { return k + have(k); }).join(',');
    if (sig !== UI.rSig) { UI.rSig = sig; UI.resBar.innerHTML = res.map(function (k) { return '<span title="' + ITEM_NAME[k] + '"><img src="' + itemIcon(k) + '" alt="' + ITEM_NAME[k] + '">' + have(k) + '</span>'; }).join(''); }
    sig = 'b' + G.sel + G.hotbar.join('.') + G.hotbar.map(function (k) { return have(k); }).join(',');
    if (sig !== UI.hbSig) {
      UI.hbSig = sig;
      UI.hotbar.innerHTML = G.hotbar.map(function (k, i) {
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
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) { var b = getB(G, xx, yy); if (BLOCKS[b] && BLOCKS[b].light >= 7) return true; }
    return false;
  }
  var MOB_TYPES = ['zombie', 'slime', 'cslime', 'boss', 'dragon', 'golem', 'spider', 'magma'];
  var CAVE_BOSSES = ['golem', 'spider', 'magma'];
  function isBossType(t) { return t === 'boss' || t === 'dragon' || CAVE_BOSSES.indexOf(t) >= 0; }
  var BOSS_INFO = { golem: { name: '🪨 Crystal Golem', col: '#7fe3ff' }, spider: { name: '🕷️ Shadow Cave Spider', col: '#c08aff' }, magma: { name: '🔥 Magma Core Guardian', col: '#ff7a1a' }, boss: { name: '👑 Giant King Slime', col: '#ff4fd8' }, dragon: { name: '🐉 Sky Crystal Dragon', col: '#00e5ff' } };
  function mobShape(type) { return type === 'zombie' ? { w: 0.7, h: 1.8 } : type === 'boss' ? { w: 2.3, h: 2.1 } : type === 'dragon' ? { w: 2.6, h: 1.6 } : type === 'golem' ? { w: 1.9, h: 2.6 } : type === 'spider' ? { w: 2.0, h: 1.2 } : type === 'magma' ? { w: 2.1, h: 2.4 } : type === 'cslime' ? { w: 1.0, h: 0.95 } : { w: 0.9, h: 0.85 }; }
  function spawnMob(type, x, y) {
    var z = type === 'zombie', cs = type === 'cslime', bs = type === 'boss', dr = type === 'dragon', night = daylight(G.t) < 0.4, sh = mobShape(type);
    var cb = CAVE_BOSSES.indexOf(type) >= 0;
    var hp = type === 'golem' ? 30 : type === 'spider' ? 24 : type === 'magma' ? 36 : dr ? 32 : bs ? 28 : z ? (night ? 9 : 6) : cs ? 8 : (night ? 6 : 4);
    G.mobs.push({ id: G.mobSeq = (G.mobSeq || 1) + 1, type: type, x: x, y: y, vx: 0, vy: 0, w: sh.w, h: sh.h, hp: hp, maxhp: hp, face: 1, hurtT: 0, onGround: false, timer: (bs || dr || cb) ? 2.2 : Math.random() * 1.5, anim: 0, born: G.time, xpv: type === 'magma' ? 160 : type === 'golem' ? 130 : type === 'spider' ? 120 : dr ? 150 : bs ? 120 : z ? 10 : cs ? 12 : 7 });
  }
  function caveBossFor(y) { return y >= 80 ? 'magma' : y >= 62 ? 'spider' : 'golem'; }
  function findCaveSpot(ax, ay, minD, maxD) {
    for (var t = 0; t < 60; t++) {
      var x = Math.floor(ax + (Math.random() * 2 - 1) * maxD), y = Math.floor(ay + (Math.random() * 2 - 1) * 5);
      var d = Math.abs(x - ax);
      if (d < minD || d > maxD) continue;
      if (x < 3 || x > W - 4 || y < 40 || y > H - 4) continue;
      var ok = true;
      for (var yy = y - 2; yy <= y; yy++) for (var xx = x - 1; xx <= x + 1; xx++) if (isSolid(G, xx, yy)) ok = false;
      if (!ok) continue;
      var fy = y + 1, g2 = 0; while (!isSolid(G, x, fy) && fy < H - 2 && g2++ < 6) fy++;
      if (!isSolid(G, x, fy)) continue;
      return { x: x + 0.5, y: fy };
    }
    return null;
  }
  function spawnCaveBoss(type, near) {
    if (G.mobs.some(function (m) { return CAVE_BOSSES.indexOf(m.type) >= 0; })) return null;
    var p = near || G.player;
    var spot = findCaveSpot(p.x, p.y, 7, 16);
    if (!spot) return null;
    spawnMob(type, spot.x, spot.y);
    var m = G.mobs[G.mobs.length - 1]; m.phase = 'idle'; m.pt = 2.4; m.ax = 0;
    sfx('night'); G.shake = Math.max(G.shake || 0, 0.35);
    notify('💢 RUMBLE! ' + BOSS_INFO[type].name + ' is nearby! ⚡ Brain Strike or sword/wand/TNT!', 4600);
    if (MP && MP.role === 'host') mpBroadcast({ t: 'rum', ty: type });
    return m;
  }
  function spawnDragonNear() {
    if (G.mobs.some(function (m) { return m.type === 'dragon'; })) return null;
    var p = G.player, bx = clamp(Math.floor(p.x + (Math.random() < 0.5 ? 12 : -12)), 8, W - 8);
    spawnMob('dragon', bx + 0.5, Math.max(6, Math.min(12, p.y - 3)));
    sfx('night');
    notify('🐉 Sky Crystal Dragon swooped in! Fly up & use ⚡ Brain Strike or your Wand!', 4500);
    return G.mobs[G.mobs.length - 1];
  }
  function spawnBossNear() {
    if (G.mobs.some(function (m) { return m.type === 'boss'; })) return null;
    var p = G.player, bx = clamp(Math.floor(p.x + (Math.random() < 0.5 ? 11 : -11)), 8, W - 8), by = G.surf[bx];
    spawnMob('boss', bx + 0.5, by);
    sfx('night');
    notify('👑 Giant King Slime appeared! Zap it with your ⚡ Wand or ⚔️ Sword!', 4500);
    return G.mobs[G.mobs.length - 1];
  }
  function spawnMeteor() {
    var p = G.player, tx = clamp(Math.floor(p.x + (Math.random() < 0.5 ? 1 : -1) * (8 + Math.random() * 10)), 8, W - 8);
    var ty = G.surf[tx];
    G.meteors.push({ x: tx - 14, y: Math.max(1, ty - 22), tx: tx + 0.5, ty: ty, falling: true, life: 70 });
    sfx('star');
    notify('🌠 A Shooting Star fell nearby! Follow the golden beam!', 4200);
    return G.meteors[G.meteors.length - 1];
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
        var r = Math.random();
        spawnMob(y >= 60 && r < 0.45 ? 'cslime' : r < 0.7 ? 'slime' : 'zombie', x + 0.5, y + 1); return;
      }
    }
  }
  function bossHit(m, targets, n) {
    for (var ti = 0; ti < targets.length; ti++) {
      var q = targets[ti];
      if (Math.abs(m.x - q.x) > 3.2 + m.w / 2 || Math.abs(m.y - q.y) > 3.5) continue;
      if (q === G.player) { if (q.inv <= 0) hurtPlayer(n, m.x); }
      else if (q.hinv <= 0) { q.hinv = 1.1; sendC(q.conn, { t: 'hurt', n: n, fx: r2(m.x) }); }
    }
  }
  function updateCaveBoss(m, dt, p, dx, dy, dist) {
    var water = inWater(G, m), targets = mobTargets();
    m.pt = (m.pt == null ? 2 : m.pt) - dt;
    var dir = dx > 0 ? 1 : -1; m.face = dir;
    if (m.type === 'spider') {
      m.vy += GRAV * dt; if (m.vy > 22) m.vy = 22;
      if (m.phase === 'wind') {
        m.vx *= 0.7;
        if (m.pt <= 0) { m.phase = 'leap'; m.vy = -9.5; m.vx = dir * clamp(dist * 1.6, 4, 9); m.pt = 3; sfx('jump'); }
      } else if (m.phase === 'leap') {
        if (m.onGround) m.phase = 'idle';
      } else {
        if (m.onGround && m.hurtT <= 0) m.vx = lerp(m.vx, dist > 1.2 ? dir * 3.4 : 0, Math.min(1, dt * 6));
        if (m.hitWall && m.onGround) m.vy = -9;
        if (m.pt <= 0 && dist < 24) {
          m.shots = (m.shots || 0) + 1;
          if (m.shots % 2 === 0) { m.phase = 'wind'; m.pt = 0.7; m.tele = 0.7; }
          else { // glowing web/venom bolt
            m.phase = 'idle'; m.pt = 2.2;
            var sx = m.x, sy = m.y - m.h * 0.6, tx = p.x, ty = p.y - 0.9, l = Math.hypot(tx - sx, ty - sy) || 1;
            G.eshots.push({ x: sx, y: sy, vx: (tx - sx) / l * 9, vy: (ty - sy) / l * 9, life: 2.4, col: '#b6ff4a', kind: 'web' });
            sfx('zap');
          }
        }
      }
      moveEntity(G, m, dt);
    } else {
      // golem / magma: slow walk, telegraph, then shockwave (golem stomp / magma fiery wave) ; magma also lobs lava orbs
      m.vy += GRAV * dt * (water ? 0.35 : 1); if (m.vy > 22) m.vy = 22;
      if (m.phase === 'tele') {
        m.vx = 0;
        if (m.pt <= 0) {
          m.phase = 'idle'; m.pt = m.type === 'magma' ? 2.6 : 3.0;
          G.waves.push({ x: m.x, y: m.y, r: 0.6, max: m.type === 'magma' ? 8 : 7, col: m.type === 'magma' ? '#ff7a1a' : '#7fe3ff', hit: {} });
          G.shake = Math.max(G.shake || 0, 0.4); sfx('boom');
          burst(m.x, m.y, m.type === 'magma' ? '#ffb02a' : '#9fe8ff', 22, 6);
        }
      } else {
        if (m.onGround && m.hurtT <= 0) m.vx = lerp(m.vx, dist > 1.4 ? dir * (m.type === 'magma' ? 1.9 : 1.5) : 0, Math.min(1, dt * 5));
        if (m.hitWall && m.onGround && dist > 1.4) m.vy = -8;
        if (m.pt <= 0 && dist < 24) {
          m.shots = (m.shots || 0) + 1;
          if (m.type === 'magma' && m.shots % 2 === 0) {
            m.pt = 2.2;
            var lx = m.x, ly = m.y - m.h * 0.8, ddx = p.x - lx, ddy = (p.y - 0.9) - ly, ll = Math.hypot(ddx, ddy) || 1;
            G.eshots.push({ x: lx, y: ly, vx: ddx / ll * 7.5, vy: ddy / ll * 7.5 - 2, life: 2.6, col: '#ff5a1a', kind: 'lava', grav: 1 });
            sfx('boom');
          } else { m.phase = 'tele'; m.pt = 0.95; m.tele = 0.95; }
        }
      }
      moveEntity(G, m, dt);
    }
    if (m.tele > 0) m.tele -= dt;
    // contact damage (bosses hit a bit harder)
    for (var ti = 0; ti < targets.length; ti++) {
      var q = targets[ti];
      if (!(Math.abs(m.x - q.x) < (m.w + q.w) / 2 + 0.05 && m.y - m.h < q.y - 0.1 && m.y > q.y - q.h + 0.1)) continue;
      if (q === G.player) { if (q.inv <= 0) hurtPlayer(2, m.x); }
      else if (q.hinv <= 0) { q.hinv = 1.1; sendC(q.conn, { t: 'hurt', n: 2, fx: r2(m.x) }); }
    }
  }
  function updateBossFx(dt) {
    var targets = mobTargets(), i, j;
    G.waves = G.waves || []; G.eshots = G.eshots || [];
    for (i = G.waves.length - 1; i >= 0; i--) {
      var wv = G.waves[i]; wv.r += dt * 7;
      if (Math.random() < 0.8) G.particles.push({ x: wv.x + (Math.random() < 0.5 ? -1 : 1) * wv.r, y: wv.y - 0.2, vx: 0, vy: -2, col: wv.col, sz: 4, life: 0.3, g: 4 });
      if (!MP || MP.role === 'host') {
        for (j = 0; j < targets.length; j++) {
          var q = targets[j], key = q === G.player ? 'me' : q.id;
          if (wv.hit[key]) continue;
          var d = Math.abs(q.x - wv.x);
          if (Math.abs(d - wv.r) < 0.9 && Math.abs(q.y - wv.y) < 2.2 && (!q.onGround && q !== G.player ? false : true) && !(q === G.player && !G.player.onGround && !G.player.fly)) {
            wv.hit[key] = 1;
            if (q === G.player) { if (q.inv <= 0) { hurtPlayer(2, wv.x); q.vy = -6; } }
            else if (q.hinv <= 0) { q.hinv = 1.1; sendC(q.conn, { t: 'hurt', n: 2, fx: r2(wv.x) }); }
          }
        }
      }
      if (wv.r > wv.max) G.waves.splice(i, 1);
    }
    for (i = G.eshots.length - 1; i >= 0; i--) {
      var s = G.eshots[i]; s.life -= dt; if (s.grav) s.vy += 10 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (Math.random() < 0.7) G.particles.push({ x: s.x, y: s.y, vx: 0, vy: 0, col: s.col, sz: 4, life: 0.25, g: 0 });
      var gone = s.life <= 0 || isSolid(G, Math.floor(s.x), Math.floor(s.y));
      if (!gone && (!MP || MP.role === 'host')) {
        for (j = 0; j < targets.length; j++) {
          var t2 = targets[j];
          if (Math.abs(s.x - t2.x) < 0.55 && s.y > t2.y - t2.h - 0.2 && s.y < t2.y + 0.2) {
            gone = true;
            if (t2 === G.player) { if (t2.inv <= 0) hurtPlayer(1, s.x); }
            else if (t2.hinv <= 0) { t2.hinv = 1.1; sendC(t2.conn, { t: 'hurt', n: 1, fx: r2(s.x) }); }
            break;
          }
        }
      }
      if (gone) { burst(s.x, s.y, s.col, 6, 3); G.eshots.splice(i, 1); }
    }
  }
  function updateMobs(dt) {
    updateBossFx(dt);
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
      if (m.type !== 'boss' && m.type !== 'dragon' && surfaceMob && !night && dl > 0.6 && G.time - m.born > 1) {
        m.burn = (m.burn || 0) + dt;
        if (Math.random() < dt * 6) burst(m.x, m.y - m.h / 2, '#ffd27a', 1, 2, -2);
        if (m.burn > 2.2) { burst(m.x, m.y - m.h / 2, '#ffffff', 10, 4); sfx('poof'); G.mobs.splice(i, 1); continue; }
      }
      if (Math.hypot(dx, dy) > 45) { G.mobs.splice(i, 1); continue; }
      if (m.type === 'dragon') {
        m.face = dx > 0 ? 1 : -1;
        m.vx = lerp(m.vx, clamp(dx * 0.6, -5.5, 5.5), Math.min(1, dt * 3));
        var wantY = clamp(p.y - 3.5 + Math.sin(G.time * 2.5) * 1.8, 4, G.surf[clamp(Math.floor(m.x), 0, W - 1)] - 2);
        m.vy = lerp(m.vy, clamp((wantY - m.y) * 2.5, -4, 4), Math.min(1, dt * 4));
        m.x = clamp(m.x + m.vx * dt, 2, W - 2); m.y = clamp(m.y + m.vy * dt, 3, H - 5);
        m.anim += dt * 6;
        if (Math.random() < dt * 10) G.particles.push({ x: m.x - m.face, y: m.y - 0.8, vx: -m.face * 2, vy: 0.5, col: '#c08aff', sz: 4, life: 0.35, g: 0 });
        continue;
      }
      if (CAVE_BOSSES.indexOf(m.type) >= 0) { updateCaveBoss(m, dt, p, dx, dy, dist); if (Math.hypot(dx, dy) > 45) {} }
      else if (m.type === 'zombie') {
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
          if (m.type === 'boss' && m.timer <= 0 && dist < 26) { m.vy = -12.5; m.vx = (dx > 0 ? 1 : -1) * 4.8; m.face = dx > 0 ? 1 : -1; m.timer = 2.0; sfx('boing'); G.shake = Math.max(G.shake, 0.2); burst(m.x, m.y, '#ffe14a', 14, 5); }
          else if (m.timer <= 0 && dist < 22) { m.vy = -9.5; m.vx = (dx > 0 ? 1 : -1) * 3.6; m.face = dx > 0 ? 1 : -1; m.timer = 0.9 + Math.random() * 0.8; }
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
    if (MP) { /* multiplayer uses the shared team timer (host-managed) */ } else if (global.PlayClock) {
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
      if (!G.nightDied) { G.stats.nights++; gainXP(XP.night, true); checkGoals(); }
    }
    // movement
    var left = keys.a || keys.ArrowLeft || btn.left, right = keys.d || keys.ArrowRight || btn.right;
    var jump = (upHeld() && !aimHeld()) || keys.space || btn.jump || jumpLatch || stk.jump;
    var dir = (right ? 1 : 0) - (left ? 1 : 0);
    if (!dir && stk.dx) dir = stk.dx; // joystick: analog walking speed
    var dirS = dir > 0 ? 1 : dir < 0 ? -1 : 0;
    p.inWater = inWater(G, p);
    var boostMul = G.boostT > 0 ? 1.45 : 1;
    var spd = p.fly ? WALK * 1.9 * boostMul : p.inWater ? WALK * 0.6 : WALK;
    if (p.inv > 0) p.inv -= dt;
    if (p.inv <= 0) p.vx = lerp(p.vx, dir * spd, Math.min(1, dt * 14)); else p.vx = lerp(p.vx, dir * spd * 0.6, Math.min(1, dt * 3));
    if (dir) p.face = dirS;
    if (p.fly) {
      var flyUp = jump || upHeld(), flyDown = downHeld() || btn.down;
      var tv = (flyDown ? 1 : 0) - (flyUp ? 1 : 0);
      p.vy = lerp(p.vy, tv ? tv * WALK * 1.7 * boostMul : Math.sin(G.time * 4) * 0.35, Math.min(1, dt * 12));
      if (Math.random() < dt * 20) G.particles.push({ x: p.x - p.face * 0.35 + (Math.random() - 0.5) * 0.3, y: p.y - 0.7 + (Math.random() - 0.5) * 0.4, vx: -p.vx * 0.25 + (Math.random() - 0.5), vy: 1 + Math.random() * 1.5, col: Math.random() < 0.5 ? '#00e5ff' : '#ffe14a', sz: 3 + Math.random() * 3, life: 0.35, g: 2 });
    } else if (p.inWater) {
      p.vy += GRAV * 0.25 * dt; p.vy = Math.min(p.vy, 3.5);
      if (jump) p.vy = Math.max(p.vy - 40 * dt, -4.5);
    } else {
      if (jump && p.onGround) { p.vy = -JUMP_V; sfx('jump'); }
      p.vy += GRAV * dt; if (p.vy > 24) p.vy = 24;
    }
    // auto-hop single blocks while walking
    if (!p.fly && dir && p.onGround && p.hitWall && !p.inWater) {
      var fx = Math.floor(p.x + dirS * (p.w / 2 + 0.15)), fy = Math.floor(p.y - 0.05);
      if (isSolid(G, fx, fy) && !isSolid(G, fx, fy - 1) && !isSolid(G, fx, fy - 2) && !isSolid(G, Math.floor(p.x), fy - 2)) { p.vy = -JUMP_V; sfx('jump'); }
    }
    jumpLatch = false;
    moveEntity(G, p, dt);
    if (p.y < 2.2) { p.y = 2.2; if (p.vy < 0) p.vy = 0; }
    // Bouncy Jump Pad launch!
    if (!p.fly && p.onGround && getB(G, Math.floor(p.x), Math.floor(p.y + 0.05)) === BOUNCE) {
      p.vy = -19.5; p.onGround = false; sfx('boing');
      burst(p.x, p.y, '#ff4fd8', 16, 6); burst(p.x, p.y, '#ffe14a', 12, 5);
    }
    p.anim += Math.abs(p.vx) * dt * 1.8;
    if (p.swing > 0) p.swing -= dt;
    if (G.hurtFlash > 0) G.hurtFlash -= dt;
    // regen
    if (p.hp < 10 && G.time - p.lastHurt > 8) { p.regen += dt; if (p.regen > 4) { p.regen = 0; p.hp++; } } else p.regen = 0;
    // depth stat
    var depth = p.y - G.surf[clamp(Math.floor(p.x), 0, W - 1)];
    if (depth > G.stats.deepest) G.stats.deepest = Math.round(p.y);
    updateLife(dt);
    updateActions(dt);
    if (!MP || MP.role === 'host') updateMobs(dt);
    if (G.wandCd > 0) G.wandCd -= dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 1.4);
    // Active TNT fuses
    for (var ti = G.tnts.length - 1; ti >= 0; ti--) {
      var tn = G.tnts[ti]; tn.t -= dt;
      if (Math.random() < dt * 18) G.particles.push({ x: tn.x + 0.5, y: tn.y, vx: (Math.random() - 0.5) * 3, vy: -3 - Math.random() * 2, col: Math.random() < 0.5 ? '#ffe14a' : '#ff6b1a', sz: 3, life: 0.3, g: 8 });
      if (tn.t <= 0) { G.tnts.splice(ti, 1); explodeTNT(tn.x, tn.y); }
    }
    // Magic Lightning Bolts
    for (var bi2 = G.bolts.length - 1; bi2 >= 0; bi2--) {
      var bl = G.bolts[bi2]; bl.life -= dt; bl.x += bl.vx * dt; bl.y += bl.vy * dt;
      if (Math.random() < 0.85) G.particles.push({ x: bl.x, y: bl.y, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, col: Math.random() < 0.5 ? '#00e5ff' : '#ffe14a', sz: 4, life: 0.22, g: 0 });
      var hit = false;
      for (var mi2 = G.mobs.length - 1; mi2 >= 0; mi2--) {
        var mm = G.mobs[mi2];
        if (Math.abs(bl.x - mm.x) < mm.w * 0.75 + 0.5 && bl.y > mm.y - mm.h - 0.4 && bl.y < mm.y + 0.4) {
          hit = true;
          burst(mm.x, mm.y - mm.h / 2, '#00e5ff', 16, 6);
          if (!bl.owner) {
            var wdmg = G.boostT > 0 ? 6 : 4;
            if (MP && MP.role === 'client') { mpSend({ t: 'hit', id: mm.id, d: wdmg }); mm.hurtT = 0.2; }
            else {
              mm.hp -= wdmg; mm.hurtT = 0.25; mm.vy = -5; mm.vx = (bl.vx >= 0 ? 1 : -1) * 5;
              if (mm.hp <= 0) {
                G.mobs.splice(mi2, 1);
                if (MP && MP.role === 'host') mpBroadcast({ t: 'k', id: mm.id, by: 0, x: r2(mm.x), y: r2(mm.y), ty: MOB_TYPES.indexOf(mm.type) });
                rewardKill(mm);
              }
            }
          }
          break;
        }
      }
      if (hit || bl.life <= 0 || isSolid(G, Math.floor(bl.x), Math.floor(bl.y))) {
        burst(bl.x, bl.y, '#ffe14a', 10, 4); G.bolts.splice(bi2, 1);
      }
    }
    // Shooting Star Meteor Drops + Giant King Slime Boss timer
    if (!MP || MP.role === 'host') {
      G.meteorTimer -= dt;
      if (G.meteorTimer <= 0) { G.meteorTimer = 48 + Math.random() * 22; spawnMeteor(); }
      G.bossTimer -= dt;
      if (G.bossTimer <= 0) {
        G.bossTimer = 95 + Math.random() * 40;
        var pp = G.player, deep = pp.y > G.surf[clamp(Math.floor(pp.x), 0, W - 1)] + 12;
        if (deep && pp.y >= 48) { if (!G.bossesBeaten || !G.bossesBeaten[caveBossFor(pp.y)] || Math.random() < 0.5) spawnCaveBoss(caveBossFor(pp.y), pp); }
        else if (Math.random() < 0.65) spawnBossNear();
      }
    }
    for (var si2 = G.meteors.length - 1; si2 >= 0; si2--) {
      var st2 = G.meteors[si2];
      if (st2.falling) {
        var sdx = st2.tx - st2.x, sdy = st2.ty - st2.y, sdist = Math.hypot(sdx, sdy);
        if (sdist < 0.6) {
          st2.x = st2.tx; st2.y = st2.ty; st2.falling = false;
          G.shake = Math.max(G.shake, 0.25); sfx('boom');
          burst(st2.x, st2.y - 0.5, '#ffe14a', 26, 7); burst(st2.x, st2.y - 0.5, '#ff4fd8', 18, 6);
        } else {
          st2.x += sdx / sdist * 18 * dt; st2.y += sdy / sdist * 18 * dt;
          G.particles.push({ x: st2.x, y: st2.y, vx: -2, vy: -1, col: Math.random() < 0.5 ? '#ffe14a' : '#ff4fd8', sz: 5, life: 0.35, g: 0 });
        }
      } else {
        st2.life -= dt;
        if (Math.hypot(p.x - st2.x, (p.y - 0.8) - (st2.y - 0.5)) < 1.8) {
          G.meteors.splice(si2, 1);
          addItem('star', 1); addItem('gold', 3); addItem('diamond', 1); addItem('tnt', 2);
          sfx('fanfare'); gainXP(35, true);
          burst(st2.x, st2.y - 0.5, '#ffe14a', 30, 8);
          toast('🌠', 'Shooting Star collected!', '⭐1 🟡3 💎1 🧨2 · +35 XP', 'bq-goal');
          discoverFact('meteor');
          continue;
        }
        if (st2.life <= 0) G.meteors.splice(si2, 1);
      }
    }
    // particles & floats
    for (var i = G.particles.length - 1; i >= 0; i--) { var q = G.particles[i]; q.life -= dt; if (q.life <= 0) { G.particles.splice(i, 1); continue; } q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    for (i = G.floats.length - 1; i >= 0; i--) { var f = G.floats[i]; f.life -= dt; f.y -= dt * 0.9; if (f.life <= 0) G.floats.splice(i, 1); }
    // camera
    var T = UI.T, vw = UI.canvas.width / T, vh = UI.canvas.height / T;
    var tx = p.x - vw / 2, ty = p.y - 1 - vh / 2 - 0.5;
    G.camX = lerp(G.camX, tx, Math.min(1, dt * 7)); G.camY = lerp(G.camY, ty, Math.min(1, dt * 7));
    G.camX = clamp(G.camX, 0, Math.max(0, W - vw)); G.camY = clamp(G.camY, -10, Math.max(0, H - vh + 3.2));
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
    if (p.fly) {
      var flap = Math.sin(G.time * 18) * 4 * u;
      c.save();
      c.fillStyle = 'rgba(0,229,255,0.85)';
      c.beginPath(); c.moveTo(sx - 3 * u, sy - 16 * u); c.lineTo(sx - 16 * u, sy - 23 * u + flap); c.lineTo(sx - 12 * u, sy - 10 * u + flap * 0.5); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(sx + 3 * u, sy - 16 * u); c.lineTo(sx + 16 * u, sy - 23 * u + flap); c.lineTo(sx + 12 * u, sy - 10 * u + flap * 0.5); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,225,74,0.85)';
      c.beginPath(); c.moveTo(sx - 3 * u, sy - 15 * u); c.lineTo(sx - 11 * u, sy - 19 * u + flap * 0.7); c.lineTo(sx - 8 * u, sy - 12 * u); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(sx + 3 * u, sy - 15 * u); c.lineTo(sx + 11 * u, sy - 19 * u + flap * 0.7); c.lineTo(sx + 8 * u, sy - 12 * u); c.closePath(); c.fill();
      c.restore();
    }
    var legW = 4 * u;
    c.fillStyle = '#3b3f9a'; c.fillRect(sx - 4 * u + walk * 3 * u * -1, sy - 9 * u, legW, 9 * u); c.fillRect(sx + 0 * u + walk * 3 * u, sy - 9 * u, legW, 9 * u);
    c.fillStyle = '#2a2a33'; c.fillRect(sx - 4 * u - walk * 3 * u, sy - 2 * u, legW, 2 * u); c.fillRect(sx + walk * 3 * u, sy - 2 * u, legW, 2 * u);
    var shirt = p.remote ? p.color : (MP ? PCOL[MP.myCi] : null), sk = shirt ? null : skinOf(G.skin);
    c.fillStyle = shirt || (sk.col === 'rainbow' ? 'hsl(' + Math.round((G.time * 90) % 360) + ',85%,55%)' : sk.col); c.fillRect(sx - 4.5 * u, sy - 19 * u, 9 * u, 10 * u);
    c.fillStyle = shirt ? 'rgba(255,255,255,0.4)' : sk.hi; c.fillRect(sx - 4.5 * u, sy - 19 * u, 9 * u, 2 * u);
    var arm = p.remote ? (p.arm | 0) : (G.armor | 0);
    if (arm) { c.fillStyle = ARMOR_COLOR[arm]; c.fillRect(sx - 4.5 * u, sy - 15 * u, 9 * u, 1.5 * u); c.fillRect(sx - 5.5 * u, sy - 19.5 * u, 3 * u, 3 * u); c.fillRect(sx + 2.5 * u, sy - 19.5 * u, 3 * u, 3 * u); }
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
    var u = T / 16, bs = m.type === 'boss', sq = m.onGround ? 1 + Math.sin(m.anim * 5) * (bs && m.timer < 0.45 ? 0.16 : 0.05) : 1 - clamp(m.vy, -8, 8) * 0.02, big = bs ? 2.5 : m.type === 'cslime' ? 1.15 : 1;
    var w = 13 * u * (2 - sq) * big, h = 11 * u * sq * big;
    if (m.hurtT > 0) c.globalAlpha = 0.6;
    c.fillStyle = m.type === 'cslime' ? '#a46aff' : '#4fcf4f'; c.beginPath(); c.moveTo(sx - w / 2, sy); c.quadraticCurveTo(sx - w / 2, sy - h * 1.15, sx, sy - h * 1.1); c.quadraticCurveTo(sx + w / 2, sy - h * 1.15, sx + w / 2, sy); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(sx - w * 0.3, sy - h * 0.85, w * 0.22, h * 0.2);
    c.fillStyle = m.type === 'cslime' ? '#2a1250' : '#17361a'; c.fillRect(sx - w * 0.22, sy - h * 0.6, 2.4 * u, 3 * u); c.fillRect(sx + w * 0.1, sy - h * 0.6, 2.4 * u, 3 * u);
    c.fillStyle = '#fff'; c.fillRect(sx - w * 0.22 + (m.face > 0 ? u : 0), sy - h * 0.58, u, u); c.fillRect(sx + w * 0.1 + (m.face > 0 ? u : 0), sy - h * 0.58, u, u);
    if (m.type === 'cslime') { c.fillStyle = '#ffe14a'; c.fillRect(sx - u, sy - h * 1.05, 2 * u, 2 * u); }
    if (bs) {
      if (m.onGround && m.timer < 0.45) { c.strokeStyle = 'rgba(255,225,74,0.85)'; c.lineWidth = 3; c.beginPath(); c.ellipse(sx, sy, w * 0.65, 4 * u, 0, 0, Math.PI * 2); c.stroke(); }
      c.fillStyle = '#ffd93d'; c.fillRect(sx - 9 * u, sy - h * 1.18, 18 * u, 5 * u);
      c.fillRect(sx - 9 * u, sy - h * 1.32, 4 * u, 3 * u); c.fillRect(sx - 2 * u, sy - h * 1.36, 4 * u, 4 * u); c.fillRect(sx + 5 * u, sy - h * 1.32, 4 * u, 3 * u);
      c.fillStyle = '#ff3b52'; c.fillRect(sx - 1 * u, sy - h * 1.14, 2 * u, 2 * u);
    }
    c.globalAlpha = 1;
  }
  /* ---------- villages, pets, biomes ---------- */
  function villageAt(x) { var vs = G.villages || []; for (var i = 0; i < vs.length; i++) { var v = vs[i]; if (x >= v.x - 6 && x <= v.x + v.w + 6) return v; } return null; }
  function npcNear(px, py, rx, ry) { var v = villageAt(px); if (!v) return null; var n = v.npc; return Math.abs(n.x - px) <= rx && Math.abs((n.y - 0.9) - py) <= ry ? v : null; }
  function visitVillage(v) {
    G.vseen[v.id] = 1; G.stats.villages = (G.stats.villages || 0) + 1; G.dirty = true;
    sfx('biome'); toast('🏘️', 'You found a village!', 'Tap ' + v.npc.name + ' the trader to trade. +' + XP.village + ' XP', 'bq-goal');
    gainXP(XP.village, true); checkGoals();
  }
  function skinOf(id) { for (var i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i]; return SKINS[0]; }
  function petOf(id) { for (var i = 0; i < PETS.length; i++) if (PETS[i].id === id) return PETS[i]; return null; }
  function updateLife(dt) {
    var p = G.player, px = Math.floor(p.x);
    // steps walked + farthest east
    if (p.onGround || p.inWater) { G.walkAcc += Math.abs(p.vx) * dt; if (G.walkAcc >= 1) { var n = Math.floor(G.walkAcc); G.walkAcc -= n; G.stats.walked = (G.stats.walked || 0) + n; } }
    if (px > (G.stats.farthest || 0)) G.stats.farthest = px;
    // new lands (first visit gives XP)
    var onSurface = p.y < G.surf[clamp(px, 0, W - 1)] + 6;
    var bi = G.biome ? G.biome[clamp(px, 0, W - 1)] : 0;
    if (onSurface && bi !== G.lastBiome) {
      G.lastBiome = bi;
      var name = BIOME_IDS[bi];
      if (!G.stats.biomes[name]) {
        G.stats.biomes[name] = 1; G.dirty = true;
        if (G.time > 1.5 || name !== 'forest') { sfx('biome'); toast(BIOMES[name].icon, 'New land: ' + BIOMES[name].name + '!', '+' + XP.biome + ' XP', 'bq-goal'); gainXP(XP.biome, true); }
        discoverFact(name);
        checkGoals();
      }
    }
    // villages
    var v = villageAt(p.x);
    if (v && !G.vseen[v.id] && Math.abs(p.y - v.y) < 12) visitVillage(v);
    // pet follows you (hops over blocks, teleports if left behind)
    if (G.boostT > 0) G.boostT = Math.max(0, G.boostT - dt);
    if (G.strikeFx && (G.strikeFx.t -= dt) <= 0) G.strikeFx = null;
    if (G.ringTimer > 0) { G.ringTimer -= dt; if (G.ringTimer <= 0) G.ringCombo = 0; }
    // Sky Rings collision & combo boost!
    var rgs = G.rings || [];
    for (var ri = 0; ri < rgs.length; ri++) {
      var rg = rgs[ri];
      if (rg.cd > 0) { rg.cd = Math.max(0, rg.cd - dt); continue; }
      if (Math.hypot(p.x - rg.x, (p.y - 0.9) - rg.y) < 1.85) {
        rg.cd = 25;
        G.ringCombo = Math.min(10, (G.ringCombo || 0) + 1);
        G.ringTimer = 7;
        p.vx += p.face * 5; p.vy = Math.min(p.vy, -3);
        sfx('ring');
        var rxp = 15 * G.ringCombo;
        gainXP(rxp, true);
        burst(rg.x, rg.y, '#ffe14a', 20, 7); burst(rg.x, rg.y, '#00e5ff', 16, 6);
        floatText(rg.x, rg.y - 1, '🌈 Ring ×' + G.ringCombo + '! +' + rxp + ' XP', '#ffe14a');
      }
    }
    if (G.pet) {
      var e = G.petE; if (!e.w) { e.w = 0.6; e.h = 0.7; e.vx = 0; }
      var tx = p.x - p.face * 1.4, dx = tx - e.x;
      if (p.fly || G.pet === 'owl' || G.pet === 'dragon') {
        var tyP = p.y - (p.fly ? 0.5 : 1.1) + Math.sin(G.time * 5) * 0.25;
        e.x = lerp(e.x, tx, Math.min(1, dt * 6)); e.y = lerp(e.y, tyP, Math.min(1, dt * 6));
        e.face = Math.abs(dx) > 0.2 ? (dx > 0 ? 1 : -1) : p.face; e.flying = true;
        e.anim += dt * 10;
      } else {
        e.flying = false;
        if (Math.abs(p.x - e.x) > 10 || Math.abs(p.y - e.y) > 8) { e.x = p.x - p.face; e.y = p.y; e.vy = 0; var gd = 0; while (collides(G, e) && gd++ < 20) e.y -= 1; }
        e.vx = Math.abs(dx) > 0.4 ? clamp(dx * 4, -WALK * 1.3, WALK * 1.3) : e.vx * 0.8;
        if (Math.abs(e.vx) > 0.2) e.face = e.vx > 0 ? 1 : -1;
        e.vy += GRAV * dt * (inWater(G, e) ? 0.3 : 1); if (e.vy > 20) e.vy = 20;
        if (inWater(G, e)) e.vy = Math.min(e.vy, -1);
        moveEntity(G, e, dt);
        if (e.hitWall && e.onGround) e.vy = -10;
        e.anim += dt * (Math.abs(e.vx) > 0.3 ? 10 : 2);
      }
      // Active pet perks!
      G.petCd = (G.petCd || 0) - dt;
      if (G.petCd <= 0) {
        G.petCd = 2.6;
        if (G.pet === 'dragon' && G.mobs.length) {
          var nearM = null, bd = 11;
          for (var dmi = 0; dmi < G.mobs.length; dmi++) { var dd = Math.hypot(G.mobs[dmi].x - e.x, G.mobs[dmi].y - e.y); if (dd < bd) { bd = dd; nearM = G.mobs[dmi]; } }
          if (nearM) { var fdx = nearM.x - e.x, fdy = (nearM.y - nearM.h / 2) - (e.y - 0.5), fl = Math.hypot(fdx, fdy) || 1; G.bolts.push({ x: e.x, y: e.y - 0.5, vx: fdx / fl * 16, vy: fdy / fl * 16, life: 0.65, owner: 0 }); sfx('zap'); }
        } else if (G.pet === 'dog') {
          var px0 = Math.floor(p.x), py0 = Math.floor(p.y);
          outerD: for (var rdx = -10; rdx <= 10; rdx++) for (var rdy = -8; rdy <= 8; rdy++) {
            var rb = getB(G, px0 + rdx, py0 + rdy);
            if (rb === CHEST || rb === VAULT) { burst(px0 + rdx + 0.5, py0 + rdy + 0.5, '#ffe14a', 6, 3); break outerD; }
          }
        }
      }
    }
    if (G.levelFlash > 0) G.levelFlash -= dt;
  }
  function drawCaveBoss(c, T, sx, sy, m) {
    var u = T / 16, f = m.face || 1, tele = m.phase === 'tele' || m.phase === 'wind', blink = tele && Math.floor(G.time * 10) % 2 === 0;
    if (m.hurtT > 0) c.globalAlpha = 0.6;
    c.save(); c.translate(sx, sy); c.scale(f, 1);
    if (tele) { c.strokeStyle = blink ? '#ff3b52' : '#ffe14a'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, -1 * u, 22 * u, 5 * u, 0, 0, Math.PI * 2); c.stroke(); }
    if (m.type === 'golem') {
      var st = tele ? 2 * u : 0;
      c.fillStyle = '#6d7385'; c.fillRect(-13 * u, -26 * u + st, 26 * u, 26 * u - st);
      c.fillStyle = '#565c6e'; c.fillRect(-13 * u, -8 * u, 26 * u, 8 * u);
      c.fillStyle = '#7fe3ff'; c.fillRect(-6 * u, -20 * u + st, 4 * u, 3 * u); c.fillRect(3 * u, -20 * u + st, 4 * u, 3 * u);
      c.fillStyle = '#a465ff'; c.fillRect(-3 * u, -14 * u + st, 6 * u, 6 * u);
      c.fillStyle = '#565c6e'; c.fillRect(-19 * u, -24 * u + st, 6 * u, 16 * u); c.fillRect(13 * u, -24 * u + st, 6 * u, 16 * u);
      c.fillStyle = '#7fe3ff'; c.fillRect(-2 * u, -30 * u + st, 4 * u, 5 * u);
    } else if (m.type === 'spider') {
      var lg = Math.sin(m.anim * 8) * 2 * u;
      c.strokeStyle = '#2a1f3d'; c.lineWidth = 2.5 * u;
      for (var k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-6 * u, -8 * u); c.lineTo(-20 * u + k * 3 * u, -2 * u + (k % 2 ? lg : -lg)); c.moveTo(6 * u, -8 * u); c.lineTo(20 * u - k * 3 * u, -2 * u + (k % 2 ? -lg : lg)); c.stroke(); }
      c.fillStyle = '#3b2a55'; c.beginPath(); c.ellipse(-3 * u, -9 * u, 12 * u, 8 * u, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4d3a6e'; c.beginPath(); c.ellipse(9 * u, -8 * u, 6 * u, 5 * u, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = tele ? '#ff3b52' : '#b6ff4a'; c.fillRect(9 * u, -10 * u, 2.5 * u, 2.5 * u); c.fillRect(12 * u, -9 * u, 2 * u, 2 * u);
      c.fillStyle = '#c08aff'; c.fillRect(-8 * u, -13 * u, 4 * u, 2 * u);
    } else {
      var pu = Math.sin(G.time * 5) * 1.2 * u;
      c.fillStyle = '#3a2226'; c.fillRect(-14 * u, -30 * u, 28 * u, 30 * u);
      c.fillStyle = '#5a2e26'; c.fillRect(-14 * u, -30 * u, 28 * u, 5 * u);
      c.fillStyle = blink ? '#fff1a0' : '#ff7a1a'; c.fillRect(-4 * u, -22 * u + pu, 8 * u, 10 * u);
      c.fillStyle = '#ffd23a'; c.fillRect(-8 * u, -26 * u, 4 * u, 3 * u); c.fillRect(4 * u, -26 * u, 4 * u, 3 * u);
      c.fillStyle = '#ff9a2a'; c.fillRect(-19 * u, -26 * u, 5 * u, 14 * u); c.fillRect(14 * u, -26 * u, 5 * u, 14 * u);
      c.fillStyle = '#ff5a1a'; c.fillRect(-6 * u, -35 * u - pu, 3 * u, 5 * u); c.fillRect(3 * u, -36 * u + pu, 3 * u, 6 * u);
    }
    c.restore(); c.globalAlpha = 1;
    if (tele) { c.fillStyle = '#ffe14a'; c.font = 'bold ' + Math.round(T * 0.5) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('⚠️', sx, sy - (m.h + 0.6) * T); }
  }
  function drawBossFx(c, T, cx, cy) {
    var i;
    (G.waves || []).forEach(function (wv) {
      c.save(); c.strokeStyle = wv.col; c.lineWidth = Math.max(3, T * 0.14); c.globalAlpha = clamp(1 - wv.r / wv.max, 0.2, 1);
      c.beginPath(); c.ellipse(wv.x * T - cx, wv.y * T - cy - 2, wv.r * T, T * 0.35, 0, 0, Math.PI * 2); c.stroke(); c.restore();
    });
    (G.eshots || []).forEach(function (s) {
      c.save(); c.shadowColor = s.col; c.shadowBlur = 12; c.fillStyle = s.col;
      c.beginPath(); c.arc(s.x * T - cx, s.y * T - cy, T * (s.kind === 'lava' ? 0.3 : 0.22), 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x * T - cx, s.y * T - cy, T * 0.09, 0, Math.PI * 2); c.fill(); c.restore();
    });
  }
  function drawDragon(c, T, sx, sy, m) {
    var u = T / 16, f = m.face, fl = Math.sin(m.anim * 2.2) * 8 * u;
    if (m.hurtT > 0) c.globalAlpha = 0.6;
    c.save(); c.translate(sx, sy - 10 * u); c.scale(f, 1);
    c.fillStyle = 'rgba(0,229,255,0.85)';
    c.beginPath(); c.moveTo(-4 * u, -4 * u); c.lineTo(-22 * u, -18 * u + fl); c.lineTo(-10 * u, 2 * u + fl * 0.4); c.closePath(); c.fill();
    c.fillStyle = '#7b3fe4'; c.fillRect(-16 * u, -5 * u, 24 * u, 11 * u);
    c.fillRect(6 * u, -11 * u, 12 * u, 10 * u);
    c.fillStyle = '#ffd93d'; c.fillRect(8 * u, -15 * u, 3 * u, 4 * u); c.fillRect(13 * u, -14 * u, 3 * u, 3 * u);
    c.fillStyle = '#00e5ff'; c.fillRect(13 * u, -8 * u, 3 * u, 3 * u);
    c.fillStyle = '#ff4fd8'; c.fillRect(-24 * u, -2 * u + Math.sin(m.anim) * 3 * u, 9 * u, 4 * u);
    c.restore(); c.globalAlpha = 1;
  }
  function drawPet(c, T, sx, sy, pet, face, anim) {
    var u = T / 16, f = face || 1, hop = Math.abs(Math.sin(anim)) * 1.5 * u;
    sy -= hop;
    c.save(); c.translate(sx, sy); c.scale(f, 1);
    c.fillStyle = pet.body; c.fillRect(-5 * u, -7 * u, 9 * u, 5 * u);           // body
    c.fillRect(2 * u, -11 * u, 6 * u, 6 * u);                                   // head
    c.fillStyle = pet.ear; c.fillRect(2 * u, -13 * u, 2 * u, 2 * u); c.fillRect(6 * u, -13 * u, 2 * u, 2 * u); // ears
    if (pet.id === 'bunny') { c.fillRect(2.5 * u, -16 * u, 1.5 * u, 4 * u); c.fillRect(6 * u, -16 * u, 1.5 * u, 4 * u); }
    if (pet.id === 'panda') { c.fillRect(-5 * u, -7 * u, 3 * u, 5 * u); c.fillRect(3 * u, -9 * u, 1.5 * u, 1.5 * u); }
    if (pet.id === 'dragon' || pet.id === 'owl' || (G && G.player && G.player.fly)) {
      c.fillStyle = pet.id === 'owl' ? '#f5e6c8' : 'rgba(255,255,255,0.85)';
      c.fillRect(-4 * u, -11 * u + Math.sin(anim * 2.5) * 2.5 * u, 5 * u, 3 * u);
    }
    c.fillStyle = pet.body; c.fillRect(-7 * u, -7 * u + Math.sin(anim) * u, 2 * u, 2 * u);  // tail
    c.fillStyle = '#1a1a2a'; c.fillRect(5.5 * u, -9 * u, 1.5 * u, 1.5 * u);                 // eye
    c.fillStyle = '#ff8aa0'; c.fillRect(7 * u, -7 * u, 1 * u, 1 * u);                       // nose
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-4 * u, -2 * u, 2 * u, 2 * u); c.fillRect(1 * u, -2 * u, 2 * u, 2 * u); // feet
    c.fillStyle = pet.body; c.fillRect(-4 * u, -2.5 * u, 2 * u, 2.5 * u); c.fillRect(1 * u, -2.5 * u, 2 * u, 2.5 * u);
    c.restore();
  }
  function drawTrader(c, T, sx, sy, face, t, robe) {
    var u = T / 16, f = face, bob = Math.sin(t * 2) * 0.5 * u;
    c.fillStyle = robe; c.fillRect(sx - 5 * u, sy - 19 * u + bob, 10 * u, 19 * u - bob);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(sx - 1 * u, sy - 19 * u + bob, 2 * u, 19 * u - bob);
    c.fillStyle = '#e8b890'; c.fillRect(sx - 4.5 * u, sy - 28 * u + bob, 9 * u, 9 * u);
    c.fillStyle = '#d0906a'; c.fillRect(sx + (f > 0 ? 3 : -5) * u, sy - 24.5 * u + bob, 2 * u, 3 * u);       // friendly nose
    c.fillStyle = '#1a1a40'; c.fillRect(sx + (f > 0 ? 0.5 : -2) * u, sy - 25.5 * u + bob, 1.5 * u, 1.5 * u);
    c.fillStyle = '#c0504a'; c.fillRect(sx + (f > 0 ? -1 : -2) * u, sy - 21.5 * u + bob, 3 * u, 0.8 * u);
    c.fillStyle = '#7a4a22'; c.fillRect(sx - 6 * u, sy - 29.5 * u + bob, 12 * u, 2 * u); c.fillRect(sx - 4 * u, sy - 32 * u + bob, 8 * u, 3 * u); // hat
  }
  function drawVillagers(c, T, cx, cy, w) {
    var vs = G.villages || [], p = G.player;
    for (var i = 0; i < vs.length; i++) {
      var n = vs[i].npc, sx = n.x * T - cx, sy = n.y * T - cy;
      if (sx < -T * 3 || sx > w + T * 3) continue;
      drawTrader(c, T, sx, sy, p.x > n.x ? 1 : -1, G.time + i, ['#2f9a5a', '#8a5a2a', '#3a6ad0', '#b04a8a'][i % 4]);
      var d = Math.abs(p.x - n.x) + Math.abs(p.y - n.y);
      if (d < 7 && !G.paused) {
        var label = '👋 Tap me to trade!', fs = Math.max(11, Math.round(T * 0.38));
        c.font = 'bold ' + fs + 'px system-ui, sans-serif'; c.textAlign = 'center';
        var tw = c.measureText(label).width + 12, by = sy - 2.3 * T + Math.sin(G.time * 3) * 2;
        c.fillStyle = 'rgba(255,255,255,0.95)'; c.fillRect(sx - tw / 2, by - fs - 4, tw, fs + 8);
        c.fillStyle = '#1a1a2a'; c.fillText(label, sx, by);
      }
    }
  }
  function drawLifeFx(c, T, cx, cy, w, h) {
    // gentle snowfall in the snowy land
    var mid = clamp(Math.floor(G.camX + w / T / 2), 0, W - 1);
    if (G.biome && G.biome[mid] === 3 && G.player.y < G.surf[clamp(Math.floor(G.player.x), 0, W - 1)] + 4) {
      c.fillStyle = 'rgba(255,255,255,0.85)';
      for (var i = 0; i < 50; i++) { var fx = ((i * 97 + Math.sin(G.time + i) * 30 + G.time * 12 - cx * 0.3) % w + w) % w, fy = ((i * 53 + G.time * (25 + i % 5 * 6)) % h); c.fillRect(fx, fy, 3, 3); }
    }
    if (G.levelFlash > 0) {
      var a = clamp(G.levelFlash, 0, 1), sx = G.player.x * T - cx, sy = G.player.y * T - cy - 2.6 * T - (1.6 - G.levelFlash) * T;
      c.globalAlpha = a; c.font = 'bold ' + Math.round(T * 0.7) + 'px system-ui, sans-serif'; c.textAlign = 'center';
      c.lineWidth = 5; c.strokeStyle = '#2a0a40'; c.strokeText('⭐ LEVEL UP! ⭐', sx, sy); c.fillStyle = '#ffe14a'; c.fillText('⭐ LEVEL UP! ⭐', sx, sy); c.globalAlpha = 1;
    }
  }
  function render() {
    var c = UI.ctx, w = UI.canvas.width, h = UI.canvas.height, T = UI.T;
    c.imageSmoothingEnabled = false;
    drawSky(c, w, h);
    var shx = G.shake > 0 ? Math.round((Math.random() - 0.5) * G.shake * T * 0.9) : 0, shy = G.shake > 0 ? Math.round((Math.random() - 0.5) * G.shake * T * 0.9) : 0;
    var cx = Math.round(G.camX * T) + shx, cy = Math.round(G.camY * T) + shy;
    var x0 = Math.floor(cx / T), x1 = Math.ceil((cx + w) / T), y0 = Math.max(0, Math.floor(cy / T)), y1 = Math.min(H - 1, Math.ceil((cy + h) / T));
    var lights = [], now = G.time;
    for (var y = y0; y <= y1; y++) for (var x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
      var b = G.world[y * W + x], sx = x * T - cx, sy = y * T - cy;
      if (b === AIR) {
        if (y > G.surf[x]) { var sh = hash2(x, y); c.fillStyle = y >= 70 ? (sh < 0.5 ? '#1e1e2a' : '#242434') : sh < 0.33 ? '#2e241d' : sh < 0.66 ? '#33281f' : '#2a2019'; c.fillRect(sx, sy, T, T); }
        continue;
      }
      if (b === WATER) {
        var above = y > 0 ? G.world[(y - 1) * W + x] : AIR;
        c.fillStyle = 'rgba(48,128,255,0.55)'; c.fillRect(sx, sy, T, T);
        if (above !== WATER) { c.fillStyle = 'rgba(190,225,255,0.8)'; c.fillRect(sx, sy + Math.sin(now * 3 + x) * 2 + 2, T, 3); }
        continue;
      }
      if (!BLOCKS[b].solid || b === CHEST || b === GLASS) { if (y > G.surf[x]) { c.fillStyle = y >= 70 ? '#1e1e2a' : '#2e241d'; c.fillRect(sx, sy, T, T); } }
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
    G.mobs.forEach(function (m) { var sx = m.x * T - cx, sy = m.y * T - cy; if (m.type === 'zombie') drawZombie(c, T, sx, sy, m); else if (m.type === 'dragon') drawDragon(c, T, sx, sy, m); else if (CAVE_BOSSES.indexOf(m.type) >= 0) drawCaveBoss(c, T, sx, sy, m); else drawSlime(c, T, sx, sy, m);
      if (m.hp < m.maxhp) { var bw = T * 0.9, bx = sx - bw / 2, by = sy - m.h * T - 8; c.fillStyle = '#000'; c.fillRect(bx - 1, by - 1, bw + 2, 6); c.fillStyle = '#ff4d4d'; c.fillRect(bx, by, bw * m.hp / m.maxhp, 4); } });
    drawVillagers(c, T, cx, cy, w);
    if (G.pet) { var mypet = petOf(G.pet); if (mypet) drawPet(c, T, G.petE.x * T - cx, G.petE.y * T - cy, mypet, G.petE.face, G.petE.anim); }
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
    // Flashing TNT fuses
    for (var ti2 = 0; ti2 < G.tnts.length; ti2++) {
      var tn2 = G.tnts[ti2];
      if (Math.floor(tn2.t * 14) % 2 === 0) { c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(tn2.x * T - cx, tn2.y * T - cy, T, T); }
    }
    // Glowing Magic Bolts
    for (var bi3 = 0; bi3 < G.bolts.length; bi3++) {
      var bl2 = G.bolts[bi3], bx2 = bl2.x * T - cx, by2 = bl2.y * T - cy;
      c.save(); c.shadowColor = '#00e5ff'; c.shadowBlur = 14;
      c.fillStyle = '#00e5ff'; c.beginPath(); c.arc(bx2, by2, T * 0.28, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(bx2, by2, T * 0.16, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // Shooting Stars & Golden Beacon Beams
    for (var si3 = 0; si3 < G.meteors.length; si3++) {
      var st3 = G.meteors[si3], sx3 = st3.x * T - cx, sy3 = (st3.y - 0.5) * T - cy;
      if (!st3.falling) {
        var bg = c.createLinearGradient(sx3, 0, sx3, sy3);
        bg.addColorStop(0, 'rgba(255,225,74,0)'); bg.addColorStop(1, 'rgba(255,225,74,0.38)');
        c.fillStyle = bg; c.fillRect(sx3 - T * 0.35, 0, T * 0.7, sy3);
      }
      c.save(); c.shadowColor = '#ffe14a'; c.shadowBlur = 16;
      c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(sx3, sy3 + Math.sin(G.time * 6) * 4, T * 0.38, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(sx3, sy3 + Math.sin(G.time * 6) * 4, T * 0.18, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // High-sky magical Aurora glow when flying up near Sky Castles!
    if (G.camY < 10) {
      var aa = clamp((10 - G.camY) / 14, 0, 0.35);
      var ag = c.createLinearGradient(0, 0, w, h * 0.35);
      ag.addColorStop(0, 'rgba(0,229,255,' + aa + ')'); ag.addColorStop(0.5, 'rgba(164,101,255,' + aa + ')'); ag.addColorStop(1, 'rgba(57,255,136,' + aa + ')');
      c.fillStyle = ag; c.fillRect(0, 0, w, h * 0.28);
    }
    // Glowing Rainbow Sky Rings!
    var rgs2 = G.rings || [];
    for (var ri2 = 0; ri2 < rgs2.length; ri2++) {
      var rg2 = rgs2[ri2], rx = rg2.x * T - cx, ry = rg2.y * T - cy;
      if (rx < -T * 3 || rx > w + T * 3 || ry < -T * 3 || ry > h + T * 3) continue;
      c.save(); c.globalAlpha = rg2.cd > 0 ? 0.22 : 0.92;
      c.strokeStyle = 'hsl(' + Math.round((G.time * 120 + ri2 * 40) % 360) + ',95%,62%)';
      c.shadowColor = '#ffe14a'; c.shadowBlur = rg2.cd > 0 ? 0 : 14;
      c.lineWidth = Math.max(4, T * 0.16);
      c.beginPath(); c.ellipse(rx, ry, T * 0.55, T * 1.15, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(rx, ry, T * 0.42, T * 0.98, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
    }
    // Giant Rainbow Brain Strike lightning bolt!
    if (G.strikeFx) {
      var sfxX = G.strikeFx.x * T - cx, sfxY = G.strikeFx.y * T - cy;
      c.save(); c.globalAlpha = clamp(G.strikeFx.t * 1.6, 0, 1);
      c.strokeStyle = '#00e5ff'; c.shadowColor = '#ffe14a'; c.shadowBlur = 24; c.lineWidth = T * 0.7;
      c.beginPath(); c.moveTo(sfxX, 0); c.lineTo(sfxX - T * 0.3, sfxY * 0.4); c.lineTo(sfxX + T * 0.3, sfxY * 0.7); c.lineTo(sfxX, sfxY); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = T * 0.24; c.stroke(); c.restore();
    }
    // Boss bar (King Slime or Sky Crystal Dragon) + toggleable ⚡ Brain Strike button!
    var bossNear = null;
    for (var bsi = 0; bsi < G.mobs.length; bsi++) {
      var bm = G.mobs[bsi];
      if (isBossType(bm.type) && Math.abs(bm.x - G.player.x) + Math.abs(bm.y - G.player.y) < 30) {
        bossNear = bm;
        var bw = Math.min(w * 0.55, 280), bx3 = (w - bw) / 2, by3 = Math.max(82, h * 0.14);
        c.fillStyle = 'rgba(10,12,34,0.88)'; c.fillRect(bx3 - 6, by3 - 20, bw + 12, 32);
        c.strokeStyle = '#ffd93d'; c.lineWidth = 2; c.strokeRect(bx3 - 6, by3 - 20, bw + 12, 32);
        c.fillStyle = '#ffd93d'; c.font = 'bold 13px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText(BOSS_INFO[bm.type] ? BOSS_INFO[bm.type].name : '👑 Boss', w / 2, by3 - 5);
        c.fillStyle = '#3a1a30'; c.fillRect(bx3, by3, bw, 8);
        c.fillStyle = BOSS_INFO[bm.type] ? BOSS_INFO[bm.type].col : '#ff4fd8'; c.fillRect(bx3, by3, bw * clamp(bm.hp / bm.maxhp, 0, 1), 8);
        break;
      }
    }
    if (UI.strikeBtn) UI.strikeBtn.classList.toggle('show', !!bossNear && !G.paused);
    drawBossFx(c, T, cx, cy);
    drawLifeFx(c, T, cx, cy, w, h);
    mpDrawTags(c, T, cx, cy);
    if (G.hurtFlash > 0) { c.fillStyle = 'rgba(255,0,0,' + clamp(G.hurtFlash, 0, 0.35) * 0.9 + ')'; c.fillRect(0, 0, w, h); }
  }

  // Tron-cyan target outline for keyboard play: shows what F (dig / fight) and E (place) will act on.
  function keyCursorInfo() {
    var aim = keyAim(), p = G.player;
    var mob = aim === 'front' ? mobNear(p.face, 2.4) : null;
    var dig = keyDigTarget(aim), place = null, key = curItem();
    if (!FOOD[key] && key !== 'wand' && have(key)) place = keyPlaceTarget(aim);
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
  var MP_PREFIX = 'klab-bq-', MP_MAX = 4, MP_PROTO = 4, CODE_CH = '123456789', CODE_LEN = 4;
  var PCOL = ['#ff8a1f', '#00e5ff', '#ff4fd8', '#39ff88'];
  var BACKPACK = ['inv', 'pick', 'sword', 'sel', 'flags', 'stats', 'goals', 'muted', 'armor', 'hotbar', 'xp', 'seen', 'pet', 'skin'];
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
    var o = {
      debug: 0,
      pingInterval: 5000,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun.cloudflare.com:3478' },
          { urls: 'stun:stun.relay.metered.ca:80' },
          { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
          { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
          { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
        ]
      }
    };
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
  function sendC(conn, msg) {
    if (!conn) return;
    if (conn.open) { try { conn.send(msg); } catch (e) {} return; }
    if (!conn._bqQ) {
      conn._bqQ = [];
      conn.on('open', function () {
        var q = conn._bqQ || []; conn._bqQ = null;
        for (var i = 0; i < q.length; i++) { try { if (conn.open) conn.send(q[i]); } catch (e) {} }
      });
    }
    if (conn._bqQ.length < 40) conn._bqQ.push(msg);
  }
  function mpSend(msg) { if (MP && MP.role === 'client') sendC(MP.conn, msg); }
  function mpBroadcast(msg) { if (MP && MP.role === 'host') mpEach(function (q) { sendC(q.conn, msg); }); }
  function mobById(id) { for (var i = 0; i < G.mobs.length; i++) if (G.mobs[i].id === id) return G.mobs[i]; return null; }
  function holdingSword(p) { return G.mobs.some(function (m) { return Math.abs(m.x - p.x) < 3; }) || G.atkCd > 0.1; }
  function myRow() {
    var p = G.player, mi = G.mining && G.mining.need < 90 && G.mining.p > 0 ? [G.mining.x, G.mining.y, Math.round(G.mining.p / G.mining.need * 100)] : 0;
    return [MP ? MP.myId : 0, r2(p.x), r2(p.y), r2(p.vx), r2(p.vy), p.face, p.onGround ? 1 : 0, p.swing > 0 ? 1 : 0, holdingSword(p) ? 1 : 0, G.pick, G.sword, mi, p.hp, G.pet ? PETS.indexOf(petOf(G.pet)) + 1 : 0, G.armor | 0, p.fly ? 1 : 0];
  }
  function mpSetRow(q, r) {
    var x = +r[1], y = +r[2]; if (!isFinite(x) || !isFinite(y)) return;
    x = clamp(x, 0, W); y = clamp(y, -4, H + 2);
    if (!q.has || Math.abs(x - q.x) > 4 || Math.abs(y - q.y) > 4) { q.x = x; q.y = y; }
    q.has = true; q.tx = x; q.ty = y; q.vx = clamp(+r[3] || 0, -30, 30); q.vy = clamp(+r[4] || 0, -30, 30); q.face = r[5] < 0 ? -1 : 1; q.onGround = !!r[6];
    if (r[7]) q.swing = Math.max(q.swing, 0.2); q.hs = r[8] ? 1 : 0; q.pk = clamp(r[9] | 0, 0, 4); q.swd = clamp(r[10] | 0, 0, 4);
    q.mine = Array.isArray(r[11]) ? [r[11][0] | 0, r[11][1] | 0, clamp(r[11][2] | 0, 0, 100)] : 0; q.hp = r[12] | 0; q.pet = clamp(r[13] | 0, 0, PETS.length); q.arm = clamp(r[14] | 0, 0, 4); q.fly = !!r[15]; q.age = 0;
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
    mpUI.view = mpUI.custom && (why === 'nocode' || why === 'timeout') ? 'join' : 'menu';
    mpUI.err = '😕 ' + (MP_ERR[why] || MP_ERR.closed) + (why === 'nocode' && code ? ' (' + code + ')' : '');
    if (UI && UI.panel !== 'mp' && UI.panelWrap && !lockShown()) togglePanel('mp'); else if (UI) renderPanel();
  }

  /* --- one-tap Family World: everyone who taps Play together lands in the same world, no code --- */
  /* --- BQ6: Family World connects by itself when Block Quest opens (silent, no panel) --- */
  var famSilent = false, famConnecting = false, famSolo = false, famTimer = null, famRunning = false;
  function famSoloParam() { try { return new URLSearchParams(global.location.search).get('solo') === '1'; } catch (e) { return false; } }
  function famWanted() { return famRunning && !famSolo && !famSoloParam() && !!G; }
  function famSchedule(ms) {
    clearTimeout(famTimer);
    if (!famWanted()) return;
    famTimer = setTimeout(famAuto, ms == null ? 300 : ms);
  }
  function famAuto() {
    if (!famWanted() || MP || famConnecting) return;
    if (lockShown()) { famSchedule(1500); return; }           // wait until the unlock quiz is done
    if (mpUI.custom && UI && UI.panel === 'mp') { famSchedule(3000); return; } // don't interrupt a custom-code room
    mpFamily(true);
  }
  function famFail(why) {
    famConnecting = false;
    if (famSilent) { mpUI.view = 'menu'; if (UI) mpAfterChange(); famSchedule(6000 + Math.random() * 3000); return; } // quiet retry
    mpFail(why);
  }
  function famRetryLater() { if (famWanted()) famSchedule(1500 + Math.random() * 1500); }
  function famPlaySolo() {
    famSolo = true; clearTimeout(famTimer); mpToken++; famConnecting = false;
    if (MP) { if (MP.role === 'host') mpHostEnd('stop'); else mpClientEnd('self'); }
    mpUI.custom = false; mpUI.view = 'menu'; mpUI.err = '';
    notify('🏠 Playing solo. Tap 👥 to rejoin the Family World.', 3600);
    if (UI) mpAfterChange();
  }
  function famRejoin() { famSolo = false; mpUI.custom = false; famSchedule(50); }

  var FAMILY_ID = MP_PREFIX + 'family-coray-world-1';
  function mpFamilyId() { return (global.BQ_FAMILY_ID && /^[a-z0-9-]{4,60}$/.test(global.BQ_FAMILY_ID)) ? global.BQ_FAMILY_ID : FAMILY_ID; }
  function mpFamily(silent) {
    if (MP || !G || lockShown()) return;
    var tok = ++mpToken, rounds = 0;
    famSilent = !!silent; famConnecting = true;
    mpUI.custom = false; mpUI.view = 'busy'; mpUI.msg = 'Looking for the Family World…'; mpUI.err = ''; renderPanel();
    loadPeerLib().then(function (Peer) {
      if (tok !== mpToken || !G) return;
      tryJoin();
    }).catch(function () { if (tok === mpToken) famFail('cdn'); });
    function alive() { return tok === mpToken && !!G && !MP; }
    function tryJoin() {
      if (!alive()) return;
      rounds++;
      if (rounds > 5) { famFail('broker'); return; }
      var peer, conn = null, done = false, over = false, to = null;
      try { peer = new Peer(peerOpts()); } catch (e) { famFail('broker'); return; }
      function cleanup() { clearTimeout(to); try { peer.destroy(); } catch (e) {} }
      function next(fn, ms) { if (over) return; over = true; cleanup(); setTimeout(fn, ms || 0); }
      to = setTimeout(function () { if (!done) next(tryHost, 100); }, 4500);
      peer.on('open', function () {
        if (over || !alive()) { if (!over) { over = true; cleanup(); } return; }
        conn = peer.connect(mpFamilyId(), { reliable: true, serialization: 'json' });
        conn.on('open', function () { if (!over) { mpUI.msg = 'Joining the Family World…'; if (UI.panel === 'mp') renderPanel(); } sendC(conn, { t: 'hi', v: MP_PROTO, n: myName(), a: myAv() }); });
        conn.on('data', function (d) {
          if (!d || typeof d !== 'object' || (over && !done)) return;
          if (done) { if (MP && MP.conn === conn) mpClientRecv(d); return; } // world data / ready after 'w'
          if (d.t === 'w') { if (!alive() || lockShown()) { over = true; cleanup(); return; } done = true; over = true; clearTimeout(to); mpStartClient(peer, conn, 'family', d); if (MP) { MP.family = true; famConnecting = false; mpAfterChange(); } }
          else if (d.t === 'full') { over = true; cleanup(); famFail(d.why === 'version' ? 'version' : 'full'); }
        });
        conn.on('close', function () { if (!done) next(tryJoin, 700); });
      });
      peer.on('error', function (err) {
        var t = err && err.type;
        if (done || over) return;
        if (t === 'peer-unavailable') next(tryHost, 50);
        else if (t === 'unavailable-id') next(tryJoin, 300);
        else next(function () { famFail('broker'); });
      });
    }
    function tryHost() {
      if (!alive()) return;
      var peer, opened = false, dead = false, to = null;
      try { peer = new Peer(mpFamilyId(), peerOpts()); } catch (e) { famFail('broker'); return; }
      mpUI.msg = 'Starting the Family World…'; if (UI.panel === 'mp') renderPanel();
      to = setTimeout(function () { if (!opened) { dead = true; try { peer.destroy(); } catch (e) {} if (tok === mpToken) famFail('broker'); } }, 20000);
      peer.on('open', function () {
        if (dead) return; opened = true; clearTimeout(to);
        if (!alive()) { try { peer.destroy(); } catch (e) {} return; }
        MP = mkMP('host', peer, 'family'); MP.family = true; MP.team = { left: TEAM_TIME, quiz: false, prog: {} };
        mpUI.view = 'host'; mpUI.err = '';
        peer.on('connection', mpOnConn);
        famConnecting = false;
        mpAfterChange(); if (!famSilent) sfx('ach');
      });
      peer.on('error', function (err) {
        var t = err && err.type;
        if (opened || dead) return;
        dead = true; clearTimeout(to); try { peer.destroy(); } catch (e) {}
        if (t === 'unavailable-id') setTimeout(tryJoin, 400 + Math.random() * 600); else if (tok === mpToken) famFail('broker');
      });
      peer.on('disconnected', function () { setTimeout(function () { try { if (MP && MP.peer === peer && !peer.destroyed) peer.reconnect(); } catch (e) {} }, 1500); });
    }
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
        var to = setTimeout(function () { if (!opened) { dead = true; try { peer.destroy(); } catch (e) {} if (tok === mpToken) mpFail('broker'); } }, 25000);
        peer.on('open', function () {
          if (dead) return;
          opened = true; clearTimeout(to);
          if (tok !== mpToken || !G || MP) { try { peer.destroy(); } catch (e) {} return; }
          MP = mkMP('host', peer, code); MP.team = { left: TEAM_TIME, quiz: false, prog: {} };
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
      sendC(conn, { t: 'w', v: MP_PROTO, you: id, seed: G.seed, lg: G.legacy ? 1 : 0, sx: r2(G.spawn.x), sy: r2(G.spawn.y), hx: r2(G.player.x), hy: r2(G.player.y), tm: G.t, d: G.day, host: myName() });
      var e = mpWorldEdits();
      for (var k = 0; k < e.length; k += 800) sendC(conn, { t: 'e', l: e.slice(k, k + 800) });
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
    else if (d.t === 'chest') hostRemoteChest(q, d.x | 0, d.y | 0);
    else if (d.t === 'vault') { var vx3 = d.x | 0, vy3 = d.y | 0; if (getB(G, vx3, vy3) === VAULT && mpNear(q, vx3, vy3, 3)) setB(G, vx3, vy3, AIR); }
    else if (d.t === 'tnt') { var tx2 = d.x | 0, ty2 = d.y | 0; if (mpNear(q, tx2, ty2, 3)) { igniteTNT(tx2, ty2, true); mpBroadcast({ t: 'tnt', x: tx2, y: ty2 }); } }
    else if (d.t === 'zap') { mpBroadcast(d); G.bolts.push({ x: +d.sx || q.x, y: +d.sy || q.y - 1, vx: clamp(+d.vx || 0, -30, 30), vy: clamp(+d.vy || 0, -30, 30), life: 0.75, owner: 1 }); sfx('zap'); }
    else if (d.t === 'emo') mpEmote(q, d.e, true);
    else if (d.t === 'tqp') { teamEnsure(); teamProgress(q.id, d.n | 0); }
    else if (d.t === 'bye') mpDropConn(conn, d.why === 'time' ? 'time' : 'left');
  }
  function mpDropConn(conn, why) {
    if (!MP || MP.role !== 'host' || conn._bqId == null) return;
    var q = MP.players[conn._bqId]; if (!q || q.conn !== conn) return;
    delete MP.players[conn._bqId];
    try { conn.close(); } catch (e) {}
    if (MP.team) { delete MP.team.prog[q.id]; if (MP.team.quiz) setTimeout(teamCheckDone, 0); }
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
  function hostRemoteChest(q, x, y) {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    if (G.base[y * W + x] !== CHEST || getB(G, x, y) !== CHEST || !mpNear(q, x, y)) return;
    setB(G, x, y, AIR); G.dirty = true;
    sendC(q.conn, { t: 'loot', x: x, y: y });
  }
  function hostRemoteHit(q, id, dmg) {
    var m = mobById(id); if (!m) return;
    if (Math.hypot(m.x - q.tx, (m.y - m.h / 2) - (q.ty - 0.9)) > REACH + 2) return;
    dmg = clamp(dmg, 1, SWORD_DMG[q.swd] || 1);
    m.hp -= dmg; m.hurtT = 0.3;
    var dir = m.x >= q.tx ? 1 : -1; m.vx = dir * 6; m.vy = -5;
    burst(m.x, m.y - m.h / 2, mobColor(m), 6, 4);
    floatText(m.x, m.y - m.h - 0.2, '-' + dmg, '#ff7777');
    if (m.hp <= 0) {
      var i = G.mobs.indexOf(m); if (i >= 0) G.mobs.splice(i, 1);
      burst(m.x, m.y - m.h / 2, mobColor(m), 18, 5);
      if (Math.abs(m.x - G.player.x) < 16) sfx('poof');
      mpBroadcast({ t: 'k', id: m.id, by: q.id, x: r2(m.x), y: r2(m.y), ty: MOB_TYPES.indexOf(m.type) });
    }
  }
  function mpFlushEdits() { if (MP && MP.role === 'host' && MP.outEdits.length) { mpBroadcast({ t: 'e', l: MP.outEdits }); MP.outEdits = []; } }
  function mpSnapshot() {
    var mobs = G.mobs.map(function (m) { if (!m.id) m.id = G.mobSeq++; return [m.id, MOB_TYPES.indexOf(m.type), r2(m.x), r2(m.y), r2(m.vx), r2(m.vy), m.face, m.hp, m.maxhp, m.hurtT > 0 ? 1 : 0, m.onGround ? 1 : 0]; });
    var ps = [myRow()];
    mpEach(function (q) { if (q.has) ps.push([q.id, r2(q.tx), r2(q.ty), r2(q.vx), r2(q.vy), q.face, q.onGround ? 1 : 0, q.swing > 0 ? 1 : 0, q.hs, q.pk, q.swd, q.mine, q.hp, q.pet || 0, q.arm || 0, q.fly ? 1 : 0]); });
    var fx = [];
    (G.waves || []).forEach(function (wv) { fx.push([0, r2(wv.x), r2(wv.y), r2(wv.r), wv.max, wv.col]); });
    (G.eshots || []).forEach(function (s) { fx.push([1, r2(s.x), r2(s.y), 0, 0, s.col]); });
    G.mobs.forEach(function (m) { if (CAVE_BOSSES.indexOf(m.type) >= 0 && (m.phase === 'tele' || m.phase === 'wind')) fx.push([2, m.id, 0, 0, 0, '']); });
    return { t: 's', tm: Math.round(G.t * 10000) / 10000, d: G.day, m: mobs, p: ps, fx: fx, tt: MP.team ? Math.ceil(MP.team.left) : -1, qb: MP.team && MP.team.quiz ? 1 : 0 };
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
      var to = setTimeout(function () { fail('timeout'); }, 25000), hiRetry = null;
      function fail(why) { if (done || failed) return; failed = true; clearTimeout(to); clearTimeout(hiRetry); try { peer.destroy(); } catch (e) {} if (tok === mpToken) mpFail(why, code); }
      peer.on('open', function () {
        if (failed) return;
        if (tok !== mpToken || !G) { fail('closed'); return; }
        mpUI.msg = 'Connecting to host ' + code + '…'; if (UI.panel === 'mp') renderPanel();
        conn = peer.connect(MP_PREFIX + code, { reliable: true, serialization: 'json' });
        var sendHi = function () {
          if (done || failed) return;
          mpUI.msg = 'Loading host’s world…'; if (UI.panel === 'mp') renderPanel();
          sendC(conn, { t: 'hi', v: MP_PROTO, n: myName(), a: myAv() });
          hiRetry = setTimeout(function () { if (!done && !failed && conn && conn.open) sendC(conn, { t: 'hi', v: MP_PROTO, n: myName(), a: myAv() }); }, 3500);
        };
        conn.on('open', sendHi);
        if (conn.open) sendHi();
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
    var solo = G, g = newGame(w.seed | 0, !!w.lg);
    BACKPACK.forEach(function (k) { g[k] = solo[k]; });
    g.welcomed = true; g.lastLevel = levelOf(g.xp || 0); g.vseen = solo.vseen || {};
    g.helpSeen = true; g.touchMode = solo.touchMode; g.player.hp = solo.player.hp;
    g.t = +w.tm || 0.02; g.day = w.d | 0 || 1; g.wasNight = daylight(g.t) < 0.3; g.warned1 = solo.warned1;
    if (isFinite(w.hx) && isFinite(w.hy)) { g.player.x = clamp(+w.hx + 0.8, 2, W - 2); g.player.y = clamp(+w.hy, 2, H - 2); }
    g.camX = g.player.x - 12; g.camY = g.player.y - 8; g.lastSave = performance.now();
    G = g;
    MP = mkMP('client', peer, code); MP.teamLeft = TEAM_TIME; MP.conn = conn; MP.myId = w.you | 0; MP.myCi = MP.myId % PCOL.length; MP.hostName = cleanName(w.host); MP.loading = true;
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
        if (MP.family) toast('👨‍👩‍👧‍👦', 'Joined Family World!', 'Playing together with ' + MP.hostName + '!'); else toast('👥', 'You joined ' + MP.hostName + '’s world!', 'Your backpack came with you.'); sfx('ach');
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
        if (Array.isArray(d.fx)) {
          G.waves = []; G.eshots = []; var tel = {};
          d.fx.forEach(function (f) { if (f[0] === 0) G.waves.push({ x: +f[1], y: +f[2], r: +f[3], max: +f[4], col: f[5], hit: {} }); else if (f[0] === 1) G.eshots.push({ x: +f[1], y: +f[2], col: f[5], kind: 'web' }); else tel[f[1] | 0] = 1; });
          G.mobs.forEach(function (mm) { if (CAVE_BOSSES.indexOf(mm.type) >= 0) mm.phase = tel[mm.id] ? 'tele' : 'idle'; });
        }
        if (typeof d.tt === 'number' && d.tt >= 0) teamClientSync(d.tt, !!d.qb);
        if (Array.isArray(d.m)) {
          var seen = {};
          d.m.forEach(function (r) {
            var mid = r[0] | 0; seen[mid] = 1; m = mobById(mid);
            if (!m) { var mt = MOB_TYPES[r[1] | 0] || 'slime', ms = mobShape(mt); m = { id: mid, type: mt, x: +r[2], y: +r[3], tx: +r[2], ty: +r[3], vx: 0, vy: 0, w: ms.w, h: ms.h, hp: r[7], maxhp: r[8], face: 1, hurtT: 0, onGround: true, anim: Math.random() * 3, age: 0, remote: true }; G.mobs.push(m); }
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
        var info = { x: +d.x || (m ? m.x : 0), y: +d.y || (m ? m.y : 0), h: m ? m.h : 1, type: MOB_TYPES[d.ty | 0] || 'zombie' };
        if ((d.by | 0) === MP.myId) rewardKill(info);
        else { burst(info.x, info.y - info.h / 2, mobColor(info), 18, 5); if (Math.abs(info.x - G.player.x) < 16) sfx('poof'); }
        break;
      case 'rum': sfx('night'); G.shake = Math.max(G.shake || 0, 0.35); notify('💢 RUMBLE! ' + (BOSS_INFO[MOB_TYPES[d.ty | 0]] || { name: 'A cave boss' }).name + ' is nearby!', 4600); break;
      case 'tq':
        teamView.list = Array.isArray(d.l) ? d.l.map(function (r) { return { id: r[0] | 0, name: cleanName(r[1]), av: cleanAv(r[2]), n: r[3] | 0 }; }) : [];
        if (d.on) { if (!(UI.team && UI.team.classList.contains('show'))) teamShowQuiz(true); else renderTeam(); }
        else if (UI.team && UI.team.classList.contains('show') && !d.on) { /* host will send tqd */ }
        break;
      case 'tqd': MP.teamLeft = d.left | 0; if (UI.team && UI.team.classList.contains('show')) teamFinish(); break;
      case 'loot': giveLoot(d.x | 0, d.y | 0, chestLoot(G.seed, d.x | 0, d.y | 0), true); break;
      case 'tnt': igniteTNT(d.x | 0, d.y | 0, true); break;
      case 'zap': G.bolts.push({ x: +d.sx || 0, y: +d.sy || 0, vx: clamp(+d.vx || 0, -30, 30), vy: clamp(+d.vy || 0, -30, 30), life: 0.75, owner: 1 }); sfx('zap'); break;
      case 'emo': q = MP.players[d.id | 0]; if (q) mpEmote(q, d.e, false); break;
      case 'end': mpClientEnd(d.why === 'time' ? 'time' : d.why === 'left' ? 'left' : 'stop'); break;
    }
  }
  function saveBackpack() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(saveKey()) || 'null'); } catch (e) { d = null; }
    if (!validSave(d)) d = { v: 2, gv: GEN_VER, legacy: 0, seed: (Math.random() * 1e9) | 0, edits: [], t: 0.02, day: 1, helpSeen: true, welcomed: true };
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
    G = loadGame(); afterLoad(); G.helpSeen = true; G.lastSave = performance.now();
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
      if (txt && !(famWanted() && m.family && why !== 'time')) notify(txt, 4200);
      if (txt && famWanted() && m.family && why !== 'time') notify('📡 Reconnecting to the Family World…', 2600);
      if (UI.panel === 'mp' && why !== 'self') closePanel();
      if (why !== 'time') famRetryLater();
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
    teamTick(dt);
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
      if (q.pet && PETS[q.pet - 1]) { q.pex = q.pex == null ? q.x : q.pex + ((q.x - (q.face || 1) * 1.2) - q.pex) * 0.12; drawPet(c, T, q.pex * T - cx, q.y * T - cy, PETS[q.pet - 1], q.face || 1, G.time * 6); }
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
    if (MP && MP.role === 'host' && MP.family) {
      h += '<div class="bq-mp-lbl">👨‍👩‍👧‍👦 Family World</div><div class="bq-mp-sub">' + (mpCount() > 1 ? mpCount() + ' players together!' : 'You are the host! Anyone who taps 👥 Play together joins you — no code needed.') + '</div>' + plist();
      h += '<div class="bq-mp-btns"><button type="button" class="bq-go" data-mp="play">▶ Play</button><button type="button" class="bq-mp-stop" data-mp="solo">🏠 Play solo</button></div>' + emo;
      h += '<button type="button" class="bq-mp-custom" data-mp="customsolo">Custom room code</button>';
    } else if (MP && MP.role === 'host') {
      h += '<div class="bq-mp-lbl">Your game code</div><div class="bq-mp-code" data-code="' + MP.code + '">' + MP.code.split('').map(function (ch) { return '<span>' + ch + '</span>'; }).join('') + '</div><button type="button" class="bq-mp-copy" data-mp="copy">📋 Copy code</button>';
      h += '<div class="bq-mp-sub">' + (mpCount() > 1 ? mpCount() + ' players' : 'Friends tap 🔑 Join and type this code') + '</div>' + plist();
      h += '<div class="bq-mp-btns"><button type="button" class="bq-go" data-mp="play">▶ Play</button><button type="button" class="bq-mp-stop" data-mp="end">⏹ End game</button></div>' + emo;
    } else if (MP) {
      h += '<div class="bq-mp-lbl">' + (MP.loading ? '⏳ Joining…' : (MP.family ? '👨‍👩‍👧‍👦 Family World · ' : 'In ') + esc(MP.hostName) + '’s world') + '</div>' + plist();
      h += '<div class="bq-mp-btns"><button type="button" class="bq-go" data-mp="play">▶ Play</button><button type="button" class="bq-mp-stop" data-mp="' + (MP.family ? 'solo' : 'leave') + '">' + (MP.family ? '🏠 Play solo' : '🚪 Leave') + '</button></div>' + emo;
    } else if (v === 'join') {
      var cd = mpUI.code || '';
      h += (mpUI.err ? '<div class="bq-mp-err">' + esc(mpUI.err) + '</div>' : '') + '<div class="bq-mp-lbl">Type the game code</div>';
      h += '<div class="bq-mp-joinrow"><input class="bq-mp-in" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="' + CODE_LEN + '" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Game code" placeholder="' + '•'.repeat(CODE_LEN) + '" value="' + esc(cd) + '"' + (touch ? ' readonly' : '') + '>';
      h += '<div class="bq-mp-pad">' + '123456789'.split('').map(function (n) { return '<button type="button" data-key="' + n + '">' + n + '</button>'; }).join('') +
        '<button type="button" data-key="del" aria-label="Delete">⌫</button><button type="button" class="bq-mp-joingo" data-mp="dojoin">Join ▶</button></div></div>';
      h += '<div class="bq-mp-btns"><button type="button" class="bq-mp-back" data-mp="back">← Back</button></div>';
    } else if (v === 'busy' && famSilent && !mpUI.custom) {
      h += '<div class="bq-mp-msg">👨‍👩‍👧‍👦 Connecting to the Family World…</div><div class="bq-mp-sub">Automatic — keep playing!</div>';
      h += '<div class="bq-mp-btns"><button type="button" class="bq-go" data-mp="play">▶ Play</button><button type="button" class="bq-mp-stop" data-mp="solo">🏠 Play solo</button></div>';
      h += '<button type="button" class="bq-mp-custom" data-mp="custom">Custom room code</button>';
    } else if (v === 'busy') {
      h += '<div class="bq-mp-msg">⏳ ' + esc(mpUI.msg) + '</div><div class="bq-mp-btns"><button type="button" class="bq-mp-back" data-mp="cancel">Cancel</button></div>';
    } else if (!mpUI.custom && (famSolo || famSoloParam())) {
      h += '<div class="bq-mp-msg">🏠 Playing solo</div><div class="bq-mp-sub">Family World auto-join is off for now.</div>';
      h += '<div class="bq-mp-btns"><button type="button" class="bq-go" data-mp="rejoin">👨‍👩‍👧‍👦 Rejoin Family World</button></div>';
      h += '<button type="button" class="bq-mp-custom" data-mp="custom">Custom room code</button>';
    } else if (!mpUI.custom) {
      h += (mpUI.err ? '<div class="bq-mp-err">' + esc(mpUI.err) + '</div>' : '<div class="bq-mp-msg">👨‍👩‍👧‍👦 Family World</div>');
      h += '<div class="bq-mp-btns"><button type="button" class="bq-go" data-mp="family">👥 Play together ▶</button></div>';
      h += '<div class="bq-mp-sub">One tap — no code needed!</div><button type="button" class="bq-mp-custom" data-mp="custom">Custom room code</button>';
    } else {
      h += (mpUI.err ? '<div class="bq-mp-err">' + esc(mpUI.err) + '</div>' : '');
      h += '<div class="bq-mp-big"><button type="button" data-mp="host"><span>🏠</span><b>Host</b></button><button type="button" data-mp="join"><span>🔑</span><b>Join</b></button></div>';
      h += '<div class="bq-mp-sub">Up to 4 players · each on their own device</div><button type="button" class="bq-mp-custom" data-mp="fam">← Family World (1 tap)</button>';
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
      else if (a === 'family') { mpUI.custom = false; mpFamily(); }
      else if (a === 'custom') { mpToken++; famConnecting = false; mpUI.custom = true; mpUI.view = 'menu'; mpUI.err = ''; renderPanel(); }
      else if (a === 'fam') { mpUI.custom = false; mpFamily(); }
      else if (a === 'copy') { try { navigator.clipboard && navigator.clipboard.writeText(MP.code); } catch (err) {} t.textContent = '✓ Copied ' + MP.code + '!'; }
      else if (a === 'play') closePanel();
      else if (a === 'end' || a === 'leave') { mpLeave(); if (UI.panel === 'mp') renderPanel(); }
      else if (a === 'solo') { famPlaySolo(); if (UI.panel === 'mp') renderPanel(); }
      else if (a === 'customsolo') { famPlaySolo(); mpUI.custom = true; mpUI.view = 'menu'; renderPanel(); }
      else if (a === 'rejoin') { famRejoin(); renderPanel(); }
    };
  }
  function mpHudLabel() { return MP ? '👥 ' + (mpCount() > 1 ? mpCount() : (MP.family ? 'Live' : mpCount())) : '👥'; }


  /* ---------- shared multiplayer team timer (10 min) + Team Quiz Break ---------- */
  var TEAM_TIME = 600, TEAM_NEED = 3;
  function teamAdult() { return !!(opts && (opts.adult || opts.readingGate)); }
  function teamEnsure() { if (MP && MP.role === 'host' && !MP.team) MP.team = { left: TEAM_TIME, quiz: false, prog: {} }; }
  function teamList() {
    var t = MP.team, list = [{ id: MP.myId, name: myName(), av: myAv(), n: t.prog[MP.myId] || 0 }];
    mpEach(function (q) { list.push({ id: q.id, name: q.name, av: q.av, n: t.prog[q.id] || 0 }); });
    return list.sort(function (a, b) { return a.id - b.id; });
  }
  function teamBroadcast() {
    if (!MP || MP.role !== 'host' || !MP.team) return;
    mpBroadcast({ t: 'tq', on: MP.team.quiz ? 1 : 0, left: Math.ceil(MP.team.left), l: teamList().map(function (p) { return [p.id, p.name, p.av, p.n]; }) });
  }
  function teamTick(dt) {
    if (MP.role !== 'host') return;
    teamEnsure();
    var t = MP.team;
    if (t.quiz || MP.loading || lockShown()) return;
    if (G.paused && mpCount() < 2 && UI.panel) return; // host alone in a menu: pause the team clock
    t.left -= dt;
    if (t.left <= 0) { t.left = 0; teamStartQuiz(); }
  }
  function teamStartQuiz() {
    var t = MP.team; t.quiz = true; t.prog = {};
    teamBroadcast(); teamView.list = []; teamShowQuiz(true);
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
    MP.team.prog[id] = Math.max(MP.team.prog[id] || 0, clamp(n | 0, 0, TEAM_NEED));
    teamCheckDone();
  }
  function teamShowQuiz(fresh) {
    if (!UI.team) return;
    if (fresh || !teamQ) teamQ = { n: 0, q: makeQuizQuestion(), wrong: '', done: false };
    if (UI.panel) closePanel();
    G.paused = true; G.mining = null; ptr.down = false; keys = {};
    UI.team.classList.add('show');
    renderTeam();
  }
  var teamQ = null, teamView = { list: [], on: false };
  function teamFinish() {
    teamQ = null;
    if (UI.team) UI.team.classList.remove('show');
    if (G && !UI.panel && !lockShown() && !UI.help.classList.contains('show')) G.paused = false;
    sfx('fanfare'); notify('🎉 Team Quiz Complete! +10:00!', 4200);
    if (G) { burst(G.player.x, G.player.y - 1.5, '#ffe14a', 30, 8); }
  }
  function teamClientSync(left, qb) {
    if (!MP || MP.role !== 'client') return;
    MP.teamLeft = left;
    if (qb && !(UI.team && UI.team.classList.contains('show'))) teamShowQuiz(true);
  }
  function renderTeam() {
    if (!UI.team || !teamQ) return;
    var list = (MP && MP.role === 'host' && MP.team) ? teamList() : teamView.list.length ? teamView.list : [{ id: 0, name: myName(), av: myAv(), n: teamQ.n }];
    var html = '<div class="bq-team-card"><div class="bq-lock-emoji">🧠</div><h2>Team Quiz Break!</h2>';
    if (!teamQ.done) {
      html += '<p>Question <b>' + Math.min(TEAM_NEED, teamQ.n + 1) + ' of ' + TEAM_NEED + '</b> · everyone answers 3 to keep playing together!</p>' +
        '<div class="bq-lock-prog">⭐ ' + teamQ.n + '/' + TEAM_NEED + '</div>' +
        '<div class="bq-quiz-q">' + esc(teamQ.q.q) + '</div>' + (teamQ.wrong ? '<div class="bq-quiz-hint">💡 ' + esc(teamQ.wrong) + '</div>' : '') + quizChoicesHTML(teamQ.q, 'data-tq');
    } else {
      html += '<p>✅ You finished 3/3! Waiting for your teammates…</p>';
    }
    html += '<div class="bq-team-list"><b>👥 Team progress</b>' + list.map(function (p) {
      return '<div class="bq-team-row' + (p.n >= TEAM_NEED ? ' ok' : '') + '"><span>' + (p.n >= TEAM_NEED ? '✅' : '✏️') + ' ' + esc(p.av ? p.av + ' ' : '') + esc(p.name) + '</span><b>' + Math.min(TEAM_NEED, p.n) + '/' + TEAM_NEED + '</b></div>';
    }).join('') + '</div><small>No one plays again until everyone finishes!</small></div>';
    UI.team.innerHTML = html;
    Array.prototype.forEach.call(UI.team.querySelectorAll('[data-tq]'), function (b) {
      b.addEventListener('click', function () {
        if (!teamQ || teamQ.done) return;
        var pick = teamQ.q.ch[+b.getAttribute('data-tq')];
        if (pick === teamQ.q.a) {
          teamQ.n++; sfx('star'); teamQ.wrong = '';
          if (teamQ.n >= TEAM_NEED) teamQ.done = true; else teamQ.q = makeQuizQuestion();
          if (MP && MP.role === 'host') teamProgress(MP.myId, teamQ.n);
          else mpSend({ t: 'tqp', n: teamQ.n });
          if (teamQ) renderTeam();
        } else { sfx('hurt'); teamQ.wrong = 'Almost! ' + teamQ.q.hint + ' Try again!'; renderTeam(); }
      });
    });
  }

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
    G = loadGame(); afterLoad();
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
    famRunning = true; famSchedule(500);
  }
  function onVis() { if (document.hidden) saveNow(); }
  function onLeave() { saveNow(); mpSayBye(); }
  function stop(quiet) {
    famRunning = false; clearTimeout(famTimer); famConnecting = false;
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
    consts: { W: W, H: H, BLOCKS: BLOCKS, LEGACY_W: LEGACY_W, SPAWN_X: SPAWN_X, W1: W1, SEA: SEA },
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
    craft: craft,
    ids: function () { var o = {}; Object.keys(BLOCKS).forEach(function (k) { o[BLOCKS[k].name] = +k; }); return o; },
    xp: function () { var lp = levelProgress(G.xp || 0); return { xp: G.xp || 0, level: lp.lvl, cur: lp.cur, need: lp.need }; },
    gainXP: function (n) { gainXP(n); },
    nextGoal: function () { var g = nextGoal(); return g ? g.id : null; },
    checkGoals: function () { checkGoals(); },
    biomeAt: function (x) { return BIOME_IDS[G.biome[x]]; },
    villages: function () { return G.villages.map(function (v) { return { id: v.id, x: v.x, y: v.y, w: v.w, biome: v.biome, npc: { x: v.npc.x, y: v.npc.y, name: v.npc.name }, trades: v.trades.slice() }; }); },
    openTrade: function (i) { openTrade(G.villages[i]); },
    doTrade: function (i, j) { return doTrade(G.villages[i], j); },
    openPanel: function (n, t) { togglePanel(n, t); },
    closePanel: function () { closePanel(); },
    setHotbar: function (i, k) { setHotbar(i, k); },
    findBlock: function (id, x0, x1, y0) { for (var x = x0 | 0; x < Math.min(W, x1 | 0); x++) for (var y = (y0 | 0); y < H; y++) if (getB(G, x, y) === id) return [x, y]; return null; },
    countBlock: function (id, x0, x1) { var n = 0; for (var x = x0 | 0; x < Math.min(W, x1 | 0); x++) for (var y = 0; y < H; y++) if (getB(G, x, y) === id) n++; return n; },
    teleport: function (x, y) { G.player.x = x; G.player.y = y; G.player.vx = G.player.vy = 0; G.camX = x - 12; G.camY = y - 8; },
    mineAt: function (x, y, secs) { var n = Math.ceil((secs || 3) / 0.05); for (var i = 0; i < n && getB(G, x, y) !== AIR; i++) doMine(x, y, 0.05); return getB(G, x, y); },
    giveLoot: function (x, y) { return chestLoot(G.seed, x, y); },
    legacyXP: function (d) { return legacyXP(d); },
    level: function () { return playerLevel(); },
    toggleFly: function (v) { toggleFly(v); return G.player.fly; },
    fireWand: function (x, y) { return fireWand(x, y); },
    explodeTNT: function (x, y) { explodeTNT(x, y); },
    spawnMeteor: function () { return spawnMeteor(); },
    spawnBoss: function () { return spawnBossNear(); },
    spawnDragon: function () { return spawnDragonNear(); },
    spawnCaveBoss: function (t) { return spawnCaveBoss(t || caveBossFor(G.player.y)); },
    caveBossFor: function (y) { return caveBossFor(y); },
    team: function () { if (!MP) return null; return { role: MP.role, family: !!MP.family, left: MP.role === 'host' ? (MP.team ? MP.team.left : null) : MP.teamLeft, quiz: !!(UI.team && UI.team.classList.contains('show')), prog: MP.team ? MP.team.prog : null, list: teamView.list }; },
    teamSetLeft: function (s) { if (MP && MP.role === 'host') { teamEnsure(); MP.team.left = s; } },
    family: function () { mpFamily(); },
    auto: function () { return { solo: famSolo, connecting: famConnecting, running: famRunning, wanted: famWanted() }; },
    openQuiz: function (kind, pl) { openQuiz(kind, pl); return UI.quiz; },
    answerQuiz: function () { if (UI.quiz) finishQuizSuccess(); },
    quizState: function () { return UI.quiz; },
    discoverFact: function (k) { discoverFact(k); },
    rings: function () { return G.rings; }
  };

  if (global.KidsLearn) {
    KidsLearn.onReplace('2d:data-sq', function () { if (soloQ && G) { soloQ.q = makeQuizQuestion(); soloQ.wrong = ''; renderLock(); } });
    KidsLearn.onReplace('2d:data-tq', function () { if (teamQ && G) { teamQ.q = makeQuizQuestion(); teamQ.wrong = ''; renderTeam(); } });
    KidsLearn.onReplace('2d:data-qa', function () { if (UI && UI.quiz && G) { UI.quiz.q = makeQuizQuestion(); UI.quiz.wrong = ''; renderPanel(); } });
  }
  global.BlocksGame = { refreshLockUi: refreshLockUi, start: start, stop: stop, exit: exitGame, isActive: function () { return !!G; }, _test: TEST, quizQuestion: function (g, adult) { var o = opts; opts = { grade: g || 'grade2', adult: !!adult }; try { return makeQuizQuestion(); } finally { opts = o; } }, GOALS: GOALS, RECIPES: RECIPES, PETS: PETS, SKINS: SKINS };
})(window);

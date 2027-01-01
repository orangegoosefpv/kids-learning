/* Grade-level adaptive learning (Common Core / Maryland College and Career Ready). */
(function (global) {
  'use strict';
  var KEY = 'kidsLearningLab_learn_v1';
  var SESSION = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  var mem = {}, hooks = {}, latest = {}, seq = 0;

  function R(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function P(a) { return a[Math.floor(Math.random() * a.length)]; }
  function S(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rep(s, n) { var out = []; for (var i = 0; i < n; i++) out.push(s); return out.join(''); }
  function Q(q, a, wrong, hint, extra) {
    a = String(a);
    var ch = [a];
    (wrong || []).forEach(function (w) { w = String(w); if (ch.indexOf(w) < 0 && ch.length < 4) ch.push(w); });
    return Object.assign({ q: q, a: a, ch: S(ch), hint: hint }, extra || {});
  }
  function N(q, a, hint, suffix, step) {
    suffix = suffix || ''; step = step || 1;
    var d = S([1, -1, 2, -2, 3, -3, 5, 10, -10]), w = [];
    d.forEach(function (x) { var v = a + x * step; if (v >= 0 && w.length < 3) w.push(v + suffix); });
    return Q(q, a + suffix, w, hint);
  }
  function bank(list, l) {
    var levels = list.filter(function (x) { return x.l == null || x.l === l || (l === 3 && x.l >= 2); });
    // Prefer items tagged for this level, with nearby easier items mixed in.
    var exact = list.filter(function (x) { return (x.l || 1) === l; });
    var x = Math.random() < 0.75 && exact.length ? P(exact) : P(levels.length ? levels : list);
    return bankQ(x);
  }
  function bankQ(x) { return Q(x.q, x.a, x.w, x.h); }
  // row: [question, answer, wrong1|wrong2|wrong3, explanation, level]
  function B(rows) {
    var list = rows.map(function (r) { return { q: r[0], a: r[1], w: r[2].split('|'), h: r[3], l: r[4] || 1 }; });
    return function (l) { return bank(list, l); };
  }
  function time(total) {
    var h = Math.floor(total / 60) % 12; if (h === 0) h = 12;
    var m = ((total % 60) + 60) % 60;
    return h + ':' + (m < 10 ? '0' : '') + m;
  }
  function timeQ(q, total, hint) {
    var a = time(total), w = [];
    [5, -5, 10, 60, -60, 15, 1, -1].forEach(function (d) { var t = time((total + d + 720) % 720); if (t !== a && w.indexOf(t) < 0) w.push(t); });
    return Q(q, a, S(w).slice(0, 3), hint);
  }

  var MAP = { prek: [], grade2: [], grade3: [] };
  function skill(g, id, subject, name, std, gen) { MAP[g].push({ id: id, subject: subject, name: name, std: std, gen: gen }); }

  /* ---------------- Pre-K ---------------- */
  var TH = [
    ['🍎', 'apple'], ['🐻', 'bear'], ['🐱', 'cat'], ['🐶', 'dog'], ['🐘', 'elephant'], ['🐟', 'fish'],
    ['🍇', 'grapes'], ['🎩', 'hat'], ['🦁', 'lion'], ['🌙', 'moon'], ['🐙', 'octopus'], ['🐷', 'pig'],
    ['🐰', 'rabbit'], ['☀️', 'sun'], ['🐢', 'turtle'], ['🐸', 'frog'], ['🍌', 'banana'], ['🦷', 'tooth']
  ];
  var OBJ = [['🍎', 'apples'], ['⭐', 'stars'], ['🐸', 'frogs'], ['🦋', 'butterflies'], ['🎈', 'balloons'], ['🍪', 'cookies']];
  function first(t) { return t[1][0].toUpperCase(); }
  function pick3(arr, a, n) {
    var out = [];
    S(arr).forEach(function (x) { if (x !== a && out.indexOf(x) < 0 && out.length < (n || 2)) out.push(x); });
    return out;
  }
  function pic(t) { return t[0] + '\n' + t[1]; }
  function picQ(q, ans, wrong, hint, say) {
    function f(x) { return Array.isArray(x) ? pic(x) : x; }
    var a = f(ans), w = wrong.map(f), spoken = {};
    [ans].concat(wrong).forEach(function (x) { if (Array.isArray(x)) spoken[f(x)] = x[1]; });
    return Q(q, a, w, hint, { say: say || q, spoken: spoken });
  }
  function numChoice(n, emoji) { return n + '\n' + (n <= 10 ? rep(emoji || '⭐', n) : rep('⭐', 10) + ' ⭐'.repeat(0) + '\n' + rep('⭐', n - 10)); }
  function numPic(q, n, range, hint, say) {
    var w = [], deltas = S([1, -1, 2, -2, 3, -3]);
    deltas.forEach(function (d) { var v = n + d; if (v >= 1 && v <= range && w.indexOf(v) < 0 && w.length < 2) w.push(v); });
    var spoken = {}; [n].concat(w).forEach(function (v) { spoken[numChoice(v)] = String(v); });
    return Q(q, numChoice(n), w.map(function (v) { return numChoice(v); }), hint, { say: say || q, spoken: spoken });
  }

  skill('prek', 'p_letters', 'Reading', 'Letter names', 'RF.K.1d', function (l) {
    var pool = TH.slice(0, l === 1 ? 6 : l === 2 ? 12 : TH.length);
    var unique = []; pool.forEach(function (t) { if (!unique.some(function (u) { return first(u) === first(t); })) unique.push(t); });
    var t = P(unique), others = [];
    S(unique).forEach(function (u) { if (first(u) !== first(t) && others.length < 2 && !others.some(function (o) { return first(o) === first(u); })) others.push(u); });
    function f(x) { var c = first(x); return (l === 1 ? c : c + ' ' + c.toLowerCase()) + '\n' + x[0]; }
    var spoken = {}; [t].concat(others).forEach(function (x) { spoken[f(x)] = 'the letter ' + first(x); });
    if (l === 3) {
      // match a lowercase letter to its capital
      var cap = first(t), qs = 'Find the big letter ' + cap + '. The small letter is ' + cap.toLowerCase() + '.';
      return Q('🔤 ' + qs.split('.')[0] + '.\n' + cap.toLowerCase(), cap + '\n' + t[0], others.map(function (o) { return first(o) + '\n' + o[0]; }),
        'Big ' + cap + ' and small ' + cap.toLowerCase() + ' are the same letter. ' + cap + ' is for ' + t[1] + '!', 
        { say: qs + ' Find the big letter.', spoken: letterSpeech([t].concat(others)) });
    }
    return Q('🔤 Find the letter ' + first(t) + '.', f(t), others.map(f), 'This is ' + first(t) + '. ' + first(t) + ' is for ' + t[1] + '! ' + t[0], { say: 'Find the letter ' + first(t) + '.', spoken: spoken });
  });
  function letterSpeech(arr) { var o = {}; arr.forEach(function (x) { o[first(x) + '\n' + x[0]] = 'the letter ' + first(x); }); return o; }

  skill('prek', 'p_sounds', 'Reading', 'Beginning sounds', 'RF.K.2d', function (l) {
    var t = P(TH), c = first(t), others = [];
    S(TH).forEach(function (u) {
      if (others.length < 2 && first(u) !== c && !others.some(function (o) { return first(o) === first(u); })) others.push(u);
    });
    // avoid sound collisions (C/K etc. are not in this list); exclude tooth/turtle only share initials
    if (l === 1 || Math.random() < 0.5) {
      return picQ('👂 Which picture starts with the same sound as ' + c + '?', t, others,
        t[1][0].toUpperCase() + t[1].slice(1) + ' starts with ' + c + '. ' + t[0], 'Which picture starts with the sound of the letter ' + c + '?');
    }
    var pair = { '🐘': ['🥚', 'egg'], '🍌': ['🐻', 'bear'], '🐻': ['🍌', 'banana'], '🐢': ['🦷', 'tooth'], '🦷': ['🐢', 'turtle'] };
    if (pair[t[0]]) {
      return picQ(t[0] + ' Which picture starts like ' + t[1] + '?', pair[t[0]], others,
        t[1] + ' and ' + pair[t[0]][1] + ' both start with ' + c + '.', 'Which picture starts like ' + t[1] + '?');
    }
    var f = function (x) { return first(x) + '\n' + (x === t ? '👆' : '👇'); };
    // choose the starting letter; use large letter choices paired with a neutral picture marker
    var spoken = {};
    var mk = function (x) { return first(x) + '\n🔤'; };
    [t].concat(others).forEach(function (x) { spoken[mk(x)] = 'the letter ' + first(x); });
    return Q(t[0] + '\nWhat sound does ' + t[1] + ' start with?', mk(t), others.map(mk),
      t[1] + ' starts with ' + c + '.', 'What sound does ' + t[1] + ' start with?');
  });

  var RHYME = [
    [['🐱', 'cat'], ['🎩', 'hat']], [['🐶', 'dog'], ['🐸', 'frog']], [['☀️', 'sun'], ['🏃', 'run']],
    [['⭐', 'star'], ['🚗', 'car']], [['🐻', 'bear'], ['🍐', 'pear']], [['🐭', 'mouse'], ['🏠', 'house']],
    [['🐟', 'fish'], ['🍽️', 'dish']], [['🐝', 'bee'], ['🌳', 'tree']], [['🐐', 'goat'], ['⛵', 'boat']],
    [['🍰', 'cake'], ['🐍', 'snake']], [['🦊', 'fox'], ['📦', 'box']], [['🐷', 'pig'], ['🌳', 'twig']]
  ];
  RHYME.pop();
  skill('prek', 'p_rhyme', 'Reading', 'Rhyming', 'RF.K.2a', function (l) {
    var i = R(0, RHYME.length - 1), pair = S(RHYME[i]), a = pair[0], b = pair[1];
    var others = S(RHYME.filter(function (_, j) { return j !== i; })).slice(0, 2).map(function (p) { return P(p); });
    // avoid accidental rhymes between other pairs: star/car etc. are contained within pairs
    return picQ(a[0] + '\nWhat rhymes with ' + a[1] + '?', b, others,
      a[1] + ' and ' + b[1] + ' rhyme. They end with the same sound!', 'What rhymes with ' + a[1] + '?');
  });

  skill('prek', 'p_count', 'Math', 'Counting to 20', 'K.CC.4–5', function (l) {
    var o = P(OBJ), n = l === 1 ? R(1, 5) : l === 2 ? R(5, 10) : R(11, 20);
    var shown = [];
    for (var i = 0; i < n; i++) shown.push(o[0]);
    var groups = []; for (var j = 0; j < shown.length; j += 5) groups.push(shown.slice(j, j + 5).join(''));
    return numPic(groups.join(' ') + '\nHow many ' + o[1] + '?', n, l === 1 ? 6 : l === 2 ? 12 : 20,
      'Count each one with your finger. There ' + (n === 1 ? 'is ' : 'are ') + n + '!', 'How many ' + o[1] + ' can you count?');
  });

  skill('prek', 'p_num', 'Math', 'Recognizing numbers', 'K.CC.3', function (l) {
    var max = l === 1 ? 5 : l === 2 ? 10 : 20, n = R(1, max);
    var names = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
    return numPic('🔢 Find the number ' + names[n] + '.', n, max,
      'This is ' + n + '. Count the stars to check!', 'Find the number ' + names[n] + '.');
  });

  skill('prek', 'p_compare', 'Math', 'More and less', 'K.CC.6–7', function (l) {
    var o = P(OBJ), max = l === 1 ? 5 : l === 2 ? 8 : 10;
    var count = l === 1 ? 2 : 3, nums = S(Array.from({ length: max }, function (_, i) { return i + 1; })).slice(0, count);
    if (l === 1 && Math.abs(nums[0] - nums[1]) < 2) nums = [1, 4];
    var more = l === 1 ? true : Math.random() < 0.5;
    var ans = more ? Math.max.apply(null, nums) : Math.min.apply(null, nums);
    var f = function (n) { return rep(o[0], n); };
    var spoken = {}; nums.forEach(function (n) { spoken[f(n)] = n + ' ' + (n === 1 ? o[1].replace(/s$/, '') : o[1]); });
    // singular wording is corrected below for irregular plurals when spoken; use a neutral phrase
    nums.forEach(function (n) { spoken[f(n)] = 'a group of ' + n; });
    var word = more ? 'more' : 'fewer';
    return Q('Which group has ' + word + '?', f(ans), nums.filter(function (n) { return n !== ans; }).map(f),
      'Count each group. ' + ans + ' is the ' + (more ? 'most' : 'least') + '.',
      { say: 'Which group has ' + (more ? 'the most' : 'the fewest') + ' ' + o[1] + '?', spoken: spoken });
  });

  var SHAPES = [['🔵', 'circle'], ['🟥', 'square'], ['🔺', 'triangle'], ['⭐', 'star'], ['❤️', 'heart'], ['🌙', 'crescent moon']];
  skill('prek', 'p_shapes', 'Math', 'Shapes', 'K.G.1–2', function (l) {
    var pool = SHAPES.slice(0, l === 1 ? 3 : l === 2 ? 5 : 6), t = P(pool);
    var answers = pool.map(function (s) { return s; });
    var others = S(answers.filter(function (s) { return s !== t; })).slice(0, 2);
    return picQ('Which one is a ' + t[1] + '?', t, others, 'This is a ' + t[1] + '. ' + t[0], 'Which one is a ' + t[1] + '?');
  });

  var COLORS = [['❤️', 'red'], ['💙', 'blue'], ['💚', 'green'], ['💛', 'yellow'], ['💜', 'purple'], ['🧡', 'orange'], ['🖤', 'black'], ['🤍', 'white']];
  skill('prek', 'p_colors', 'Math', 'Colors', 'Pre-K Math: attributes', function (l) {
    var pool = COLORS.slice(0, l === 1 ? 4 : l === 2 ? 6 : 8), c = P(pool);
    var others = S(pool.filter(function (x) { return x !== c; })).slice(0, 2);
    var known = [
      [['🍌', 'banana'], COLORS[3]], [['🐸', 'grass'], null]
    ];
    var real = [
      ['🍌', 'a banana', COLORS[3]], ['🍓', 'a strawberry', COLORS[0]], ['🌿', 'grass', COLORS[1]], 
    ];
    real = [['🍌', 'a banana', COLORS[3]], ['🍓', 'a strawberry', COLORS[0]], ['🌿', 'grass', COLORS[2]], ['🥕', 'a carrot', COLORS[5]]];
    if (l === 3 && Math.random() < .5) {
      var r = P(real); c = r[2]; others = S(pool.filter(function (x) { return x !== c; })).slice(0, 2);
      return picQ(r[0] + '\nWhat color is ' + r[1] + '?', c, others, 'The color of ' + r[1] + ' is ' + c[1] + '. ' + c[0], 'What color is ' + r[1] + '?');
    }
    return picQ('Which heart is ' + c[1] + '?', c, others, 'This heart is ' + c[1] + '. ' + c[0], 'Which heart is ' + c[1] + '?');
  });

  skill('prek', 'p_pattern', 'Math', 'Simple patterns', 'Pre-K Math: patterns', function (l) {
    var base = [['🔴','red circle'],['🔵','blue circle'],['🟡','yellow circle'],['💚','green heart'],['⭐','star'],['🐶','dog'],['🐱','cat']];
    var pats = l === 1 ? [[0,1]] : l === 2 ? [[0,1],[0,0,1],[0,1,1]] : [[0,1,2],[0,0,1],[0,1,2,2]];
    var pat = P(pats), items = S(base).slice(0, 3), len = pat.length * 2 + R(0, pat.length - 1);
    var show = []; for (var i = 0; i < len; i++) show.push(items[pat[i % pat.length]][0]);
    var next = items[pat[len % pat.length]];
    var others = S(base.filter(function (b) { return b !== next; })).slice(0, 1);
    var inPat = items.filter(function (b) { return b !== next; });
    var w1 = inPat[0], w2 = others[0];
    if (l > 1) w2 = inPat[1] || others[0];
    return picQ(show.join(' ') + '  ❓\nWhat comes next?', next, [w1, w2],
      'The pattern repeats. Next comes the ' + next[1] + '. ' + next[0], 'Look at the pattern. What comes next?');
  });

  skill('prek', 'p_words', 'Reading', 'Pictures and words', 'RF.K.1c / K.L.1', function (l) {
    var pool = TH.slice(0, l === 1 ? 6 : TH.length), t = P(pool);
    var others = S(pool.filter(function (x) { return x !== t; })).slice(0, 2);
    if (l === 1) {
      return picQ('👂 Which picture is the ' + t[1] + '?', t, others, 'Here is the ' + t[1] + '! ' + t[0], 'Which picture is the ' + t[1] + '?');
    }
    // The word itself is the answer; choices get a letter-picture card without revealing which word matches.
    var spoken = {};
    [t].concat(others).forEach(function (x) { spoken[x[1]] = x[1]; });
    return Q(t[0] + '\nWhich word names this picture?', t[1], others.map(function (x) { return x[1]; }),
      'This is ' + (t[1] === 'apple' || t[1] === 'elephant' || t[1] === 'octopus' ? 'an ' : 'a ') + t[1] + '. The word is ' + t[1] + '.',
      { say: 'Which word names this picture? Look at the ' + t[1] + '.', spoken: spoken });
  });

  /* ---------------- Grade 2 ---------------- */
  function addHint(a, b) {
    var tens = b - b % 10, ones = b % 10;
    if (tens && ones) return a + ' + ' + b + ' = ' + (a + b) + '. Add ' + tens + ' to get ' + (a + tens) + ', then add ' + ones + '.';
    return a + ' + ' + b + ' = ' + (a + b) + '. Add the ones, then the tens, and regroup 10 ones as 1 ten.';
  }
  function subHint(a, b) {
    return a + ' − ' + b + ' = ' + (a - b) + '. Check by adding: ' + (a - b) + ' + ' + b + ' = ' + a + '.';
  }
  skill('grade2', 'g2_addsub', 'Math', 'Adding and subtracting within 100', '2.NBT.5', function (l) {
    var add = Math.random() < .5, a, b;
    if (add) {
      if (l === 1) { a = R(1, 6) * 10 + R(0, 5); b = R(1, 3) * 10 + R(0, 4); }
      else { a = R(1, 5) * 10 + R(5, 9); b = l === 2 ? R(11 - a % 10, 9) : R(1, 3) * 10 + R(10 - a % 10, 9); }
      return N('🧮 What is ' + a + ' + ' + b + '?', a + b, addHint(a, b));
    }
    if (l === 1) { a = R(4, 9) * 10 + R(4, 9); b = R(1, 3) * 10 + R(0, a % 10); }
    else { a = R(3, 9) * 10 + R(0, 4); b = (l === 2 ? 0 : R(1, Math.floor(a / 10) - 1)) * 10 + R(a % 10 + 1, 9); }
    return N('🧮 What is ' + a + ' − ' + b + '?', a - b, subHint(a, b));
  });

  skill('grade2', 'g2_place', 'Math', 'Place value to 1000', '2.NBT.1–3', function (l) {
    var h = R(1, 9), t = R(1, 9), o = R(1, 9), n = h * 100 + t * 10 + o;
    if (l === 1) {
      var places = [['hundreds', h, 100], ['tens', t, 10], ['ones', o, 1]], p = P(places);
      var vals = [h * 100, t * 10, o].filter(function (v) { return v !== p[1] * p[2]; });
      var wrong = vals.concat([p[1] * p[2] * 10, p[1] * p[2] + 100]);
      return Q('🔢 In ' + n + ', what is the value of the digit ' + p[1] + ' in the ' + p[0] + ' place?', p[1] * p[2], wrong,
        n + ' = ' + h * 100 + ' + ' + t * 10 + ' + ' + o + '. The ' + p[0] + ' digit is worth ' + (p[1] * p[2]) + '.');
    }
    if (l === 2) {
      return Q('🔢 Which number is ' + h * 100 + ' + ' + t * 10 + ' + ' + o + '?', n, [h * 100 + o * 10 + t, t * 100 + h * 10 + o, o * 100 + t * 10 + h, n + 100],
        h + ' hundreds, ' + t + ' tens, and ' + o + ' ones make ' + n + '.');
    }
    var other = n + P([-100, 100, -10, 10, -1, 1]); if (other < 100) other = n + 100; if (other > 999) other = n - 100;
    var big = Math.max(n, other);
    return Q('🔢 Which number is greater: ' + n + ' or ' + other + '?', big, [Math.min(n, other), 'They are equal'],
      'Compare hundreds first, then tens, then ones. ' + big + ' is greater.');
  });

  skill('grade2', 'g2_skip', 'Math', 'Skip counting', '2.NBT.2 / 2.NBT.8', function (l) {
    var step = l === 1 ? 10 : l === 2 ? P([5, 10]) : P([5, 10, 100]);
    var start = step === 100 ? R(0, 5) * 100 : R(0, 10) * step;
    var seq = [start, start + step, start + 2 * step, start + 3 * step], ans = start + 4 * step;
    return N('🔢 Count by ' + step + 's: ' + seq.join(', ') + ', ___', ans,
      'Each number goes up by ' + step + '. ' + seq[3] + ' + ' + step + ' = ' + ans + '.', '', step);
  });

  skill('grade2', 'g2_time', 'Math', 'Telling time to 5 minutes', '2.MD.7', function (l) {
    var h = R(1, 11), m = l === 1 ? P([0, 30]) : l === 2 ? P([0, 15, 30, 45, 10, 20]) : R(0, 11) * 5;
    var total = h * 60 + m;
    var desc = '🕒 The short hand is ' + (m === 0 ? 'on ' + h : 'between ' + h + ' and ' + (h + 1)) + '. The long hand points to ' + (m === 0 ? 12 : m / 5) + '.\nWhat time is it?';
    return timeQ(desc, total, 'The short hand shows the hour, ' + h + '. Count by 5s to the long hand: ' + m + ' minutes. It is ' + time(total) + '.');
  });

  skill('grade2', 'g2_money', 'Math', 'Coins and money', '2.MD.8', function (l) {
    var coins, parts = [], total = 0;
    if (l === 1) coins = { dimes: 0, quarters: 0, nickels: R(0, 2), pennies: R(1, 4) };
    else if (l === 2) coins = { quarters: 0, dimes: R(1, 3), nickels: R(0, 2), pennies: R(0, 3) };
    else coins = { quarters: R(1, 2), dimes: R(0, 2), nickels: R(0, 2), pennies: R(1, 3) };
    if (coins.nickels === 0 && coins.pennies === 0 && coins.dimes === 0 && coins.quarters === 0) coins.pennies = 2;
    [[coins.quarters, 'quarter', 25], [coins.dimes, 'dime', 10], [coins.nickels, 'nickel', 5], [coins.pennies, 'penny', 1]].forEach(function (c) {
      if (c[0]) { parts.push(c[0] + ' ' + (c[0] === 1 ? c[1] : c[1] === 'penny' ? 'pennies' : c[1] + 's')); total += c[0] * c[2]; }
    });
    return N('🪙 How much money is ' + parts.join(', ') + '?', total,
      'Quarter = 25¢, dime = 10¢, nickel = 5¢, penny = 1¢. Count the biggest coins first to get ' + total + '¢.', '¢');
  });

  var KIDS = ['Mia', 'Leo', 'Ana', 'Sam', 'Zoe', 'Ben'];
  skill('grade2', 'g2_word', 'Math', 'Word problems', '2.OA.1', function (l) {
    var k = P(KIDS), a, b, add = Math.random() < .5;
    if (l === 1) { a = R(5, 20); b = R(2, 10); }
    else if (l === 2) { a = R(20, 50); b = R(10, 30); }
    else { a = R(40, 70); b = R(15, 29); }
    if (add) return N(k + ' has ' + a + ' shells and finds ' + b + ' more. How many shells does ' + k + ' have now?', a + b, addHint(a, b));
    return N(k + ' had ' + a + ' apples and gave away ' + b + '. How many apples are left?', a - b, subHint(a, b));
  });

  skill('grade2', 'g2_evenodd', 'Math', 'Even and odd numbers', '2.OA.3', function (l) {
    var n = l === 1 ? R(1, 20) : l === 2 ? R(21, 50) : R(51, 100);
    if (l === 3 && Math.random() < .5) {
      var want = Math.random() < .5 ? 0 : 1;
      if (n % 2 !== want) n = n === 100 ? 99 : n + 1;
      var wrong = []; while (wrong.length < 3) { var v = R(21, 99); if (v % 2 !== want && wrong.indexOf(v) < 0) wrong.push(v); }
      return Q('🔢 Which number is ' + (want === 0 ? 'even' : 'odd') + '?', n, wrong,
        n + ' ends in ' + (n % 10) + '. Even numbers end in 0, 2, 4, 6, or 8.');
    }
    return Q('🔢 Is ' + n + ' even or odd?', n % 2 === 0 ? 'Even' : 'Odd', [n % 2 === 0 ? 'Odd' : 'Even'],
      n + ' ends in ' + (n % 10) + '. Even numbers end in 0, 2, 4, 6, or 8, so ' + n + ' is ' + (n % 2 === 0 ? 'even' : 'odd') + '.');
  });

  var SHORT = [
    ['short a', 'cat', ['cake','car','cake']], 
  ];
  var PH = [
    [
      ['short a', ['cat','map','bag','hat']],
      ['short e', ['bed','hen','net','pen']],
      ['short i', ['pig','sit','lip','fish']],
      ['short o', ['hot','fox','log','top']],
      ['short u', ['sun','cup','bug','mud']]
    ],
    [
      ['long a', ['cake','rain','boat'.replace('boat','tail'),'game']],
      ['long e', ['tree','seed','bean','feet']],
      ['long i', ['kite','bike','nine','five']],
      ['long o', ['boat','goat','rope','home']],
      ['long u', ['blue','moon']]
    ],
    [
      ['sh', ['ship','fish','shop','shell']],
      ['ch', ['chin','lunch','chick','bench']],
      ['th', ['thumb','bath','thin','moth']],
      ['wh', ['whale','when','wheel','white']]
    ]
  ];
  // use only clear long-u words
  PH[1][4][1] = ['tube','cube','June'.toLowerCase()];
  skill('grade2', 'g2_phonics', 'Reading', 'Vowels and digraphs', 'RF.2.3', function (l) {
    var group = PH[l - 1], idx = R(0, group.length - 1);
    // long u is ambiguous; skip to another group occasionally by limiting choices
    if (l === 2 && idx === 4) idx = R(0, 3);
    var g = group[idx], a = P(g[1]), wrong = [];
    var otherIdx = S(group.map(function (_, i) { return i; }).filter(function (i) { return i !== idx && !(l === 2 && i === 4); }));
    otherIdx.slice(0, 3).forEach(function (i) { wrong.push(P(group[i][1])); });
    if (l === 3) return Q('🔤 Which word has the digraph "' + g[0] + '"?', a, wrong,
      '"' + a + '" has "' + g[0] + '". Two letters work together to make this sound.');
    return Q('🔤 Which word has the ' + g[0] + ' sound?', a, wrong,
      'Say "' + a + '" slowly. You can hear the ' + g[0] + ' sound.');
  });

  skill('grade2', 'g2_sight', 'Reading', 'Sight words', 'RF.2.3f', B([
    ['Fill in the blank: "I ___ to the park yesterday."','went','want|when|white','"Went" means you did go. I went to the park yesterday.',1],
    ['Fill in the blank: "The baby is ___ with her toys."','playing','play|played|plays','After "is", use the -ing word: is playing.',1],
    ['Fill in the blank: "We ___ swim in the lake. Yes, we are able to!"','can','come|cut|car','"Can" tells what someone is able to do.',1],
    ['Which word is spelled correctly?','friend','freind|frend|friand','Remember: fri-end. A friend likes you!',1],
    ['Which word is spelled correctly?','because','becaus|becose|becuase','Look at because: be-cause.',2],
    ['Fill in the blank: "___ going to the beach." (They are going.)','They’re','Their|There|Them','They’re means they are.',2],
    ['Fill in the blank: "I have two shoes. ___ shoes are red."','Both','Bought|Boat|But','Both means two things together.',2],
    ['Fill in the blank: "Please ___ the door. It is cold outside."','close','cloth|cloud|clock','Close the door to keep the cold air out.',1],
    ['Fill in the blank: "___ is your backpack? It is under the chair."','Where','Were|Wear|What','Where asks about a place.',2],
    ['Fill in the blank: "She ___ a letter to her grandma last night."','wrote','write|writes|writing','Last night already happened, so use wrote.',3],
    ['Which word is spelled correctly?','through','throu|threw|throug','Through means from one side to the other. Threw means you tossed something.',3],
    ['Fill in the blank: "I am tired, ___ I will go to bed early."','so','see|say|some','"So" connects a reason to what happens next.',3]
  ]));

  skill('grade2', 'g2_read', 'Reading', 'Short passage comprehension', 'RL.2.1 / RI.2.1', B([
    ['📖 Ben planted a seed in a pot. He gave it water every day. After a week, a tiny green sprout came up.\nWhat did Ben plant?','A seed','A rock|A toy|A feather','The first sentence says Ben planted a seed.',1],
    ['📖 The ducks swam in the pond. A loud dog barked. The ducks flapped their wings and flew away.\nWhy did the ducks fly away?','A dog barked','It started to rain|They were hungry|The pond was dry','The loud dog barked just before the ducks flew away.',1],
    ['📖 Liz packed her red lunch box with a sandwich and an apple. She ate with her friends at school.\nWhere did Liz eat lunch?','At school','At home|In a car|At the beach','The story says she ate with her friends at school.',1],
    ['📖 Ants live together in big groups. Worker ants carry food back to their nest. The queen ant lays eggs.\nWhat do worker ants do?','Carry food to the nest','Lay eggs|Build bird nests|Fly over trees','The passage says worker ants carry food back to their nest.',2],
    ['📖 Snow fell all night. In the morning, Omar put on his boots and got his sled out.\nWhat will Omar probably do?','Slide down a snowy hill','Go swimming|Pick summer berries|Plant a garden','Snow and a sled tell us Omar will probably go sledding.',2],
    ['📖 Whales live in the ocean, but they are not fish. Whales breathe air through a hole on top of their heads.\nHow do whales breathe air?','Through a hole on their heads','Through their tails|Like fish|Under the sand','The passage says whales breathe air through a hole on top of their heads.',2],
    ['📖 Ella lost her mitten on the way home. Her brother found it near the big tree and gave it back. Ella smiled and hugged him.\nHow did Ella feel at the end?','Happy','Angry|Scared|Bored','Ella smiled and hugged her brother, so she felt happy.',3],
    ['📖 First, Dad mixed flour and eggs. Next, he poured the mix into a pan. Last, the family ate warm pancakes.\nWhat did Dad do first?','Mixed flour and eggs','Poured the mix|Ate pancakes|Washed the pan','The first sentence tells what happened first.',3]
  ]));

  skill('grade2', 'g2_grammar', 'Reading', 'Nouns and verbs', 'L.2.1', function (l) {
    var rows = [
      ['The dog runs across the yard.','dog','runs'],
      ['Birds sing in the morning.','Birds','sing'],
      ['My sister paints a picture.','sister','paints'],
      ['The baby sleeps in a crib.','baby','sleeps'],
      ['Frogs jump near the pond.','Frogs','jump'],
      ['The children built a castle.','children','built'],
      ['A rabbit nibbled the grass.','rabbit','nibbled'],
      ['The farmer carried a basket.','farmer','carried']
    ];
    var r = P(rows.slice(0, l === 1 ? 4 : 8)), noun = Math.random() < .5;
    var a = noun ? r[1] : r[2], b = noun ? r[2] : r[1];
    return Q('✏️ Which word is a ' + (noun ? 'noun' : 'verb') + ' in this sentence?\n"' + r[0] + '"', a, [b],
      noun ? '"' + a + '" is a noun. A noun names a person, place, or thing.' : '"' + a + '" is a verb. A verb tells an action.');
  });

  skill('grade2', 'g2_contract', 'Reading', 'Contractions', 'L.2.2c', B([
    ['How do you shorten "do not"?',"don't","dont|do'nt|doesn't","Don't is do + not. The apostrophe takes the place of the missing o.",1],
    ['How do you shorten "I am"?',"I'm","Im|I'am|Im'","I'm is I + am. The apostrophe replaces the a.",1],
    ['How do you shorten "it is"?',"it's","its|it'is|its'","It's is it + is. The apostrophe replaces the i.",1],
    ['What do the words mean? "can\'t"',"cannot","can it|could not|can not't","Can't is short for cannot.",1],
    ['How do you shorten "we are"?',"we're","were|we'are|wer'e","We're is we + are. Were is a different word.",2],
    ['How do you shorten "she will"?',"she'll","shell|she'l|she'lll","She'll is she + will. The apostrophe replaces wi.",2],
    ['What do the words mean? "they\'ve"',"they have","they will|they were|they are","They've is short for they have.",2],
    ['How do you shorten "is not"?',"isn't","isnt|is'nt|in't","Isn't is is + not. The apostrophe replaces the o.",2],
    ['How do you shorten "will not"?',"won't","willn't|wont|won't't","Won't is the unusual contraction for will not.",3],
    ['What do the words mean? "let\'s"',"let us","let is|lets go|let his","Let's is short for let us.",3],
    ['How do you shorten "you have"?',"you've","youve|you'had|y'have","You've is you + have.",3],
    ['Fill in: "He ___ coming today because he is sick." (is not)',"isn't","isnt|in't|isn't't","Is + not = isn't.",3]
  ]));

  /* ---------------- Grade 3 ---------------- */
  function mulTrick(a, b) {
    var x = Math.min(a, b), y = Math.max(a, b), p = a * b;
    if (x === 7 && y === 8) return '7 × 8 = 56. Trick: 5, 6, 7, 8 → 56 = 7 × 8.';
    if (x === 0) return 'Any number times 0 is 0.';
    if (x === 1) return 'Any number times 1 stays the same: ' + a + ' × ' + b + ' = ' + p + '.';
    if (x === 2 || y === 2) return a + ' × ' + b + ' = ' + p + '. Times 2 means double.';
    if (x === 5 || y === 5 || x === 10 || y === 10) return a + ' × ' + b + ' = ' + p + '. Count by ' + x + 's.';
    if (x === 9 || y === 9) { var o = x === 9 ? y : x; return a + ' × ' + b + ' = ' + p + '. Trick: 10 × ' + o + ' = ' + 10 * o + ', then take away ' + o + '.'; }
    return a + ' × ' + b + ' = ' + p + '. Split it: ' + a + ' × ' + (b - 1) + ' = ' + a * (b - 1) + ', plus ' + a + ' more = ' + p + '.';
  }
  function factors(l) {
    if (l === 1) return [P([2, 3, 5, 10]), R(1, 10)];
    if (l === 2) return [P([3, 4, 5, 6]), R(2, 10)];
    return [R(6, 10), R(6, 10)];
  }
  skill('grade3', 'g3_mul', 'Math', 'Multiplication facts', '3.OA.7', function (l) {
    var f = factors(l), a = f[0], b = f[1], p = a * b;
    return Q('✖️ What is ' + a + ' × ' + b + '?', p, S([p + a, p - b > 0 ? p - b : p + 1, p + b, a + b, p + 2]), mulTrick(a, b));
  });
  skill('grade3', 'g3_div', 'Math', 'Division facts', '3.OA.2–7', function (l) {
    var f = factors(l), a = f[0], b = f[1], p = a * b;
    return N('➗ What is ' + p + ' ÷ ' + a + '?', b, p + ' ÷ ' + a + ' = ' + b + ', because ' + a + ' × ' + b + ' = ' + p + '.');
  });
  skill('grade3', 'g3_addsub', 'Math', 'Adding and subtracting within 1000', '3.NBT.2', function (l) {
    var add = Math.random() < .5, a, b;
    if (add) {
      if (l === 1) { a = R(1, 4) * 100 + R(0, 4) * 10 + R(0, 4); b = R(1, 4) * 100 + R(0, 4) * 10 + R(0, 5); }
      else if (l === 2) { a = R(100, 450); b = R(100, 549); }
      else { a = R(350, 699); b = R(200, 1000 - a); }
      return N('🧮 What is ' + a + ' + ' + b + '?', a + b, a + ' + ' + b + ' = ' + (a + b) + '. Add ones, then tens, then hundreds. Remember to regroup.');
    }
    if (l === 1) { a = R(5, 9) * 100 + R(5, 9) * 10 + R(5, 9); b = R(1, 4) * 100 + R(0, 4) * 10 + R(0, 4); }
    else { a = R(300, 999); b = R(100, a - 50); }
    return Q('🧮 What is ' + a + ' − ' + b + '?', a - b, [a - b + 10, a - b - 10 >= 0 ? a - b - 10 : a - b + 20, a - b + 100, a - b + 1], subHint(a, b));
  });

  skill('grade3', 'g3_frac', 'Math', 'Fractions', '3.NF.1–3', function (l) {
    var d = l === 1 ? P([2, 3, 4]) : l === 2 ? P([3, 4, 6, 8]) : P([3, 4, 6, 8]);
    var kind = l === 1 ? R(0, 1) : R(0, 2);
    if (kind === 0) {
      var filled = l === 1 ? 1 : R(1, d - 1), bar = '';
      for (var i = 0; i < d; i++) bar += i < filled ? '🟧' : '⬜';
      var ans = filled + '/' + d;
      return Q('What fraction of the bar is orange?\n' + bar, ans,
        [filled + '/' + (d + 1), (d - filled) + '/' + d, '1/' + (d === 2 ? 4 : d + 2), filled + '/' + (d + 2), '2/' + (d + 3)].filter(function (w) { return Number(w.split('/')[0]) / Number(w.split('/')[1]) !== filled / d; }),
        filled + ' out of ' + d + ' equal parts are orange: ' + ans + '.');
    }
    if (kind === 1) {
      var k = R(1, d - 1), line = '0 ';
      for (var j = 1; j < d; j++) line += '—' + (j === k ? '📍' : '|') + ' ';
      line += '— 1';
      return Q('What fraction is marked on the number line?\n' + line, k + '/' + d,
        [k + '/' + (d + 1), (k + 1) + '/' + d === d + '/' + d ? '1/' + (d + 2) : (k + 1) + '/' + d, (k === 1 ? 2 : k - 1) + '/' + d, k + '/' + (d + 2)].filter(function (w) { return Number(w.split('/')[0]) / Number(w.split('/')[1]) !== k / d; }),
        'There are ' + d + ' equal steps from 0 to 1. The marker is at step ' + k + ': ' + k + '/' + d + '.');
    }
    if (l === 3 && Math.random() < .5) {
      var x = R(1, d - 2), y = R(x + 1, d - 1);
      return Q('Which fraction is greater?', y + '/' + d, [x + '/' + d, 'They are equal'],
        'Both fractions have ' + d + ' equal parts. ' + y + ' parts is more than ' + x + ' parts.');
    }
    var ds = S(l === 1 ? [2, 3, 4] : [2, 3, 4, 6, 8]).slice(0, 2), small = Math.min(ds[0], ds[1]), big = Math.max(ds[0], ds[1]);
    return Q('Which fraction is greater: 1/' + ds[0] + ' or 1/' + ds[1] + '?', '1/' + small, ['1/' + big, 'They are equal'],
      'When a whole is split into fewer parts, each part is bigger. 1/' + small + ' > 1/' + big + '.');
  });

  skill('grade3', 'g3_area', 'Math', 'Area and perimeter', '3.MD.5–8', function (l) {
    var w = l === 1 ? R(2, 5) : l === 2 ? R(3, 8) : R(4, 10);
    var h = l === 1 ? R(2, 4) : l === 2 ? R(2, 6) : R(3, 10);
    var area = w * h, per = 2 * (w + h);
    if (Math.random() < .5) {
      var ans = area, wrong = [per, w + h, area + w, area + 2].filter(function (v, i, arr) { return v !== area && arr.indexOf(v) === i; });
      return Q('▭ A rectangle is ' + w + ' cm long and ' + h + ' cm wide. What is its area?', area + ' square cm', wrong.map(function (v) { return v + ' square cm'; }),
        'Area = length × width = ' + w + ' × ' + h + ' = ' + area + ' square cm.');
    }
    var wp = [area, w + h, w + h + w, per + 2].filter(function (v, i, arr) { return v !== per && arr.indexOf(v) === i; });
    return Q('▭ A rectangle is ' + w + ' cm long and ' + h + ' cm wide. What is its perimeter?', per + ' cm', wp.map(function (v) { return v + ' cm'; }),
      'Add all four sides: ' + w + ' + ' + h + ' + ' + w + ' + ' + h + ' = ' + per + ' cm.');
  });

  skill('grade3', 'g3_round', 'Math', 'Rounding to 10 and 100', '3.NBT.1', function (l) {
    var to = l === 1 ? 10 : l === 2 ? P([10, 100]) : 100;
    var n = l === 1 ? R(11, 99) : R(101, 989);
    if (n % to === 0) n += 3;
    var ans = Math.floor(n / to + .5) * to;
    var low = Math.floor(n / to) * to, high = low + to;
    var digit = to === 10 ? n % 10 : Math.floor(n / 10) % 10;
    return Q('🔢 Round ' + n + ' to the nearest ' + to + '.', ans, [low, high, ans - to, ans + to, ans + (to === 100 ? 10 : 1)].filter(function (v) { return v !== ans && v >= 0; }),
      'Look at the ' + (to === 10 ? 'ones' : 'tens') + ' digit: ' + digit + '. ' + (digit >= 5 ? '5 or more rounds up.' : '4 or less rounds down.') + ' So ' + n + ' → ' + ans + '.');
  });

  skill('grade3', 'g3_time', 'Math', 'Time and elapsed time', '3.MD.1', function (l) {
    var h = R(1, 9), m = l === 1 ? R(0, 11) * 5 : R(0, 59);
    if (Math.random() < .4) {
      var fives = Math.floor(m / 5), extra = m % 5;
      return timeQ('🕒 The hour hand is ' + (m === 0 ? 'on ' + h : 'between ' + h + ' and ' + (h + 1)) + '. The minute hand is at ' + (m === 0 ? '12' : extra === 0 ? String(fives) : (extra + ' minute mark' + (extra === 1 ? '' : 's') + ' past ' + (fives === 0 ? 12 : fives))) + '.\nWhat time is it?', h * 60 + m,
        'Each number on the clock is 5 minutes. The time is ' + time(h * 60 + m) + '.');
    }
    var add = l === 1 ? P([15, 20, 30]) : l === 2 ? P([25, 35, 40, 45]) : R(16, 85);
    var start = h * 60 + m, end = start + add;
    if (l === 3 && Math.random() < .5) {
      return N('🕒 A game started at ' + time(start) + ' and ended at ' + time(end) + '. How many minutes did it last?', add,
        'Count on from ' + time(start) + ' to ' + time(end) + ': ' + add + ' minutes.', ' minutes', 5);
    }
    return timeQ('🕒 It is ' + time(start) + '. What time will it be in ' + add + ' minutes?', end,
      'Start at ' + time(start) + ' and count forward ' + add + ' minutes to reach ' + time(end) + '.');
  });

  skill('grade3', 'g3_word', 'Math', 'Two-step word problems', '3.OA.8', function (l) {
    var k = P(KIDS);
    if (l === 1) {
      var a = R(2, 5), b = R(2, 5), c = R(1, 5);
      return N(k + ' has ' + a + ' bags with ' + b + ' marbles in each bag. ' + k + ' gets ' + c + ' more marbles. How many marbles now?', a * b + c,
        'First multiply: ' + a + ' × ' + b + ' = ' + a * b + '. Then add ' + c + ': ' + (a * b + c) + '.');
    }
    if (l === 2) {
      var d = R(3, 6), e = R(4, 8), f = R(2, d * 2);
      return N('A farm has ' + d + ' rows of ' + e + ' pumpkins. The farmer sells ' + f + ' pumpkins. How many are left?', d * e - f,
        'First multiply: ' + d + ' × ' + e + ' = ' + d * e + '. Then subtract ' + f + ': ' + (d * e - f) + '.');
    }
    var people = R(3, 6), each = R(3, 8), start = R(5, 20), total = people * each;
    // give some away so the remaining amount divides evenly
    return N(k + ' had ' + (total + start) + ' stickers and kept ' + start + '. The rest were shared equally by ' + people + ' friends. How many stickers did each friend get?', each,
      'First subtract: ' + (total + start) + ' − ' + start + ' = ' + total + '. Then divide: ' + total + ' ÷ ' + people + ' = ' + each + '.');
  });

  skill('grade3', 'g3_read', 'Reading', 'Passage comprehension', 'RL.3.1–2 / RI.3.1–2', B([
    ['📖 Bees carry pollen from flower to flower. This helps plants grow fruits and seeds. Bees also make honey from nectar.\nWhat is the main idea?','Bees help plants and make honey','All flowers are yellow|Honey is sold in stores|Bees cannot fly far','The main idea covers the whole passage: bees help plants and make honey.',1],
    ['📖 Maya forgot her umbrella. She looked at the dark clouds and ran to the school bus. Soon, rain poured down.\nWhy did Maya run?','She wanted to get to the bus before the rain','She was late for a party|She wanted to play in the rain|She lost her lunch','Dark clouds and running to the bus suggest Maya hurried to avoid the rain.',2],
    ['📖 The Chesapeake Bay is an estuary, where fresh water from rivers mixes with salty ocean water. Blue crabs and oysters live there.\nWhat is an estuary?','Where fresh water and salt water mix','A dry desert|A deep mountain lake|A kind of crab','The passage defines an estuary as a place where fresh and salty water mix.',1],
    ['📖 Jamal practiced the piano every day for a month. On the night of the show, his hands shook. Then he played every note just right.\nHow did Jamal likely feel before playing?','Nervous','Sleepy|Angry|Hungry','Shaking hands are a clue that Jamal was nervous.',2],
    ['📖 Sea otters wrap themselves in kelp while they sleep. The kelp keeps them from floating away with the current.\nWhy do sea otters use kelp?','To stay in one place','To hide food|To build a nest on land|To catch the wind','The second sentence gives the detail: kelp keeps otters from floating away.',1],
    ['📖 Recycling saves materials. Old cans can become new cans, and used paper can become new paper. Using less trash also saves space in landfills.\nWhat is the main idea?','Recycling is helpful','Cans are heavier than paper|Landfills are fun places|Paper cannot be reused','All the sentences explain ways recycling helps.',1],
    ['📖 Nora put on a coat, grabbed two scarves, and told her brother to wear gloves. They opened the door together.\nWhat season is it most likely?','Winter','Summer|Spring|Late spring','A coat, scarves, and gloves are clues that the weather is cold, like winter.',2],
    ['📖 The library stayed open late on Friday. Families came to hear stories, make paper rockets, and choose books to take home.\nWhich title fits best?','A Fun Evening at the Library','How to Build a Real Rocket|Closing the Library Forever|Friday Sports Games','The best title matches the whole passage about a fun evening at the library.',3],
    ['📖 Desert plants often have thick stems or small leaves. Thick stems store water, and small leaves lose less water to the hot air.\nWhat can you infer about desert plants?','They have ways to save water','They need snow every day|They grow only in rivers|They are all flowers','Both features help desert plants keep water in a dry place.',3],
    ['📖 Leo planted tomatoes beside his house. He watered them and pulled weeds. His neighbor gave him some bean seeds, so he planted those too. By July, both plants were tall.\nWhat did Leo plant first?','Tomatoes','Beans|Sunflowers|Weeds','The first sentence says Leo planted tomatoes. He planted beans later.',3]
  ]));

  skill('grade3', 'g3_vocab', 'Reading', 'Vocabulary in context', 'L.3.4a / RL.3.4', B([
    ['The soup was scalding, so I waited for it to cool.\nWhat does "scalding" mean?','Very hot','Very cold|Sweet|Salty','Waiting for the soup to cool shows it was very hot.',1],
    ['The tiny kitten could fit in my hand.\nWhat does "tiny" mean?','Very small','Very loud|Very fast|Very old','Fitting in a hand shows the kitten was very small.',1],
    ['After the long hike, we were exhausted and fell asleep.\nWhat does "exhausted" mean?','Very tired','Very hungry|Very happy|Very loud','Falling asleep after a long hike shows they were very tired.',1],
    ['The trail was narrow; only one person could walk on it at a time.\nWhat does "narrow" mean?','Not wide','Very muddy|Straight up|Covered in snow','Only one person fitting at a time means the trail was not wide.',2],
    ['I kept the fragile vase on a high shelf so it would not break.\nWhat does "fragile" mean?','Easy to break','Very heavy|Brightly colored|Brand new','The vase is kept safe so it will not break, so fragile means easy to break.',2],
    ['The ancient bones were thousands of years old.\nWhat does "ancient" mean?','Very old','Very small|Very sharp|Very wet','Thousands of years old means very old.',1],
    ['We had to abandon the picnic when the storm came, so we packed up and left.\nWhat does "abandon" mean?','Leave behind','Start|Enjoy|Clean','They packed up and left, so abandon means leave behind.',2],
    ['The rabbit was so swift that the dog could not catch it.\nWhat does "swift" mean?','Fast','Slow|Tiny|Sleepy','The dog could not catch the rabbit because it was fast.',2],
    ['Dad gave me a brief answer and quickly went back to work.\nWhat does "brief" mean?','Short','Confusing|Loud|Rude','He quickly went back to work, so his answer was short.',3],
    ['The two sisters rarely argue; they almost always agree.\nWhat does "rarely" mean?','Not often','Every day|Loudly|Suddenly','They almost always agree, so they argue not often.',3]
  ]));

  skill('grade3', 'g3_affix', 'Reading', 'Prefixes and suffixes', 'L.3.4b', B([
    ['What does "unhappy" mean?','Not happy','Very happy|Happy again|Happier','The prefix un- means not.',1],
    ['What does "reread" mean?','Read again','Read before|Not read|Read slowly','The prefix re- means again.',1],
    ['What does "helpful" mean?','Full of help','Without help|Before help|Helping again','The suffix -ful means full of.',1],
    ['What does "careless" mean?','Without care','Full of care|Very careful|Caring again','The suffix -less means without.',2],
    ['What does "preheat" mean?','Heat before','Heat after|Not heat|Heat twice','The prefix pre- means before.',2],
    ['What does "kindness" mean?','Being kind','Not kind|Less kind|Kind again','The suffix -ness turns kind into a noun meaning being kind.',2],
    ['Which word has a suffix?','jumped','jump|replay|unpack','In jumped, -ed is a suffix added to the end.',2],
    ['What does "disagree" mean?','Not agree','Agree again|Agree before|Agree completely','The prefix dis- means not or opposite.',3],
    ['What does "slowly" tell?','In a slow way','Not slow|Before slow|The slowest','The suffix -ly can tell how an action is done.',2],
    ['What does "impossible" mean?','Not possible','Very possible|Possible again|Partly possible','The prefix im- means not.',3],
    ['Which word has both a prefix and a suffix?','unlocked','lock|locks|unlock','Unlocked has the prefix un- and the suffix -ed.',3]
  ]));

  skill('grade3', 'g3_homo', 'Reading', 'Homophones', 'L.3.4', B([
    ['Fill in: "I can ___ the ocean from here."','see','sea|cee|saw','See means look at. Sea means the ocean.',1],
    ['Fill in: "The dog wagged ___ tail."','its','it\u2019s|its\u2019|it','Its shows belonging. It\u2019s means it is.',3],
    ['Fill in: "Please put ___ books over there."','your','you\u2019re|yore|yours\u2019','Your means belonging to you. You\u2019re means you are.',1],
    ['Fill in: "I ate ___ apples for lunch."','two','too|to','Two means the number 2.',1],
    ['Fill in: "Can you ___ the loud thunder?"','hear','here|hair|her','Hear means listen. Here means this place.',1],
    ['Fill in: "I will ___ a story tonight."','write','right|rite|wright','Write means put words on paper. Right can mean correct.',2],
    ['Fill in: "We waited a whole ___ for the snow to come."','week','weak|wick','Week is seven days. Weak means not strong.',2],
    ['Fill in: "Do you ___ the answer?"','know','no|now| snow'.trim(),'Know means to understand or have an answer. No is the opposite of yes.',1],
    ['Fill in: "Please ___ for me after school."','wait','weight|wate','Wait means stay until something happens. Weight is how heavy something is.',2],
    ['Fill in: "I need to ___ some bread at the store."','buy','by|bye','Buy means pay for something. By means next to.',2],
    ['Fill in: "The wind ___ the leaves across the yard."','blew','blue|blow','Blew is what the wind did. Blue is a color.',3],
    ['Fill in: "She wore a ___ of new shoes."','pair','pear|pare','A pair is two matching things. A pear is a fruit.',3],
    ['Fill in: "It took an ___ to finish the puzzle."','hour','our|are','Hour is 60 minutes. Our means belonging to us.',3],
    ['Fill in: "Which way is the ___ road to school?"','right','write|rye','Right can mean correct. Write means to write words.',2]
  ]));

  skill('grade3', 'g3_pos', 'Reading', 'Parts of speech', 'L.3.1a', B([
    ['What part of speech is "bright" in: "The bright sun rose."?','Adjective','Noun|Verb|Adverb','Bright describes the sun, so it is an adjective.',1],
    ['What part of speech is "quickly" in: "The fox ran quickly."?','Adverb','Noun|Adjective|Pronoun','Quickly tells how the fox ran, so it is an adverb.',2],
    ['What part of speech is "she" in: "She opened the window."?','Pronoun','Verb|Adjective|Noun','She takes the place of a name, so it is a pronoun.',1],
    ['What part of speech is "and" in: "I like apples and pears."?','Conjunction','Noun|Verb|Adjective','And joins two words, so it is a conjunction.',2],
    ['What part of speech is "under" in: "The cat hid under the bed."?','Preposition','Verb|Adverb|Pronoun','Under shows where the cat hid, so it is a preposition.',2],
    ['What part of speech is "teacher" in: "Our teacher read a book."?','Noun','Verb|Adjective|Adverb','Teacher names a person, so it is a noun.',1],
    ['What part of speech is "swam" in: "We swam in the lake."?','Verb','Noun|Adjective|Preposition','Swam is an action, so it is a verb.',1],
    ['What part of speech is "softly" in: "The baby cried softly."?','Adverb','Adjective|Noun|Conjunction','Softly tells how the baby cried, so it is an adverb.',3],
    ['What part of speech is "Wow" in: "Wow, that cake is huge!"?','Interjection','Noun|Verb|Preposition','Wow shows strong feeling, so it is an interjection.',3],
    ['What part of speech is "cold" in: "I drank cold water."?','Adjective','Verb|Pronoun|Adverb','Cold describes the water, so it is an adjective.',1]
  ]));

  /* ---------------- adaptive engine ---------------- */
  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && typeof d === 'object') { mem = d; return d; } } catch (e) {}
    return mem;
  }
  function save(d) { mem = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function current() {
    if (hooks.state) { try { var s = hooks.state(); if (s) return s; } catch (e) {} }
    try {
      var st = JSON.parse(localStorage.getItem('kidsLearningLab_v1') || 'null') || {};
      return { active: st.activeProfile | 0, prefix: 'guest', profiles: st.profiles || [] };
    } catch (e) { return { active: 0, prefix: 'guest', profiles: [] }; }
  }
  function supported(g, adult) { return !adult && !!MAP[g]; }
  function pkey(c, i) { return (c.prefix || 'guest') + '_' + i; }
  function getData(d, key, g) {
    var k = key + '_' + g;
    if (!d[k]) d[k] = { n: 0, correct: 0, skills: {}, reviews: [], log: [], session: SESSION, segment: 0, last: '' };
    var p = d[k];
    if (p.session !== SESSION) { p.session = SESSION; p.segment = (p.segment || 0) + 1; }
    return p;
  }
  function sk(p, id) {
    if (!p.skills[id]) p.skills[id] = { level: 1, correct: 0, wrong: 0, mastery: 0, recent: [] };
    return p.skills[id];
  }
  function findSkill(g, id) { return (MAP[g] || []).filter(function (s) { return s.id === id; })[0]; }
  function status(s) {
    if (!s || !(s.correct + s.wrong)) return 'new';
    var r = s.recent || [], bad = r.filter(function (x) { return !x; }).length;
    if (bad >= 2 || (r.length && !r[r.length - 1] && s.wrong >= s.correct)) return 'struggling';
    if (s.correct >= 4 && s.level >= 3 && s.mastery >= .65) return 'mastered';
    return 'progress';
  }
  function recentRate(p) {
    var l = p.log.slice(-8); if (!l.length) return null;
    return l.filter(function (x) { return x[1]; }).length / l.length;
  }
  function due(p, r) {
    if (r.stage === 0) return p.n >= r.due;
    return p.n >= r.due && (p.segment !== r.segment || Date.now() >= r.time);
  }
  function finish(q, key, g, s, level, reviewId) {
    q.learn = true; q.id = SESSION + '-' + (++seq); q.owner = key; q.grade = g; q.skill = s.id; q.level = level;
    q.a = String(q.a); q.ch = q.ch.map(String);
    if (reviewId) q.reviewId = reviewId; else delete q.reviewId;
    latest[g] = q;
    return q;
  }
  function targetLevel(p, s) {
    var level = s.level, rate = recentRate(p);
    if (p.log.length >= 4 && rate !== null && rate < .7) level = Math.max(1, level - 1);
    return level;
  }
  function next(g, adult) {
    if (!supported(g, adult)) return null;
    var c = current(), key = pkey(c, c.active | 0), d = load(), p = getData(d, key, g);
    var reviews = p.reviews.filter(function (r) { return due(p, r) && findSkill(g, r.item.skill); });
    if (reviews.length && (Math.random() < .85 || p.n - reviews[0].due >= 2)) {
      var rv = reviews[0], rs = findSkill(g, rv.item.skill);
      var copy = JSON.parse(JSON.stringify(rv.item));
      delete copy.answered;
      copy.ch = S(copy.ch);
      save(d);
      return finish(copy, key, g, rs, copy.level, rv.id);
    }
    var list = MAP[g].map(function (s) {
      var st = p.skills[s.id], w;
      if (!st) w = 1.25;
      else {
        var kind = status(st);
        w = .35 + (1 - st.mastery) * 2.2;
        if (kind === 'struggling') w += 1.2;
        if (kind === 'mastered') w = .12;
      }
      if (p.last === s.id) w *= .15;
      return { s: s, w: w };
    });
    var total = list.reduce(function (a, x) { return a + x.w; }, 0), roll = Math.random() * total, chosen = list[0].s;
    for (var i = 0; i < list.length; i++) { roll -= list[i].w; if (roll <= 0) { chosen = list[i].s; break; } }
    var level = targetLevel(p, sk(p, chosen.id)), q = chosen.gen(level);
    for (var tries = 0; tries < 4 && p.lastQ === q.q; tries++) q = chosen.gen(level);
    save(d);
    return finish(q, key, g, chosen, level);
  }

  function record(q, correct) {
    if (!q || !q.learn || q.answered) return;
    q.answered = true;
    var d = load(), p = getData(d, q.owner, q.grade), s = sk(p, q.skill);
    p.n++; if (correct) p.correct++;
    p.last = q.skill; p.lastQ = q.q;
    p.log.push([Date.now(), correct ? 1 : 0, q.skill]);
    var cutoff = Date.now() - 14 * 86400000;
    p.log = p.log.filter(function (x) { return x[0] >= cutoff; }).slice(-1500);
    if (correct) {
      s.correct++; s.level = Math.min(3, s.level + 1);
      s.mastery = Math.min(1, s.mastery + .2);
    } else {
      s.wrong++; s.level = Math.max(1, s.level - 1);
      s.mastery = Math.max(0, s.mastery - .25);
    }
    s.recent.push(correct ? 1 : 0); s.recent = s.recent.slice(-5);

    var existing = p.reviews.filter(function (r) { return (q.reviewId && r.id === q.reviewId) || (r.item.skill === q.skill && r.item.q === q.q); })[0];
    if (!correct) {
      var item = JSON.parse(JSON.stringify(q)); delete item.answered; delete item.reviewId;
      if (existing) p.reviews.splice(p.reviews.indexOf(existing), 1);
      p.reviews.push({ id: SESSION + '-r' + p.n + '-' + (++seq), item: item, stage: 0, due: p.n + 2, segment: p.segment });
      if (p.reviews.length > 30) p.reviews.shift();
    } else if (existing) {
      if (existing.stage === 0) {
        existing.stage = 1; existing.due = p.n + 3; existing.segment = p.segment; existing.time = Date.now() + 86400000;
      } else p.reviews.splice(p.reviews.indexOf(existing), 1);
    }
    save(d);
  }
  function endRound(q) {
    if (!q || !q.learn) return;
    var d = load(), p = getData(d, q.owner, q.grade);
    p.segment++; save(d);
  }

  /* ---------------- speech and feedback ---------------- */
  var EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u200D\u20E3]/gu;
  function clean(t) {
    return String(t == null ? '' : t).replace(EMOJI, ' ').replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/\n+/g, '. ').replace(/\s+/g, ' ').trim();
  }
  function speak(text) {
    try {
      if (!global.speechSynthesis || !global.SpeechSynthesisUtterance) return;
      global.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'en-US'; u.rate = .85; u.pitch = 1.05;
      global.speechSynthesis.speak(u);
    } catch (e) {}
  }
  function prek(q) { return !!(q && q.learn && q.grade === 'prek'); }
  function readQuestion(q) {
    if (!prek(q)) return;
    var text = clean(q.say || q.q);
    var choices = q.ch.map(function (c, i) {
      var t = q.spoken && q.spoken[c] != null ? q.spoken[c] : clean(c);
      if (!t) t = c;
      return 'Choice ' + (i + 1) + ': ' + t + '.';
    });
    speak(text + ' ' + choices.join(' '));
  }
  function host() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.body;
  }

  // Decorate existing quiz screens without changing every game's markup.
  var SELECTORS = '[data-lq],[data-vq],[data-tq],[data-sq],[data-qa],[data-fq]';
  var known = [];
  var spokenIds = {};
  function register(q) {
    if (q && q.learn) {
      known.push(q);
      if (known.length > 80) known.shift();
    }
    return q;
  }
  function container(elm) {
    return elm.closest('.bq-lock-card,.b3-team-card,.bq-team-card,.bq-panel,.flight-quiz,.learn-box');
  }
  function match(box) {
    if (!box) return null;
    var qe = box.querySelector('.bq-quiz-q,.b3-quiz-q,.learn-q'); if (!qe) return null;
    var text = qe.textContent;
    for (var i = known.length - 1; i >= 0; i--) if (known[i].q === text && !known[i].answered) return known[i];
    for (var j = known.length - 1; j >= 0; j--) if (known[j].q === text) return known[j];
    return null;
  }
  function decorate() {
    var buttons = document.querySelectorAll(SELECTORS + ',[data-learn]');
    var seen = [];
    Array.prototype.forEach.call(buttons, function (b) {
      var box = container(b); if (!box || seen.indexOf(box) >= 0) return;
      seen.push(box);
      var q = match(box);
      var qe = box.querySelector('.bq-quiz-q,.b3-quiz-q,.learn-q');
      var isPre = prek(q);
      box.classList.toggle('learn-on', !!q);
      box.classList.toggle('learn-prek', isPre);
      if (!q) return;
      var old = box.querySelector('.learn-meta');
      var s = findSkill(q.grade, q.skill);
      var sig = q.id;
      if (old && old.dataset.id !== sig) { old.remove(); old = null; }
      if (!old && qe) {
        var meta = document.createElement('div');
        meta.className = 'learn-meta'; meta.dataset.id = sig;
        meta.innerHTML = '<span>' + (q.reviewId ? '🔁 Review · ' : '') + esc(s ? s.name : '') + ' · Level ' + q.level + '</span>' +
          (isPre ? '<button type="button" class="learn-speak" data-learn-speak="1">🔊 Listen</button>' : '');
        qe.parentNode.insertBefore(meta, qe);
      }
      if (isPre && !q.answered && !spokenIds[q.id] && box.getClientRects().length) {
        spokenIds[q.id] = true;
        if (!document.querySelector('.learn-feedback')) readQuestion(q);
      }
    });
  }
  var pending = false;
  function schedule() {
    if (pending) return; pending = true;
    setTimeout(function () { pending = false; decorate(); }, 30);
  }

  // Capture answers from every existing quiz screen.
  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!target || !target.closest) return;
    var sb = target.closest('[data-learn-speak]');
    if (sb) {
      e.preventDefault(); e.stopPropagation();
      var sq = match(container(sb)); if (sq) readQuestion(sq);
      return;
    }
    var b = target.closest(SELECTORS);
    if (!b) return;
    var box = container(b), q = match(box);
    if (!q) return;
    if (document.querySelector('.learn-feedback')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    var attrs = ['data-lq','data-vq','data-tq','data-sq','data-qa','data-fq'], idx = -1;
    attrs.forEach(function (a) { if (b.hasAttribute(a)) idx = +b.getAttribute(a); });
    if (idx < 0) return;
    if (q.answered) return;
    var ok = q.ch[idx] === q.a;
    record(q, ok);
    var kind = '';
    attrs.forEach(function (a) { if (b.hasAttribute(a)) kind = a; });
    var prefix = box.closest('#blocks3d-stage') ? '3d:' : box.closest('#blocks-stage') ? '2d:' : 'flight:';
    setTimeout(function () {
      if (ok) { if (prek(q)) speak('Great job!'); }
      else feedback(q, prefix + kind);
      schedule();
    }, 0);
  }, true);

  var replaceHandlers = {};
  function feedback(q, kind, customNext) {
    var old = document.querySelector('.learn-feedback'); if (old) old.remove();
    var ov = document.createElement('div');
    ov.className = 'learn-overlay learn-feedback';
    ov.innerHTML = '<div class="learn-card" role="dialog" aria-modal="true" aria-label="Let us learn from this"><div class="learn-big">' + (prek(q) ? '🌈' : '💡') + '</div><h3>Good try! Let\u2019s learn it.</h3>' +
      '<p class="learn-answer">Correct answer: <b>' + esc(prek(q) ? clean(q.spoken && q.spoken[q.a] != null ? q.spoken[q.a] : q.a) : q.a) + '</b></p>' +
      '<p class="learn-explain">' + esc(q.hint) + '</p>' +
      (prek(q) ? '<button type="button" class="learn-btn secondary" data-again>🔊 Listen again</button> ' : '') +
      '<button type="button" class="learn-btn" data-learn-next>Next question ▶</button></div>';
    host().appendChild(ov);
    var say = function () { if (prek(q)) speak('Good try! The correct answer is ' + clean(q.spoken && q.spoken[q.a] != null ? q.spoken[q.a] : q.a) + '. ' + clean(q.hint)); };
    say();
    var again = ov.querySelector('[data-again]'); if (again) again.addEventListener('click', say);
    ov.querySelector('[data-learn-next]').addEventListener('click', function () {
      ov.remove();
      if (customNext) customNext();
      else if (replaceHandlers[kind]) replaceHandlers[kind]();
      schedule();
    });
  }

  ['keydown'].forEach(function (type) {
    global.addEventListener(type, function (e) {
      var ov = document.querySelector('.learn-overlay');
      if (ov) {
        e.stopImmediatePropagation();
        if (e.key === 'Escape') {
          var close = ov.querySelector('[data-learn-close]');
          if (close) close.click();
        }
      }
    }, true);
  });

  /* ---------------- optional in-game questions ---------------- */
  function gameQuestion(g, kind) {
    if (!supported(g)) return null;
    var c = current(), key = pkey(c, c.active | 0), d = load(), p = getData(d, key, g);
    var id, q, l;
    if (kind === 'store') id = g === 'prek' ? 'p_count' : g === 'grade2' ? 'g2_money' : P(['g3_mul','g3_word']);
    else id = g === 'prek' ? P(['p_shapes','p_count','p_pattern']) : g === 'grade2' ? P(['g2_addsub','g2_skip']) : P(['g3_mul','g3_div']);
    var s = findSkill(g, id);
    l = targetLevel(p, sk(p, id));
    if (kind === 'store') {
      if (g === 'prek') {
        var n = l === 1 ? R(1, 5) : l === 2 ? R(3, 8) : R(5, 10);
        q = numPic('🏪 Count the coins with me!\n' + rep('🪙', n), n, 10, 'There are ' + n + ' coins. Count each coin once!', 'Count the coins with me. How many coins are there?');
      } else if (g === 'grade2') {
        if (l === 1 || Math.random() < .4) {
          var a2 = R(2, 9) * 5, b2 = R(1, 8) * 5;
          q = N('🏪 Bread costs ' + a2 + '¢ and an apple costs ' + b2 + '¢. What is the total?', a2 + b2, a2 + '¢ + ' + b2 + '¢ = ' + (a2 + b2) + '¢.', '¢', 5);
        } else {
          var paid = l === 2 ? P([50, 100]) : 100, cost = l === 2 ? R(1, paid / 10 - 1) * 10 : R(2, 19) * 5;
          q = N('🏪 You buy arrows for ' + cost + '¢ and pay ' + paid + '¢. How much change do you get?', paid - cost, paid + '¢ − ' + cost + '¢ = ' + (paid - cost) + '¢.', '¢', 5);
        }
      } else if (id === 'g3_mul') {
        var cnt = R(2, l + 3), price = R(3, 4 + l * 2);
        q = N('🏪 You buy ' + cnt + ' lanterns for ' + price + ' gold each. What is the total?', cnt * price, cnt + ' × ' + price + ' = ' + cnt * price + ' gold.', ' gold');
      } else {
        var c1 = R(2, 4), p1 = R(4, 9), w = R(2, 10), pay = 50;
        var tot = c1 * p1 + w;
        q = N('🏪 You buy ' + c1 + ' packs of wood for ' + p1 + ' gold each and bread for ' + w + ' gold. You pay 50 gold. How much change?', pay - tot,
          c1 + ' × ' + p1 + ' + ' + w + ' = ' + tot + '. 50 − ' + tot + ' = ' + (pay - tot) + ' gold.', ' gold');
      }
    } else {
      q = s.gen(l);
      // keep generated speech for Pre-K
      if (g !== 'prek') {
        if (g === 'grade2' && id === 'g2_addsub') {
          var x = R(2, 8) * (l === 1 ? 2 : 3), y = R(3, 15);
          q = N('🏹 Fern has ' + x + ' feathers and adds ' + y + ' more to make a bow. How many feathers are there?', x + y, addHint(x, y));
        } else if (g === 'grade3' && id === 'g3_mul') {
          var bows = R(2, 5), feathers = R(3, 6);
          q = N('🏹 Each arrow needs ' + feathers + ' feathers. How many feathers do ' + bows + ' arrows need?', bows * feathers, mulTrick(bows, feathers));
        }
      }
    }
    save(d);
    return finish(q, key, g, s, l);
  }

  function gameDialog(o) {
    // o: {grade, kind, title, intro, onWin, onClose}
    var ov = document.createElement('div');
    ov.className = 'learn-overlay learn-game';
    host().appendChild(ov);
    var q = null, done = false;
    function close() {
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      try { if (global.speechSynthesis && o.grade === 'prek') global.speechSynthesis.cancel(); } catch (e) {}
      if (o.onClose) o.onClose();
    }
    function show() {
      q = gameQuestion(o.grade, o.kind);
      if (!q) { close(); return; }
      ov.innerHTML = '<div class="learn-card learn-box' + (o.grade === 'prek' ? ' learn-on learn-prek' : ' learn-on') + '" role="dialog" aria-modal="true"><h3>' + esc(o.title) + '</h3><p>' + esc(o.intro || '') + '</p>' +
        '<div class="learn-q">' + esc(q.q) + '</div><div class="learn-choices">' +
        q.ch.map(function (c, i) { return '<button type="button" class="bq-quiz-btn" data-learn="' + i + '">' + esc(c) + '</button>'; }).join('') +
        '</div><button type="button" class="learn-btn secondary" data-learn-close>Skip for now</button></div>';
      ov.querySelector('[data-learn-close]').addEventListener('click', close);
      Array.prototype.forEach.call(ov.querySelectorAll('[data-learn]'), function (b) {
        b.addEventListener('click', function () {
          if (done || !q || q.answered) return;
          var ok = q.ch[+b.getAttribute('data-learn')] === q.a;
          record(q, ok);
          if (ok) {
            done = true;
            var msg = o.onWin ? o.onWin() : 'Great job!';
            ov.innerHTML = '<div class="learn-card"><div class="learn-big">🎉</div><h3>Correct!</h3><p>' + esc(msg || 'Great job!') + '</p><button type="button" class="learn-btn" data-learn-close>Done</button></div>';
            ov.querySelector('[data-learn-close]').addEventListener('click', close);
            if (o.grade === 'prek') speak('Great job! ' + clean(msg || ''));
          } else feedback(q, null, show);
        });
      });
      schedule();
    }
    show();
  }

  /* ---------------- parent progress ---------------- */
  function weekCount(p) {
    var now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var day = (start.getDay() + 6) % 7; // Monday starts the week
    start.setDate(start.getDate() - day);
    return p.log.filter(function (x) { return x[0] >= start.getTime(); }).length;
  }
  function recommend(g, p) {
    return MAP[g].map(function (s, i) {
      var st = p.skills[s.id], kind = status(st), score;
      if (kind === 'mastered') score = -1;
      else if (kind === 'struggling') score = 100 + (1 - st.mastery) * 10;
      else if (kind === 'progress') score = 50 + (1 - st.mastery) * 10;
      else score = 10 - i * .01;
      return { s: s, score: score, kind: kind };
    }).filter(function (x) { return x.score >= 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 3);
  }
  function progress() {
    var old = document.querySelector('.learn-progress'); if (old) old.remove();
    var c = current(), d = load();
    var labels = { prek: 'Pre-K', grade2: 'Grade 2', grade3: 'Grade 3' };
    var html = '<div class="learn-card learn-progress-card" role="dialog" aria-modal="true" aria-label="Learning progress"><div class="learn-progress-head"><h2>📊 Learning Progress</h2><button type="button" class="learn-btn secondary" data-learn-close>Close ✖</button></div><div class="learn-kids">';
    (c.profiles || []).forEach(function (pr, i) {
      if (!pr || pr.adult || !MAP[pr.grade]) return;
      var p = d[pkey(c, i) + '_' + pr.grade] || { n: 0, correct: 0, skills: {}, reviews: [], log: [] };
      var groups = { mastered: [], progress: [], struggling: [] }, fresh = 0;
      MAP[pr.grade].forEach(function (s) { var k = status(p.skills[s.id]); if (groups[k]) groups[k].push(s.name); else fresh++; });
      function group(title, arr, cls) {
        return '<div class="learn-group ' + cls + '"><b>' + title + ' (' + arr.length + ')</b><div>' +
          (arr.length ? arr.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('') : '<em>None yet</em>') + '</div></div>';
      }
      html += '<section class="learn-kid" data-learn-kid="' + i + '"><h3>' + esc(pr.avatar || '') + ' ' + esc(pr.name) + ' <small>' + labels[pr.grade] + '</small></h3>' +
        '<div class="learn-stats"><div><b>' + (p.n ? Math.round(p.correct / p.n * 100) + '%' : '—') + '</b><span>Accuracy</span></div><div><b>' + weekCount(p) + '</b><span>Answered this week</span></div><div><b>' + p.n + '</b><span>Total answered</span></div></div>' +
        group('✅ Mastered', groups.mastered, 'good') + group('🌱 In progress', groups.progress, 'mid') + group('❤️ Struggling', groups.struggling, 'low') +
        '<p class="learn-fresh">' + fresh + ' skill' + (fresh === 1 ? '' : 's') + ' not started yet</p>' +
        '<h4>Top 3 skills to practice</h4><ol>' + recommend(pr.grade, p).map(function (x) { return '<li>' + esc(x.s.name) + '</li>'; }).join('') + '</ol></section>';
    });
    html += '</div></div>';
    var ov = document.createElement('div'); ov.className = 'learn-overlay learn-progress'; ov.innerHTML = html;
    document.body.appendChild(ov);
    ov.querySelector('[data-learn-close]').addEventListener('click', function () { ov.remove(); });
  }

  function mountHome() {
    var row = document.getElementById('profile-row'); if (!row) return;
    var bar = document.getElementById('learn-home');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'learn-home';
      bar.innerHTML = '<button type="button" class="btn btn-sm" id="learn-progress-btn">📊 Progress</button><button type="button" class="btn btn-sm" id="learn-practice-btn">🧠 Practice</button>';
      row.parentNode.insertBefore(bar, row.nextSibling);
      bar.querySelector('#learn-progress-btn').addEventListener('click', progress);
      bar.querySelector('#learn-practice-btn').addEventListener('click', practice);
    }
    var c = current(), pr = (c.profiles || [])[c.active | 0];
    bar.querySelector('#learn-practice-btn').hidden = !(pr && supported(pr.grade, pr.adult));
  }
  function practice() {
    var c = current(), pr = (c.profiles || [])[c.active | 0];
    if (!pr || !supported(pr.grade, pr.adult)) return;
    var ov = document.createElement('div'); ov.className = 'learn-overlay learn-practice';
    document.body.appendChild(ov);
    var closed = false;
    function close() {
      closed = true; if (ov.parentNode) ov.remove();
      try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
    }
    function show() {
      if (closed) return;
      var q = register(next(pr.grade, false));
      ov.innerHTML = '<div class="learn-card learn-box"><div class="learn-progress-head"><h3>🧠 Practice</h3><button type="button" class="learn-btn secondary" data-learn-close>Close ✖</button></div><div class="learn-q">' + esc(q.q) + '</div><div class="learn-choices">' +
        q.ch.map(function (ch, i) { return '<button type="button" class="bq-quiz-btn" data-pq="' + i + '">' + esc(ch) + '</button>'; }).join('') + '</div></div>';
      ov.querySelector('[data-learn-close]').addEventListener('click', close);
      Array.prototype.forEach.call(ov.querySelectorAll('[data-pq]'), function (b) {
        b.addEventListener('click', function () {
          if (q.answered) return;
          var ok = q.ch[+b.getAttribute('data-pq')] === q.a;
          record(q, ok);
          if (ok) show(); else feedback(q, null, show);
        });
      });
    }
    show();
  }

  if (document.body) new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  else document.addEventListener('DOMContentLoaded', function () { new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true }); });

  SELECTORS += ',[data-pq]';

  function gameResult(g, skill, correct, label) {
    if (!supported(g)) return null;
    var c = current(), key = pkey(c, c.active | 0), d = load(), p = getData(d, key, g);
    if (!findSkill(g, skill)) return null;
    var st = sk(p, skill), before = st.level;
    var q = { learn: true, id: 'game-' + (++seq), owner: key, grade: g, skill: skill, level: st.level, q: 'In-game: ' + (label || skill), a: '1', ch: ['1'] };
    save(d);
    record(q, !!correct);
    d = load(); p = getData(d, key, g); st = sk(p, skill);
    return { name: findSkill(g, skill).name, level: st.level, up: st.level > before, status: status(st) };
  }

  global.KidsLearn = {
    MAP: MAP, KEY: KEY, currentQuestions: function () { return known.slice(); },
    configure: function (h) { hooks = Object.assign(hooks, h || {}); },
    next: function (g, adult) { return register(next(g, adult)); },
    record: record, endRound: endRound, gameResult: gameResult,
    onReplace: function (attr, fn) { replaceHandlers[attr] = fn; },
    gameDialog: gameDialog, progress: progress, mountHome: mountHome,
    supported: supported, status: status,
    data: function () { return load(); }
  };
})(window);

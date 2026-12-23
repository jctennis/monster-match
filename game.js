'use strict';
const $ = id => document.getElementById(id);
const TYPES = ['zombie', 'mummy', 'cat', 'grave', 'bat', 'ghost', 'spider'];
const COLORS = ['#7ddc4f', '#f6e2ae', '#5b9dff', '#c3bbdc', '#ff9226', '#ffffff', '#ff4a4a'];
const KEY = 99;                // tile type for keys: never matches, never breaks
const colorOf = t => COLORS[t.type] || '#ffc93c';

// One boss every 5 levels, in this order, then round again with more health.
const BOSSES = [
  { name: 'Spider Queen', img: 'spider', attack: 'web', says: 'webs up your monsters!', does: 'She webs 3 monsters so they can\'t be moved.', tip: 'Match webbed monsters where they sit, or blast them, to break the webs.' },
  { name: 'Count Batula', img: 'bat', attack: 'bite', says: 'bites off a move!', does: 'His bite steals one of your moves.', tip: 'Zappers and Bombs do more damage with each move.' },
  { name: 'Grand Phantom', img: 'ghost', attack: 'scramble', shape: 'ghost', says: 'scrambles the board!', does: 'He swaps monsters around the board.', tip: 'He can\'t shift your Zappers and Bombs, so build those.' },
  { name: 'Mummy King', img: 'mummy', attack: 'heal', says: 'wraps up his wounds!', does: 'He wraps his wounds and gets some health back.', tip: 'Big matches and combos hurt him faster than he can heal.' },
  { name: 'Doctor Zombie', img: 'zombie', attack: 'infect', shape: 'skull', immune: 0, says: 'turns monsters into zombies!', does: 'He turns other monsters into zombies.', tip: 'Clearing zombies doesn\'t hurt him. Go for everything else.' },
  { name: 'Midnight Cat', img: 'cat', attack: 'pounce', lives: 1, says: 'pounces on your specials!', does: 'She pounces on your Zappers and Bombs and removes them.', tip: 'Use specials quickly. And beware: she has more than one life...' },
  { name: 'The Gravekeeper', img: 'grave', attack: 'bury', shape: 'tomb', says: 'buries tiles in stone!', does: 'He covers tiles in stone.', tip: 'The first hit on a stone tile only breaks the stone. The next one hurts him.' },
  { name: 'Slime King', img: 'slime', attack: 'slime', says: 'spits slime!', does: 'He spits slime that holds monsters in place.', tip: 'Match slimed monsters where they sit, or blast them, to clean them.' },
];
const BOSS_EVERY = 4;          // boss attacks after this many moves (one sooner when furious)
const FURIOUS = 0.4;           // ...which happens below this share of its health
const CHAIN_REACTION = 18;     // clear this many in one move for a free zap
const COST = { hammer: 2, shuffle: 2, moves: 3 };   // booster prices in stars

const SHAPES = {               // # is a tile, . is a gap
  coffin:  ['..####..', '.######.', '########', '########', '########', '.######.', '.######.', '.######.', '..####..', '..####..'],
  pumpkin: ['...##...', '.######.', '########', '##.##.##', '########', '########', '##....##', '########', '.######.'],
  tomb:    ['..####..', '.######.', '########', '########', '########', '########', '########', '########', '########'],
  skull:   ['.######.', '########', '########', '#..##..#', '########', '########', '.######.', '.######.', '.##..##.'],
  ghost:   ['..####..', '.######.', '########', '##.##.##', '########', '########', '########', '########', '##.##.##'],
  portal:  ['.######.', '########', '########', '###..###', '###..###', '########', '########', '.######.'],
};

/* ---------- levels: change these to make the game easier or harder ---------- */
const INTRO = {
  start: { demo: 'glass', title: 'Welcome to the lab!', lines: ['Swipe a monster to swap it with the one next to it. You can also tap one, then the other.', 'Match <b>3 in a line</b> or a <b>2×2 square</b> to break the glass under them.', 'Break all the glass before you run out of moves.'] },
  boosters: { demo: 'hammer', title: 'Boosters', lines: ['Stuck? Use the three tools by the board:', '<b>Hammer</b> smashes any one monster.<br><b>Shuffle</b> mixes up the board.<br><b>+5</b> adds five moves.', 'The first of each is free. After that they cost stars, which you earn by winning levels.'] },
  collect: { demo: 'hunt', title: 'Monster hunt!', lines: ['Clear the monsters shown above the board. The numbers count down as you go.', 'Zappers, Bombs and the hammer count too.'] },
  key: { demo: 'key', title: 'Find the keys!', lines: ['Clear the monsters <b>below</b> each skull key to drop it to the bottom of the board.', "Keys can't be matched or smashed, but you can swap one sideways when the swap makes a match."] },
  slime: { demo: 'slime', title: 'Slime!', lines: ["Slimed monsters can't be moved. Match them where they sit, or blast them, to clean them.", "Clean up all the slime to win. If a move doesn't clean any, it <b>spreads</b> to another monster."] },
};
const FIRST = {
  6: { goal: 'glass', h: 10 }, 7: { goal: 'collect', intro: 1 },
  8: { goal: 'glass', double: 16, say: { demo: 'double', title: 'Double glass!', lines: ['Blue striped tiles are twice as thick. Clear monsters on them <b>twice</b>: the first time turns them green, the second breaks them.'] } },
  9: { goal: 'glass', h: 9, chains: 8, say: { demo: 'chain', title: 'Chained monsters!', lines: ["Chained monsters can't be moved.", 'Bring matching monsters to them, or blast them, to break the chains.'] } },
  11: { goal: 'glass', shape: 'coffin', say: { demo: 'glass', title: 'The coffin', lines: ['Some boards have odd shapes and gaps.', 'Monsters fall straight past a gap, but you can\'t swap across one.'] } },
  12: { goal: 'key', intro: 1 }, 13: { goal: 'collect', shape: 'pumpkin' }, 14: { goal: 'slime', intro: 1 },
};
const CYCLE = [
  { goal: 'glass', shape: 'skull', double: 6, extra: 10 }, { goal: 'key', shape: 'tomb', chains: 4 }, { goal: 'slime', shape: 'portal', slimeOff: 2 },
  { goal: 'collect', chains: 8 }, { goal: 'glass', shape: 'ghost', chains: 5 }, { goal: 'collect', shape: 'coffin' },
  { goal: 'glass', double: 12, chains: 3, types: 6, extra: -6 }, { goal: 'slime', shape: 'coffin' }, { goal: 'key', shape: 'portal', keys: 2, types: 5, extra: -6 },
];
// Fine-tuning from simulated play, so difficulty climbs smoothly: extra moves per level,
// or a boss's health. Level designs repeat every 45 levels after 45 (bosses every 40), so the table covers 5-89.
let TUNE = { 5: 290, 6: 3, 7: -8, 8: -2, 9: 5, 10: 175, 11: 7, 12: 30, 13: 8, 14: 0, 15: 215, 16: 2, 17: 20, 18: 25, 19: 2, 20: 108, 21: 0, 22: -3, 23: 0, 24: -2, 25: 144, 26: 11, 27: 0, 28: 16, 29: 19, 30: 116, 31: 3, 32: -3, 33: -2, 34: -5, 35: 146, 36: -13, 37: 0, 38: -3, 39: 14, 40: 176, 41: 5, 42: 7, 43: -7, 44: -4, 45: 188, 46: -10, 47: -16, 48: 0, 49: -5, 50: 141, 51: 6, 52: 0, 53: 7, 54: -7, 55: 185, 56: -5, 57: -13, 58: -16, 59: -3, 60: 145, 61: -10, 62: -3, 63: 0, 64: -1, 65: 168, 66: -15, 67: -6, 68: -10, 69: -21, 70: 133, 71: -4, 72: -11, 73: 1, 74: 1, 75: 164, 76: 0, 77: -12, 78: -3, 79: -12, 80: 201, 81: -20, 82: -6, 83: -13, 84: 0, 85: 205, 86: 0, 87: 0, 88: -12, 89: -7 };
const bossRound = n => Math.min(Math.floor((n / 5 - 1) / BOSSES.length), 4);
const tuneKey = n => n <= 89 ? n : n % 5 === 0 ? n - 40 * Math.ceil((n - 89) / 40) : 45 + (n - 45) % 45;
function levelConfig(n) {
  const c = { w: 8, h: 9, types: n <= 2 ? 4 : n <= 5 ? 5 : n <= 9 ? 6 : 7, moves: 0, double: 0, chains: 0, goal: 'glass', shape: null, boss: null, hp: 0, collect: [], keys: 0, slime: 0, intro: '' };
  if (n < 5) { c.w = c.h = n + 4; c.moves = [20, 25, 35, 40][n - 1]; if (n === 1) c.intro = INTRO.start; return c; }
  let spec = null;
  if (n % 5 === 0) {
    const k = n / 5 - 1, round = Math.floor(k / BOSSES.length);
    c.goal = 'boss'; c.boss = BOSSES[k % BOSSES.length]; c.shape = c.boss.shape || null;
    if (k === 1 || k === 2) c.types = 6;
    c.moves = 34; c.hp = [290, 215, 215, 185, 170, 138, 170, 200][k % BOSSES.length] + Math.min(round, 4) * 15;
    c.intro = { boss: c.boss, title: c.boss.name, lines: [
      `<b>Goal:</b> clear monsters to drain all ${c.hp} of its health. Every monster you clear does 1 damage.`,
      `<b>Attack:</b> ${c.boss.does} It strikes every ${BOSS_EVERY} moves.`, `<b>Tip:</b> ${c.boss.tip}`] };
  } else {
    spec = FIRST[n] || CYCLE[(n - 16 - Math.floor((n - 16) / 5)) % CYCLE.length]; const deep = Math.min(n - 5, 40);
    c.goal = spec.goal; c.shape = spec.shape || null; c.h = spec.h || (spec.goal === 'glass' ? 10 : 9);
    c.double = spec.double || 0; c.chains = spec.chains || 0;
    c.intro = spec.say || (spec.intro ? INTRO[spec.goal] : '');
    if (c.shape || c.goal === 'key') c.types = 6;
    if (c.goal === 'slime') c.types = 5;
    const cells = c.shape ? SHAPES[c.shape].join('').replace(/\./g, '').length : c.w * c.h;
    if (c.goal === 'glass') c.moves = Math.round(cells * 0.7 + c.double * 0.4 + c.chains * 0.5 - deep * 0.1 + (c.shape ? 9 : 4));
    if (c.goal === 'collect') { const a = n % c.types, b = (a + 3) % c.types, q = (c.shape ? 23 : 20) + Math.floor(deep / 5); c.collect = [[a, q], [b, q]]; c.moves = 30 + (c.chains >> 1); }
    if (c.goal === 'key') { c.keys = spec.keys || (n < 20 ? 2 : 3); c.moves = 16 + c.keys * 7 + c.chains + (c.shape === 'portal' ? 5 : 0); }
    if (c.goal === 'slime') { c.slime = 6 + Math.floor(deep / 8) - (spec.slimeOff || 0); c.moves = 28 + Math.floor(deep / 5); }
  }
  if (spec && spec.types) c.types = spec.types;
  if (spec && spec.extra) c.moves += spec.extra;   // hand-tuned: these level types tested hardest
  const tune = TUNE[tuneKey(n)];
  if (tune !== undefined) { if (c.boss) c.hp = tune + (bossRound(n) - bossRound(tuneKey(n))) * 15; else c.moves = Math.max(22, c.moves + tune); }   // never fewer than 22 moves
  if (c.shape) c.h = SHAPES[c.shape].length;
  return c;
}
function starsFor(left, total) { return left >= total * 0.35 ? 3 : left >= total * 0.15 ? 2 : 1; }

/* ---------- saved progress ---------- */
const SAVE = 'monsterMatchSave2';
let save = { level: 1, unlocked: 1, best: {}, stars: {}, music: true, sfx: true, vibe: true, season: true, spent: 0, free: { hammer: 1, shuffle: 1, moves: 1 }, sawBoost: false };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch (e) {}
function store() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} }
let oldBest = 0; try { oldBest = +localStorage.getItem('monsterMatchHighScore') || 0; } catch (e) {}

const wallet = () => Object.values(save.stars).reduce((a, b) => a + b, 0) - save.spent;

/* ---------- vibration and seasons ---------- */
function buzz(p) { if (save.vibe && started && timeScale && navigator.vibrate) navigator.vibrate(p); }
// Holidays: each one has its own hat for the zombie, things drifting down the sky (or up, for hearts),
// fireworks and the coloured lights along the top of the board.
const HOLIDAYS = {
  winter:       { hat: 'xmas',         lights: ['#ff3b4e', '#ffd23b', '#3bc6ff'] },
  newyear:      { hat: 'newyear',      lights: ['#ffd23b', '#f2f2ff', '#ff4fd8'], drift: ['confetti', '#ffd23b', '#ff4fd8', '#3bc6ff', '#fff', '#7dff6a'], fireworks: ['#ffd23b', '#ff4fd8', '#3bc6ff', '#7dff6a'] },
  valentine:    { hat: 'valentine',    lights: ['#ff4f7b', '#fff', '#ff9ab8'], drift: ['heart', '#ff4f7b', '#ff9ab8', '#e0123c', '#ffc2d6'], up: true },
  stpatrick:    { hat: 'stpatrick',    lights: ['#3fbf4a', '#ffd23b', '#fff'], drift: ['clover', '#3fbf4a', '#7be06a', '#1f8f3a'] },
  cinco:        { hat: 'cinco',        banner: ['#ff4fa0', '#3fbf4a', '#ff8a1c', '#3bc6ff', '#ffd23b', '#c64fff'], drift: ['confetti', '#ff4fa0', '#3fbf4a', '#ff8a1c', '#3bc6ff', '#ffd23b', '#fff'] },
  july4:        { hat: 'july4',        lights: ['#ff3b4e', '#fff', '#3b7bff'], drift: ['star', '#ff3b4e', '#fff', '#5b8bff'], fireworks: ['#ff3b4e', '#fff', '#5b8bff'] },
  thanksgiving: { hat: 'thanksgiving', lights: ['#e8731c', '#ffd23b', '#c8401a'], drift: ['leaf', '#e8731c', '#c8401a', '#e6b12a', '#a0521c'] },
  halloween:    {},
};
function seasonNow() {         // add ?season=valentine (or any name in HOLIDAYS) to the address to preview
  const ask = new URLSearchParams(location.search).get('season'), d = new Date(), m = d.getMonth() + 1, day = d.getDate();
  if (!save.season) return ''; if (ask) return ask;
  const turkey = 22 + (11 - new Date(d.getFullYear(), 10, 1).getDay()) % 7;   // US Thanksgiving: 4th Thursday of November
  if ((m === 12 && day >= 30) || (m === 1 && day <= 2)) return 'newyear';
  if (m === 12 || (m === 1 && day <= 6)) return 'winter';
  if (m === 2 && day >= 7 && day <= 14) return 'valentine';
  if (m === 3 && day >= 11 && day <= 17) return 'stpatrick';
  if (m === 5 && day <= 5) return 'cinco';
  if ((m === 6 && day >= 28) || (m === 7 && day <= 4)) return 'july4';
  if (m === 10) return 'halloween';
  if (m === 11 && day >= turkey - 6 && day <= turkey + 1) return 'thanksgiving';
  return '';
}
function sprite(x, kind, col, r) {        // one small decoration drawn at the origin
  x.fillStyle = col; x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.2; x.beginPath();
  if (kind === 'confetti') { x.rect(-r * .45, -r, r * .9, r * 2); x.fill(); return; }
  if (kind === 'heart') { x.moveTo(0, r * .9); x.bezierCurveTo(-r * 1.6, -r * .1, -r * .7, -r * 1.3, 0, -r * .45); x.bezierCurveTo(r * .7, -r * 1.3, r * 1.6, -r * .1, 0, r * .9); }
  else if (kind === 'star') for (let i = 0; i < 10; i++) { const k = i % 2 ? r * .45 : r, a = i * Math.PI / 5; x.lineTo(k * Math.sin(a), -k * Math.cos(a)); }
  else if (kind === 'clover') { for (const a of [0, 2.1, 4.2]) x.arc(Math.sin(a) * r * .55, -Math.cos(a) * r * .55, r * .5, 0, 7), x.moveTo(0, 0); x.fill(); x.stroke(); x.beginPath(); x.strokeStyle = col; x.lineWidth = r * .18; x.moveTo(0, 0); x.quadraticCurveTo(r * .2, r * .8, r * .5, r * 1.2); x.stroke(); return; }
  else if (kind === 'leaf') { x.moveTo(0, -r); x.quadraticCurveTo(r * .9, -r * .2, 0, r); x.quadraticCurveTo(-r * .9, -r * .2, 0, -r); x.fill(); x.stroke(); x.beginPath(); x.moveTo(0, -r * .8); x.lineTo(0, r * 1.25); x.strokeStyle = 'rgba(80,30,0,.55)'; x.stroke(); return; }
  x.closePath(); x.fill(); x.stroke();
}
let season = '';
function dress() {
  season = seasonNow(); document.body.dataset.season = season;
  const sky = $('sky'), hol = HOLIDAYS[season] || {}, lights = $('lights'); sky.innerHTML = '';
  if (season === 'winter') for (const [size, big, secs] of [[260, 3.6, 17], [200, 2.2, 26]]) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), f = document.createElement('i'); c.width = c.height = size; x.fillStyle = '#fff';
    for (let k = 0; k < 9; k++) { x.globalAlpha = .45 + Math.random() * .5; x.beginPath(); x.arc(8 + Math.random() * (size - 16), 8 + Math.random() * (size - 16), big * (.5 + Math.random() * .6), 0, 7); x.fill(); }
    f.style.cssText = `background-image:url(${c.toDataURL()});--t:${size}px;animation-duration:${secs * size / 260}s`; sky.appendChild(f);
  }
  if (hol.drift) for (const [size, big, secs, n] of [[300, 9, 19, 5], [220, 6, 28, 5]]) {     // two sheets at different speeds, like the snow
    const c = document.createElement('canvas'), x = c.getContext('2d'), f = document.createElement('i'); c.width = c.height = size;
    for (let k = 0; k < n; k++) {
      const r = big * (.7 + Math.random() * .5), p = 14 + Math.random() * (size - 28);
      x.save(); x.translate(p, (k + .5) * size / n); x.rotate((Math.random() - .5) * 1.6); x.globalAlpha = .7 + Math.random() * .3;
      sprite(x, hol.drift[0], hol.drift[1 + Math.floor(Math.random() * (hol.drift.length - 1))], r); x.restore();
    }
    f.className = 'drift'; f.style.cssText = `background-image:url(${c.toDataURL()});--t:${size}px;animation-duration:${secs * size / 260}s${hol.up ? ';animation-direction:reverse' : ''}`; sky.appendChild(f);
  }
  if (hol.fireworks) [...hol.fireworks, ...hol.fireworks].forEach((col, i) => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), f = document.createElement('b'); c.width = c.height = 120; x.fillStyle = col;
    for (let k = 0; k < 18; k++) { const a = k * Math.PI / 9; for (const d of [22, 36, 48]) { x.globalAlpha = 1 - d / 90; x.shadowColor = col; x.shadowBlur = 6; x.beginPath(); x.arc(60 + Math.cos(a) * d, 60 + Math.sin(a) * d, 4.6 - d / 20, 0, 7); x.fill(); } }
    const t = 3.5 + Math.random() * 2.5;
    f.style.cssText = `background-image:url(${c.toDataURL()});left:${8 + (i * 37 + Math.random() * 12) % 84}%;top:${6 + Math.random() * 30}%;--z:${100 + Math.random() * 70}px;animation-duration:${t}s;animation-delay:${-Math.random() * t}s`; sky.appendChild(f);
  });
  if (season === 'halloween') for (let i = 0; i < 5; i++) {
    const f = document.createElement('i'), t = 14 + Math.random() * 12;
    f.style.cssText = `top:${Math.random() * 75}%;--z:${22 + Math.random() * 30}px;--d:${(Math.random() - .5) * 200}px;animation-duration:${t}s;animation-delay:${-Math.random() * t}s`; sky.appendChild(f);
  }
  // the string along the top of the board: twinkling lights, or papel picado flags for Cinco de Mayo
  lights.className = ''; lights.style.cssText = '';
  if (hol.lights) {
    lights.className = 'on';
    lights.style.backgroundImage = hol.lights.map((c, i) => `radial-gradient(circle at ${12 + 24 * i}px 6px,#fff 0 1.5px,${c} 2px 4.5px,${c}55 5px,transparent 8px)`).join(',');
  } else if (hol.banner) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), w = 26, k = hol.banner.length; c.width = w * k; c.height = 22;
    x.strokeStyle = '#2a1a10'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, 2); x.lineTo(c.width, 2); x.stroke();
    hol.banner.forEach((col, i) => {
      const L = i * w + 3, R = L + w - 6; x.fillStyle = col; x.beginPath(); x.moveTo(L, 2); x.lineTo(R, 2); x.lineTo(R, 16);
      for (let q = 4; q >= 0; q--) x.lineTo(L + (R - L) * q / 4 + (q % 2 ? 0 : 0), q % 2 ? 19 : 16);
      x.closePath(); x.fill(); x.fillStyle = 'rgba(255,255,255,.75)';
      for (const [dx, dy] of [[.3, 7], [.7, 7], [.5, 11]]) { x.beginPath(); x.arc(L + (R - L) * dx, dy, 1.6, 0, 7); x.fill(); }
    });
    lights.className = 'on flags'; lights.style.backgroundImage = `url(${c.toDataURL()})`; lights.style.backgroundSize = `${c.width}px 22px`;
  }
  grid.forEach(t => t && (t.el.firstChild.style.backgroundImage = `url(${face(t.type)})`));
  if (cfg && cfg.boss) $('boss-img').src = bossFace(cfg.boss);
}
const hatOn = () => (HOLIDAYS[season] || {}).hat;
const face = type => `img/${type === KEY ? 'key' : type === 0 && hatOn() ? 'zombie-' + hatOn() : TYPES[type]}.webp`;
const bossFace = b => `img/${b.img}-boss${b.img === 'zombie' && hatOn() ? '-' + hatOn() : ''}.webp`;

/* ---------- sound ---------- */
const music = new Audio(); music.loop = true; music.volume = 0.5; music.preload = 'none';
let actx = null; const clips = {};
function loadSounds() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (actx || !AC || !location.protocol.startsWith('http')) return;
  actx = new AC();
  for (const n in pool) fetch(`audio/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => actx.decodeAudioData(b, ok, no))).then(b => { clips[n] = b; }).catch(() => {});
}
const pool = {};
for (const n of ['swipe', 'match', 'plok', 'zap', 'win', 'bomb', 'bigboom', 'web', 'bite', 'ghost', 'heal', 'groan', 'hiss', 'stone', 'squelch', 'spit', 'key', 'hammer', 'shuffle', 'star', 'powerup', 'lose', 'roar']) pool[n] = { i: 0, a: [0, 1, 2].map(k => { const a = new Audio(`audio/${n}.mp3`); a.preload = k ? 'none' : 'auto'; return a; }) };
function sfx(n, rate = 1) {
  if (!save.sfx || timeScale === 0) return;
  if (clips[n]) {
    if (actx.state !== 'running') actx.resume();
    const q = actx.createBufferSource(); q.buffer = clips[n]; q.playbackRate.value = rate; q.connect(actx.destination); q.start(); return;
  }
  const p = pool[n], a = p.a[p.i++ % 3];
  a.preservesPitch = false; a.playbackRate = rate; a.currentTime = 0; a.play().catch(() => {});
}
// Inside the Android app the music is loaded whole, so it can loop without a web server.
const IN_APP = location.hostname === 'appassets.androidplatform.net';
let asleep = false;
// Regular levels take turns with these tracks; boss fights get their own.
const TRACKS = ['bg-music', 'graveyard-shuffle', 'theremin-twist'], BOSS_TRACK = 'boss-battle';
let track = '', blobs = {};
function setTrack(name) {
  if (name === track) return;            // a retry keeps the same song going
  track = name;
  const go = url => { if (track !== name) return; music.src = url; music.currentTime = 0; syncMusic(); };
  if (!IN_APP) return go(`audio/${name}.mp3`);
  if (blobs[name]) return go(blobs[name]);
  fetch(`audio/${name}.mp3`).then(r => r.blob()).then(b => { blobs[name] = URL.createObjectURL(b); go(blobs[name]); }).catch(() => {});
}
const trackFor = n => n % 5 === 0 && n >= 5 ? BOSS_TRACK : TRACKS[(n - 1 - Math.floor(n / 5)) % TRACKS.length];
function syncMusic() {
  if (save.music && started && !pausedNow && !document.hidden && (IN_APP ? !asleep : document.hasFocus())) music.play().catch(() => {}); else music.pause();
}
document.addEventListener('visibilitychange', syncMusic);
addEventListener('blur', syncMusic); addEventListener('focus', syncMusic);

/* ---------- state ---------- */
let cfg, level = 1, W = 5, H = 5, S = 40;
let grid = [], glass = [], cellEls = [], hole = [], cols = [];
let need = [], keysLeft = 0, slimeHit = false, lives = 0, furious = false, armed = '';
let score = 0, moves = 0, bossHp = 0, sinceAttack = 0, glassTotal = 0;
let started = false, busy = true, over = false, skipping = false;
let selected = -1, cursor = -1, hintTimer = 0, timeScale = 1;
let lite = false;              // switches on by itself if the phone can't keep up
let gen = 0, pausedNow = false, waiting = [];
const board = $('board'), field = $('field');

// Every wait belongs to one level run: leaving the level drops it, pausing holds it.
function wait(ms) {
  const g = gen;
  return new Promise(ok => {
    const done = () => { if (g !== gen) return; if (pausedNow) waiting.push(done); else ok(); };
    timeScale === 0 ? done() : setTimeout(done, ms * timeScale);
  });
}
const live = () => [...grid.keys()].filter(i => grid[i]);
const plainOnes = () => mix(live().filter(i => !stuck(grid[i]) && !grid[i].special && grid[i].type !== KEY));
const stuck = t => t.chained || t.slimed;
const rnd = n => Math.floor(Math.random() * n);
function mix(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- tiles ---------- */
const CHAIN = '<svg viewBox="0 0 40 40"><g fill="none" stroke="#111" stroke-width="5" stroke-linecap="round"><path d="M3 11 29 37M37 11 11 37"/></g><g fill="none" stroke="#e8edf5" stroke-width="2.6" stroke-dasharray="4 2.4" stroke-linecap="round"><path d="M3 11 29 37M37 11 11 37"/></g><path d="M16.500 27v-3a3.500 3.500 0 0 1 7 0v3" fill="none" stroke="#111" stroke-width="4"/><path d="M16.500 27v-3a3.500 3.500 0 0 1 7 0v3" fill="none" stroke="#e8edf5" stroke-width="2.2"/><rect x="13" y="26" width="14" height="11" rx="2" fill="#ffc93c" stroke="#3d2700" stroke-width="1.500"/><circle cx="20" cy="31.500" r="1.700" fill="#3d2700"/></svg>';
function makeTile(type, special = null) {
  const el = document.createElement('div'), pic = document.createElement('div');
  pic.className = 'pic'; pic.style.backgroundImage = `url(${face(type)})`;
  el.className = 'tile' + (special ? ' sp ' + special : ''); el.appendChild(pic); board.appendChild(el);
  return { type, special, chained: false, slimed: false, el };
}
const WEB = '<svg viewBox="0 0 40 40"><g fill="none" stroke="#1c1430" stroke-width="3.400" opacity=".7"><path id="w" d="M2 2 38 38M38 2 2 38M20 0v40M0 20h40"/></g><g fill="none" stroke="#fff" stroke-width="1.500"><path d="M2 2 38 38M38 2 2 38M20 0v40M0 20h40M20 13l5 2 2 5-2 5-5 2-5-2-2-5 2-5zM20 6q5 4 10 4 0 5 4 10-4 5-4 10-5 0-10 4-5-4-10-4 0-5-4-10 4-5 4-10 5 0 10-4z"/></g></svg>';
const GOO = '<svg viewBox="0 0 40 40"><path d="M2 8Q2 2 9 2h22q7 0 7 6v16q0 5-3 5t-3-4q0-3-2.500-3T27 25v7q0 5-3.500 5T20 32v-5q0-3-2.500-3T15 27v3q0 4-3 4t-3-4v-4q0-3-2-3t-2 3-1.500 3T2 24z" fill="#7be02c" fill-opacity=".36" stroke="#b6ff5c" stroke-width="1.800"/><path d="M7 7q8-2.500 17-1" fill="none" stroke="#f1ffc9" stroke-width="2.400" stroke-linecap="round"/><circle cx="32" cy="12" r="2.500" fill="#d8ff7a"/><circle cx="9" cy="17" r="1.800" fill="#d8ff7a"/></svg>';
function cover(t, html) {
  const old = t.el.querySelector('.chain'); if (old) old.remove();
  if (html) { const d = document.createElement('div'); d.className = 'chain'; d.innerHTML = html; t.el.appendChild(d); }
}
function setChain(t, on, art = CHAIN) { t.chained = on; cover(t, on && art); }
function setSlime(t, on) { t.slimed = on; cover(t, on && GOO); if (on) t.el.lastChild.classList.add('goo'); }
const at = (r, c) => `translate(${c * S}px,${r * S}px)`;
function place(t, i) { t.el.style.transform = at(Math.floor(i / W), i % W); }
function slide(t, i, ms, fromRow, shown = 0) {
  const r = Math.floor(i / W), c = i % W, from = fromRow === undefined ? t.el.style.transform : at(fromRow, c);
  t.el.style.transform = at(r, c);
  if (timeScale) t.el.animate(shown > 0 ? [{ transform: from, opacity: 0 }, { opacity: 0, offset: shown * .7 }, { opacity: 1, offset: shown }, { transform: at(r, c), opacity: 1 }] : [{ transform: from }, { transform: at(r, c) }], { duration: ms, easing: fromRow === undefined ? 'ease-out' : 'cubic-bezier(.45,.05,.75,1)' });
}
function setGlass(i, n) { glass[i] = n; cellEls[i].className = 'cell' + (n ? ' ' + (cfg.boss ? 's' : 'g') + n : ''); }

/* ---------- finding matches ---------- */
function groups() {
  const seen = new Array(W * H).fill(false), same = (a, b) => grid[a] && grid[b] && grid[a].type === grid[b].type && grid[a].type !== KEY;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const i = r * W + c;
    if (c < W - 2 && same(i, i + 1) && same(i, i + 2)) seen[i] = seen[i + 1] = seen[i + 2] = true;
    if (r < H - 2 && same(i, i + W) && same(i, i + 2 * W)) seen[i] = seen[i + W] = seen[i + 2 * W] = true;
    if (c < W - 1 && r < H - 1 && same(i, i + 1) && same(i, i + W) && same(i, i + W + 1)) seen[i] = seen[i + 1] = seen[i + W] = seen[i + W + 1] = true;
  }
  const out = [];
  for (let s = 0; s < seen.length; s++) if (seen[s]) {
    const g = [], todo = [s]; seen[s] = false;
    while (todo.length) {
      const i = todo.pop(), c = i % W; g.push(i);
      for (const j of [c ? i - 1 : -1, c < W - 1 ? i + 1 : -1, i - W, i + W])
        if (j >= 0 && j < W * H && seen[j] && same(i, j)) { seen[j] = false; todo.push(j); }
    }
    out.push(g);
  }
  return out;
}
// Does the tile at i belong to a match? Only looks around i, so hints stay cheap.
function matchAt(i) {
  if (!grid[i] || grid[i].type === KEY) return false;
  const t = grid[i].type, r = Math.floor(i / W), c = i % W;
  const is = (y, x) => y >= 0 && x >= 0 && y < H && x < W && grid[y * W + x] && grid[y * W + x].type === t;
  const run = (dy, dx) => { let n = 0; for (let k = 1; is(r + dy * k, c + dx * k); k++) n++; return n; };
  if (run(0, 1) + run(0, -1) >= 2 || run(1, 0) + run(-1, 0) >= 2) return true;
  for (const y of [-1, 1]) for (const x of [-1, 1]) if (is(r + y, c) && is(r, c + x) && is(r + y, c + x)) return true;
  return false;
}
function swapData(a, b) { [grid[a], grid[b]] = [grid[b], grid[a]]; }
function validSwap(a, b) {
  const x = grid[a], y = grid[b];
  if (!x || !y || stuck(x) || stuck(y)) return false;
  if (x.special && y.special) return true;
  swapData(a, b); const ok = matchAt(a) || matchAt(b); swapData(a, b); return ok;
}
function allMoves() {
  const out = [];
  for (let i = 0; i < W * H; i++) {
    if (i % W < W - 1 && validSwap(i, i + 1)) out.push([i, i + 1]);
    if (i + W < W * H && validSwap(i, i + W)) out.push([i, i + W]);
  }
  return out;
}
function dealTypes(cells) {   // new types with no ready-made match and at least one move
  for (let n = 0; n < 200; n++) {
    for (const i of cells) {
      let k = 0; do { grid[i].type = rnd(cfg.types); } while (matchAt(i) && ++k < 30);
    }
    if (!groups().length && allMoves().length) break;
  }
  for (const i of cells) grid[i].el.firstChild.style.backgroundImage = `url(${face(grid[i].type)})`;
}

/* ---------- starting a level ---------- */
function startLevel(n) {
  gen++; waiting = []; closeCard = null; if (cfg) note(''); $('intro').hidden = true; pausedNow = false; setTrack(trackFor(n)); syncMusic(); pausedNow = false; stopFx();
  level = n; cfg = levelConfig(n); W = cfg.w; H = cfg.h;
  save.level = n; save.unlocked = Math.max(save.unlocked, n); store();
  score = 0; moves = cfg.moves; bossHp = cfg.hp; sinceAttack = 0; over = skipping = false; selected = -1;
  board.innerHTML = ''; grid = []; glass = []; cellEls = []; disarm();
  need = cfg.collect.map(([type, n]) => ({ type, n, of: n })); keysLeft = cfg.keys; slimeHit = false; furious = false; lives = cfg.boss && cfg.boss.lives || 0;
  const shape = cfg.shape && SHAPES[cfg.shape];
  hole = []; cols = Array.from({ length: W }, () => []);
  for (let i = 0; i < W * H; i++) { hole[i] = !!shape && shape[Math.floor(i / W)][i % W] !== '#'; if (!hole[i]) cols[i % W].push(Math.floor(i / W)); }
  field.classList.toggle('shaped', !!shape); 
  const run = i => { let a = i, b = i; while (a % W && !hole[a - 1]) a--; while (b % W < W - 1 && !hole[b + 1]) b++; return b - a + 1; };
  const glassy = i => cfg.goal === 'glass' && !hole[i] && run(i) >= 3;   // no glass where only vertical matches can reach
  for (let i = 0; i < W * H; i++) {
    const c = document.createElement('div'); board.appendChild(c); cellEls.push(c); setGlass(i, glassy(i) ? 1 : 0);
    if (hole[i]) c.className = 'cell void';
  }
  const spots = mix([...Array(W * H).keys()].filter(i => !hole[i]));
  spots.filter(glassy).slice(0, cfg.double).forEach(i => setGlass(i, 2));
  for (const i of spots) grid[i] = makeTile(0);
  for (let i = 0; i < W * H; i++) if (hole[i]) grid[i] = null;
  mix(cols.map((v, c) => v[0] * W + c).filter(i => i < W * 2 && i % W && i % W < W - 1 && cols[i % W].length === cols[i % W][cols[i % W].length - 1] - cols[i % W][0] + 1)).slice(0, cfg.keys).forEach(i => { grid[i].el.remove(); grid[i] = makeTile(KEY); });
  const free = mix(spots).filter(i => grid[i].type !== KEY);
  free.slice(0, cfg.chains).forEach(i => setChain(grid[i], true));
  free.filter(i => Math.floor(i / W) >= H / 3).slice(0, cfg.slime).forEach(i => setSlime(grid[i], true));
  dealTypes(free);
  glassTotal = glass.reduce((a, b) => a + b, 0);
  cursor = -1;
  $('logo').hidden = !!cfg.boss; $('boss').hidden = !cfg.boss; $('boss').className = '';
  if (cfg.boss) { $('boss-img').src = bossFace(cfg.boss); $('boss-name').textContent = cfg.boss.name; }
  $('goal-text').innerHTML = cfg.goal === 'collect' ? need.map(q => `<img src="${face(q.type)}" alt="${TYPES[q.type]}"><b></b>`).join('') : '';
  layout(); hudUpdate();
  if (timeScale) grid.forEach((t, i) => t && t.el.animate([{ transform: at(Math.floor(i / W) - H, i % W), opacity: cols[i % W][0] ? 0 : 1 }, { opacity: cols[i % W][0] ? 0 : 1, offset: .6 }, { transform: at(Math.floor(i / W), i % W), opacity: 1 }], { duration: 420, delay: (i % W) * 25, easing: 'cubic-bezier(.3,.9,.5,1.05)', fill: 'backwards' }));
  let info = n !== toldLevel && cfg.intro;       // not again when retrying the same level
  if (!info && !cfg.intro && n > 1 && !save.sawBoost) info = INTRO.boosters;
  if (started && info && timeScale) {
    if (info === INTRO.boosters) { save.sawBoost = true; store(); } else toldLevel = n;
    const g = gen; busy = true;
    if (info.boss) sfx('roar');
    card(info, 'Start').then(() => { if (g === gen) { busy = false; armHint(); } });
    return;
  }
  busy = false; armHint();
}
function layout() {
  const land = matchMedia('(orientation:landscape)').matches;
  (land ? $('hud') : $('machine')).appendChild($('boost'));
  const hud = $('hud').getBoundingClientRect();
  const app = $('app'), cs = getComputedStyle(app), padX = parseFloat(cs.paddingLeft) * 2, padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const availW = app.clientWidth - padX - 8 - (land ? hud.width + parseFloat(cs.columnGap) : 0);
  const availH = app.clientHeight - padY - 50 - 8 - (land ? 0 : hud.height + 6 + 50);
  // Small boards don't need giant tiles, except on big screens.
  S = Math.max(20, Math.floor(Math.min(availW / W, availH / H, Math.max(84, innerHeight / 9))));
  board.style.setProperty('--s', S + 'px');
  board.style.width = S * W + 8 + 'px'; board.style.height = S * H + 8 + 'px';
  field.style.width = S * W + 8 + 'px';
  $('machine').style.width = Math.max(S * W + 8, Math.min(330, availW + 8)) + 'px'; 
  const valid = [...hole.keys()].filter(i => !hole[i]);
drawPlate(valid); paintGlass();
  cellEls.forEach((c, i) => { c.style.transform = at(Math.floor(i / W), i % W); });
  grid.forEach((t, i) => t && place(t, i));
  const d = lite ? 1 : Math.min(devicePixelRatio || 1, 1.5); fx.width = innerWidth * d; fx.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0);
  const mid = e => { const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, b = board.getBoundingClientRect();
  spot = { x: b.left + 4, y: b.top + 4, coils: [mid($('coil-l').firstChild), mid($('coil-r').firstChild)] };
  drawCursor();
}
let spot = { x: 0, y: 0, coils: [[0, 0], [0, 0]] };      // measured once per layout, not once per spark
function drawPlate(valid) {    // the frame of a shaped board, drawn once as a single picture
  const c = $('plate'), d = Math.min(devicePixelRatio || 1, 2), m = 14; c.hidden = !cfg.shape; if (!cfg.shape) { c.width = c.height = 1; return; }
  const w = S * W + 8 + m * 2, h = S * H + 8 + m * 2, x = c.getContext('2d'); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; c.style.left = c.style.top = -m + 'px';
  x.scale(d, d);
  const all = grow => { x.beginPath(); for (const i of valid) x.rect(m + 4 + i % W * S - grow, m + 4 + Math.floor(i / W) * S - grow, S + grow * 2, S + grow * 2); x.fill(); };
  x.shadowColor = '#4caf50'; x.shadowBlur = 9 * d; x.fillStyle = '#4b4f5b'; all(4); x.shadowBlur = 0; all(4); x.fillStyle = '#120d22'; all(.5);
}
let glassSize = 0;
function paintGlass() {        // glass and stone as ready-made pictures, much cheaper than live glows
  const d = Math.min(devicePixelRatio || 1, 2), n = Math.round(S * d); if (n === glassSize) return; glassSize = n;
  const make = (fill, edge, inner, extra) => {
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), p = d, z = n - 2 * p, R = z * .16;
    const box = g => { x.beginPath(); x.moveTo(p + g + R, p + g); x.arcTo(p + z - g, p + g, p + z - g, p + z - g, R); x.arcTo(p + z - g, p + z - g, p + g, p + z - g, R); x.arcTo(p + g, p + z - g, p + g, p + g, R); x.arcTo(p + g, p + g, p + z - g, p + g, R); x.closePath(); };
    box(0); x.save(); x.clip(); x.fillStyle = fill; x.fillRect(0, 0, n, n); if (extra) extra(x);
    x.strokeStyle = inner; for (let k = 5; k > 0; k--) { x.globalAlpha = .13; x.lineWidth = n * .07 * k; box(0); x.stroke(); }
    x.globalAlpha = 1; x.restore(); x.strokeStyle = edge; x.lineWidth = (extra ? 3 : 1.6) * d; box(x.lineWidth / 2); x.stroke(); return `url(${c.toDataURL()})`;
  };
  const shine = x => { const g = x.createLinearGradient(0, 0, n * .5, n * .5); g.addColorStop(0, '#ffffff40'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, n, n); };
  const bars = a => x => { shine(x); x.strokeStyle = a; x.lineWidth = n * .1; for (let k = -1; k < 2; k += .36) { x.beginPath(); x.moveTo(n * k, n); x.lineTo(n * (k + 1), 0); x.stroke(); } };
  document.documentElement.style.setProperty('--g1', make('rgba(64,190,84,.42)', '#86f79a', '#55f070')); document.documentElement.style.setProperty('--g2', make('rgba(35,160,215,.58)', '#a6ecff', '#7fe3ff', bars('#ffffff2b')));
  document.documentElement.style.setProperty('--s1', make('#74747f', '#c6c6d4', '#3b3b48', bars('#ffffff12')));
}
addEventListener('resize', () => cfg && layout());
function hudUpdate() {
  $('level').textContent = level; $('score').textContent = score.toLocaleString();
  $('best').textContent = Math.max(score, save.best[level] || 0).toLocaleString();
  $('moves').textContent = moves; $('moves').classList.toggle('low', moves <= 5 && !over);
  let part, text = '';
  $('goal').classList.toggle('boss', !!cfg.boss);
  if (cfg.boss) {
    part = bossHp / cfg.hp; text = `Boss ${Math.max(0, bossHp)}/${cfg.hp}`;
    $('boss-next').textContent = `Attacks in ${Math.max(1, attackEvery() - sinceAttack)}`; $('boss').classList.toggle('furious', furious);
  } else if (cfg.goal === 'glass') {
    const left = glass.reduce((a, b) => a + b, 0); part = 1 - left / glassTotal; text = `Glass left: ${left}`;
  } else if (cfg.goal === 'collect') {
    part = 1 - need.reduce((a, q) => a + q.n, 0) / need.reduce((a, q) => a + q.of, 0);
    $('goal-text').querySelectorAll('b').forEach((b, i) => { b.textContent = need[i].n || '✓'; });
  } else if (cfg.goal === 'key') { part = 1 - keysLeft / cfg.keys; text = `Keys found: ${cfg.keys - keysLeft}/${cfg.keys}`; }
  else { const left = slimes().length; part = 1 - Math.min(1, left / cfg.slime); text = `Slime left: ${left}`; }
  if (text) $('goal-text').textContent = text;
  boostUpdate();
  $('goal-fill').style.transform = `scaleX(${Math.max(0, part)})`;
}

const slimes = () => live().filter(i => grid[i].slimed);
const attackEvery = () => BOSS_EVERY - (furious ? 1 : 0);
function goalDone() {
  return { boss: () => bossHp <= 0, glass: () => !glass.some(Boolean), collect: () => need.every(q => !q.n), key: () => !keysLeft, slime: () => !slimes().length }[cfg.goal]();
}

/* ---------- playing a move ---------- */
async function trySwap(a, b) {
  if (busy || over || pausedNow) return;
  clearHint(); select(-1);
  if (b < 0 || !grid[a] || !grid[b]) return;
  disarm(); busy = true; sfx('swipe');
  if (stuck(grid[a]) || stuck(grid[b])) { shake(grid[a]); shake(grid[b]); await wait(200); busy = false; armHint(); return; }
  const ok = validSwap(a, b);
  swapData(a, b); slide(grid[a], a, 150); slide(grid[b], b, 150); await wait(160);
  if (!ok) {
    swapData(a, b); slide(grid[a], a, 150); slide(grid[b], b, 150); await wait(160);
    busy = false; armHint(); return;
  }
  moves--; slimeHit = false; hudUpdate();
  await resolve(a, b);
  await afterMove();
}
function shake(t) { t.el.firstChild.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 90, iterations: 2 }); }

async function resolve(a, b) {
  let combo = 0, total = 0, reacted = false;
  if (a !== undefined && grid[a].special && grid[b].special) {
    const area = pairBlast(a, b), kinds = grid[a].special + grid[b].special;
    grid[a].special = grid[b].special = null; combo = 1;
    quake(); sfx('bigboom'); bolts([b]);
    if (kinds.includes('row') || kinds.includes('col')) beams(b);
    total += await clear(area, [], 2); await fall();
  }
  for (;;) {
    if (dropKeys()) { hudUpdate(); await wait(260); await fall(); continue; }
    const gs = groups();
    if (!gs.length) {
      if (total >= CHAIN_REACTION && !reacted) {
        reacted = true;
        const kinds = [...new Set(live().map(i => grid[i].type).filter(t => t !== KEY))], k = kinds[rnd(kinds.length)];
        const hit = mix(live().filter(i => grid[i].type === k));
        banner('CHAIN REACTION!');
        for (const i of hit) { sfx('zap'); bolts([i]); grid[i].el.style.filter = 'brightness(2.5)'; await wait(55); }
        await clear(new Set(hit), [], 2); await fall(); continue;
      }
      break;
    }
    combo++;
    const hit = new Set(), born = [];
    let bonus = 0;
    for (const g of gs) {
      g.forEach(i => hit.add(i)); bonus += Math.max(0, g.length - 3) * 20;
      const sp = specialFor(g);
      if (sp) born.push({ i: g.includes(b) ? b : g.includes(a) ? a : g[g.length >> 1], sp, type: grid[g[0]].type });
    }
    if (combo > 1) banner(`COMBO x${combo}`);
    a = b = undefined;
    addScore(bonus * combo);
    total += await clear(hit, born, combo); await fall();
  }
}
function dropKeys() {          // a key in the lowest cell of its column is collected
  let n = 0;
  cols.forEach((v, c) => {
    const i = v[v.length - 1] * W + c, t = grid[i]; if (!t || t.type !== KEY) return;
    n++; keysLeft--; grid[i] = null; sparks(i, '#ffe27a'); sparks(i, '#ffffff'); addScore(250);
    if (timeScale) t.el.animate([{ scale: 1 }, { scale: 1.7, offset: .4 }, { scale: 0, opacity: 0 }], { duration: 420, fill: 'forwards' }).onfinish = () => t.el.remove(); else t.el.remove();
  });
  if (n) { sfx('key'); banner('KEY FOUND!'); buzz(40); }
  return n;
}
function specialFor(g) {
  if (g.length < 4) return null;
  const set = new Set(g); let across = 1, down = 1;
  for (const i of g) {
    let n = 1; while (set.has(i + n) && (i % W) + n < W) n++; across = Math.max(across, n);
    n = 1; while (set.has(i + n * W)) n++; down = Math.max(down, n);
  }
  if (g.length >= 5) return 'bomb';
  return across === 4 ? 'row' : down === 4 ? 'col' : null;
}
function blast(i, kind) {
  const r = Math.floor(i / W), c = i % W, out = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (kind === 'row' ? y === r : kind === 'col' ? x === c : Math.abs(y - r) <= 1 && Math.abs(x - c) <= 1) out.push(y * W + x);
  return out;
}
function pairBlast(a, b) {
  const r = Math.floor(b / W), c = b % W, bombs = (grid[a].special === 'bomb') + (grid[b].special === 'bomb'), out = new Set([a, b]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dy = Math.abs(y - r), dx = Math.abs(x - c);
    if (bombs === 2 ? dy <= 2 && dx <= 2 : bombs === 1 ? dy <= 1 || dx <= 1 : dy === 0 || dx === 0) out.add(y * W + x);
  }
  return out;
}
// Clears a set of cells (setting off any specials among them); returns how many went.
async function clear(hit, born, mult) {
  const todo = [...hit];
  while (todo.length) {
    const i = todo.pop(), t = grid[i];
    if (!t || !t.special) continue;
    const kind = t.special; t.special = null;
    sfx(kind === 'bomb' ? 'bomb' : 'zap'); buzz(kind === 'bomb' ? 45 : 20); if (kind === 'bomb') { quake(); ring(i); } else beams(i, kind);
    for (const j of blast(i, kind)) if (!hit.has(j)) { hit.add(j); todo.push(j); }
  }
  let broke = false, n = 0, hurt = 0;
  for (const i of hit) {
    const t = grid[i]; if (!t || t.type === KEY) continue; n++;
    if (cfg.boss && !glass[i] && t.type !== cfg.boss.immune) hurt++;
    if (t.slimed) slimeHit = true;
    const q = need.find(q => q.type === t.type); if (q && q.n) q.n--;
    if (glass[i]) { broke = true; shards(i); setGlass(i, glass[i] - 1); }
    sparks(i, colorOf(t)); grid[i] = null;
    if (timeScale) t.el.animate([{ scale: 1, opacity: 1 }, { scale: 1.25, opacity: 1, offset: .35 }, { scale: 0, opacity: 0 }], { duration: 190, fill: 'forwards' }).onfinish = () => t.el.remove();
    else t.el.remove();
  }
  sfx(broke ? 'match' : 'plok', Math.min(1.6, 1 + (mult - 1) * 0.1));
  addScore(n * 10 * mult);
  if (hurt) { bossHp = Math.max(0, bossHp - hurt); buzz(15); $('boss').classList.remove('hit'); void $('boss').offsetWidth; $('boss').classList.add('hit'); }
  for (const s of born) if (!grid[s.i]) {
    const t = grid[s.i] = makeTile(s.type, s.sp); place(t, s.i);
    if (timeScale) t.el.animate([{ scale: 0 }, { scale: 1.3 }, { scale: 1 }], { duration: 260 });
  }
  hudUpdate(); await wait(190); return n;
}
async function fall() {
  let far = 0;
  cols.forEach((v, c) => {       // v lists the real rows of this column, so gaps are skipped
    let to = v.length - 1;
    for (let k = to; k >= 0; k--) {
      const t = grid[v[k] * W + c]; if (!t) continue;
      if (k !== to) { const d = v[to] - v[k]; grid[v[to] * W + c] = t; grid[v[k] * W + c] = null; slide(t, v[to] * W + c, 90 + 45 * d, v[k]); far = Math.max(far, d); }
      to--;
    }
    for (let k = to; k >= 0; k--) {
      const from = v[0] - (to + 1 - k), d = v[k] - from, t = grid[v[k] * W + c] = makeTile(rnd(cfg.types));
      slide(t, v[k] * W + c, 90 + 45 * d, from, v[0] ? Math.min(.95, (v[0] - from) / d) : 0); far = Math.max(far, d);
    }
  });
  await wait(far ? 110 + 45 * far : 0);
}
function addScore(n) { score += n; $('score').textContent = score.toLocaleString(); }

async function afterMove(counted = true) {
  if (cfg.boss && bossHp <= 0 && lives > 0) {
    lives--; bossHp = Math.round(cfg.hp * 0.3); sinceAttack = 0; furious = true; hudUpdate(); quake(); buzz([80, 60, 80]);
    sfx('roar'); await wait(400); await card({ boss: cfg.boss, title: 'Nine lives!', lines: [`${cfg.boss.name} gets back up with ${bossHp} health, and she's furious.`, `She now attacks every ${attackEvery()} moves. Beat her once more!`] }, 'Keep fighting');
  }
  if (goalDone()) return win();
  if (cfg.boss && !furious && bossHp <= cfg.hp * FURIOUS) { furious = true; hudUpdate(); quake(); sfx('roar'); await wait(400); await card({ boss: cfg.boss, title: `${cfg.boss.name} is furious!`, lines: [`Attacks now come every ${attackEvery()} moves and hit harder.`] }, 'Keep fighting'); }
  if (counted && moves > 0) {
    if (cfg.boss && ++sinceAttack >= attackEvery()) { sinceAttack = 0; await bossAttack(); }
    if (cfg.goal === 'slime' && !slimeHit) await spreadSlime();
    hudUpdate(); if (goalDone()) return win();
  }
  if (moves <= 0) return lose();
  if (!allMoves().length) await reshuffle();
  busy = false; armHint();
}
async function spreadSlime() {
  const edge = [];
  for (const i of slimes()) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const j = neighbour(i, x, y); if (j >= 0 && grid[j] && !stuck(grid[j]) && grid[j].type !== KEY) edge.push(j);
  }
  if (!edge.length) return;
  const t = grid[edge[rnd(edge.length)]]; setSlime(t, true); sfx('squelch');
  if (timeScale) t.el.lastChild.animate([{ scale: 0 }, { scale: 1.25 }, { scale: 1 }], { duration: 320 });
  await wait(220);
}
const ATTACK_SOUND = { web: 'web', bite: 'bite', scramble: 'ghost', heal: 'heal', infect: 'groan', pounce: 'hiss', bury: 'stone', slime: 'spit' };
async function bossAttack() {
  const b = cfg.boss, more = furious ? 1 : 0;
  toast(`<b>${b.name}</b>${b.says}`, 2000); quake(); sfx(ATTACK_SOUND[b.attack] || 'zap'); buzz([60, 40, 60]);
  if (timeScale) $('boss-img').animate([{ scale: 1 }, { scale: 1.5 }, { scale: 1 }], { duration: 450 });
  await wait(500);
  const plain = plainOnes(), strike = list => { bossBolts(list); return list; };
  if (b.attack === 'web') strike(plain.slice(0, 3 + more)).forEach(i => setChain(grid[i], true, WEB));
  if (b.attack === 'slime') strike(plain.slice(0, 3 + more)).forEach(i => setSlime(grid[i], true));
  if (b.attack === 'bite') moves = Math.max(1, moves - 1 - more);
  if (b.attack === 'heal') bossHp = Math.min(cfg.hp, bossHp + 5 + more * 2);
  if (b.attack === 'bury') strike(plain.slice(0, 6 + more * 2)).forEach(i => setGlass(i, 1));
  if (b.attack === 'infect') { const p = strike(plain.filter(i => grid[i].type).slice(0, 5 + more * 2)); p.forEach(i => { grid[i].type = 0; grid[i].el.firstChild.style.backgroundImage = `url(${face(0)})`; }); }
  const prey = b.attack === 'pounce' ? mix(live().filter(i => grid[i].special)).slice(0, 2 + more) : [];
  strike(prey).forEach(i => { grid[i].special = null; grid[i].el.className = 'tile'; });
  if (b.attack === 'scramble' || (b.attack === 'pounce' && !prey.length)) await scramble(strike(plain.slice(0, 14 + more * 6)));
  hudUpdate(); await wait(500);
  if (groups().length) await resolve();
}
// The boss picks up monsters and throws them to new spots. Every spot gets a different
// monster than before (most of them), and the result never leaves a ready-made match or a stuck board.
async function scramble(cells) {
  const step = Math.min(25, 600 / Math.max(1, cells.length));   // a whole board still takes about a second
  for (let n = 0; n < 900; n++) {
    const to = mix([...cells]);
    if (n < 400 && to.filter((j, k) => grid[j].type === grid[cells[k]].type).length > cells.length / 4) continue;   // most spots must change (relaxed if that's hard)
    const old = cells.map(i => grid[i]);
    to.forEach((j, k) => { grid[j] = old[k]; });
    if (groups().length || !allMoves().length) { cells.forEach((i, k) => { grid[i] = old[k]; }); continue; }
    if (timeScale) to.forEach((j, k) => {
      const t = old[k], from = t.el.style.transform; t.el.style.transform = at(Math.floor(j / W), j % W); t.el.style.zIndex = 5;
      t.el.animate([{ transform: from }, { transform: `${from} translateY(${-S * .6}px)`, offset: .25 }, { transform: t.el.style.transform }], { duration: 650, delay: k * step, easing: 'ease-in-out' });
      t.el.firstChild.animate([{ rotate: '0deg', scale: 1 }, { rotate: '200deg', scale: 1.35, filter: 'drop-shadow(0 0 8px #c58bff)', offset: .5 }, { rotate: '360deg', scale: 1 }], { duration: 650, delay: k * step });
      setTimeout(() => { t.el.style.zIndex = ''; }, 700 + k * step);
    }); else to.forEach((j, k) => place(old[k], j));
    sfx('shuffle'); await wait(700 + cells.length * step); return;
  }
  dealTypes(cells);              // very crowded board: change the monsters in place instead
  if (timeScale) cells.forEach(i => grid[i].el.firstChild.animate([{ scale: 1 }, { scale: 0, offset: .5 }, { scale: 1 }], { duration: 400 }));
  await wait(400);
}
async function reshuffle() {
  toast('<b>No more matches!</b>Shuffling the board...', 1300); await wait(900);
  await shuffleTiles();
  await wait(200); if (groups().length) await resolve();
}
async function shuffleTiles() {
  const all = mix(live());
  for (let k = 0; k < Math.min(all.length, 18); k += 6) { bolts(all.slice(k, k + 3)); await wait(60); }
  all.forEach(i => grid[i].chained && setChain(grid[i], false));
  // The monsters fly to new spots, like in the Grand Phantom fight. Keys and slimed monsters stay put.
  const movable = () => live().filter(i => grid[i].type !== KEY && !grid[i].slimed);
  await scramble(movable());
  for (let n = 0; n < 6 && !allMoves().length; n++) {   // too much slime to move: wash some of it off
    const s = mix(slimes()); s.slice(0, Math.ceil(s.length / 2)).forEach(i => setSlime(grid[i], false));
    await scramble(movable());
  }
}

/* ---------- winning and losing ---------- */
async function win() {
  over = true; clearHint(); disarm(); sfx('win'); buzz([40, 50, 40, 50, 120]); hudUpdate();
  const stars = starsFor(moves, cfg.moves), order = mix(live()), bonus = moves * 100, base = score;
  toast(`<b>${cfg.boss ? cfg.boss.name + ' defeated!' : 'Laboratory cleared!'}</b>Tap to skip`, 1500);
  // Lightning clears the board in about 2.5 seconds, whatever its size.
  const step = Math.max(1, Math.ceil(order.length / 28));
  for (let k = 0; k < order.length && !skipping; k += step) {
    const now = order.slice(k, k + step); if (k % (step * 2) === 0) sfx('zap'); bolts(now);
    for (const i of now) { sparks(i, colorOf(grid[i])); grid[i].el.style.visibility = 'hidden'; }
    score = base + Math.round(bonus * Math.min(1, (k + step) / order.length)); hudUpdate(); await wait(80);
  }
  score = base + bonus; hudUpdate(); live().forEach(i => { grid[i].el.style.visibility = 'hidden'; });
  const old = save.best[level] || 0, record = score > old;
  save.best[level] = Math.max(old, score); save.stars[level] = Math.max(save.stars[level] || 0, stars);
  save.unlocked = Math.max(save.unlocked, level + 1); save.level = level + 1; store();
  await wait(skipping ? 0 : 350);
  endCard(true, stars, `Score <b>${score.toLocaleString()}</b>${record && old ? ' - new best!' : ''}<br>${moves} moves left: +${bonus.toLocaleString()} bonus`);
}
async function lose() {
  over = true; clearHint(); disarm(); hudUpdate(); sfx('lose');
  const near = { boss: () => `${cfg.boss.name} had ${bossHp} health left.`, glass: () => `Glass left to break: ${glass.reduce((a, b) => a + b, 0)}`,
    collect: () => 'Still to catch: ' + need.filter(q => q.n).map(q => `${q.n} <img class="mini" src="${face(q.type)}" alt="${TYPES[q.type]}">`).join(' '),
    key: () => `Keys still to find: ${keysLeft}`, slime: () => `Slime left to clean: ${slimes().length}` }[cfg.goal]();
  if (score > (save.best[level] || 0)) { save.best[level] = score; store(); }
  await wait(400); endCard(false, 0, near);
}
function endCard(won, stars, text) {
  $('end-title').textContent = won ? (cfg.boss ? 'Boss defeated!' : `Level ${level} cleared!`) : 'Out of power!';
  $('stars').hidden = !won;
  if (won) for (let n = 1; n <= stars; n++) setTimeout(() => sfx('star', [1, 1.12, 1.26][n - 1]), (n * .18 + .2) * 1000);
  $('stars').innerHTML = [1, 2, 3].map(n => `<i class="${n <= stars ? 'on' : ''}" style="animation-delay:${n * .18}s">★</i>`).join('');
  $('end-text').innerHTML = text;
  $('end-main').textContent = won ? `Level ${level + 1}` : 'Try again';
  $('end-main').onclick = () => { hide('end'); startLevel(won ? level + 1 : level); };
  $('end-again').hidden = !won;
  $('end-more').hidden = won || !canUse('moves');
  $('end-more').textContent = `Keep going: +5 moves (${price('moves')})`;
  $('end-more').onclick = () => { if (!pay('moves')) return; hide('end'); sfx('powerup'); moves += 5; over = false; busy = true; hudUpdate(); afterMove(false); };
  show('end', 'end-main');
}

/* ---------- hints, messages ---------- */
function clearHint() { clearTimeout(hintTimer); board.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); }
function armHint() {
  clearHint(); if (!started || !timeScale) return;
  hintTimer = setTimeout(() => {
    if (busy || over || pausedNow) return;
    const m = allMoves(); if (m.length) m[rnd(m.length)].forEach(i => grid[i].el.classList.add('hint'));
  }, 10000);
}
/* ---------- instruction cards: they stay until tapped ---------- */
let toldLevel = 0, closeCard = null;
const art = (type, cover = '', cell = '', cls = '') => `<div class="demo">${cell && `<div class="cell ${cell}"></div>`}<div class="tile ${cls}"><div class="pic" style="background-image:url(${face(type)})"></div>${cover && `<div class="chain">${cover}</div>`}</div></div>`;
const tool = k => `<div class="demo tool">${$('b-' + k).querySelector('svg').outerHTML}</div>`;
const DEMO = {
  glass: () => art(0, '', 'g1') + art(0, '', 'g1') + art(0, '', 'g1'), double: () => art(5, '', 'g2') + '<span>→</span>' + art(5, '', 'g1') + '<span>→</span>' + art(5),
  chain: () => art(4, CHAIN), web: () => art(4, WEB), slime: () => art(1, GOO), stone: () => art(2, '', 's1'), key: () => art(KEY), hunt: () => art(4) + art(6),
  zapper: () => art(5, '', '', 'sp row'), bomb: () => art(4, '', '', 'sp bomb'), pair: () => art(5, '', '', 'sp col') + art(4, '', '', 'sp bomb'),
  square: () => art(1).repeat(4), hammer: () => tool('hammer') + tool('shuffle') + tool('moves'),
};
function card(info, button) {
  if (!timeScale) return Promise.resolve();
  const old = $('toast'); if (old) old.remove(); clearHint();
  $('intro-art').innerHTML = info.boss ? `<img src="${bossFace(info.boss)}" alt="">` : DEMO[info.demo]();
  $('intro-title').textContent = info.title; $('intro-text').innerHTML = info.lines.map(l => `<p>${l}</p>`).join(''); $('intro-ok').textContent = button;
  show('intro', 'intro-ok'); $('intro').scrollTop = 0;
  const from = performance.now();
  return new Promise(ok => { closeCard = () => { if (performance.now() - from < 450) return; closeCard = null; hide('intro'); ok(); }; });   // ignores a stray double tap
}
$('intro').addEventListener('click', () => closeCard && closeCard());

/* ---------- how to play ---------- */
function helpScreen(back) {
  const row = (d, t, x) => `<div class="demos${d === 'glass' ? ' trio' : ''}">${typeof d === 'string' ? DEMO[d]() : d()}</div><div><b>${t}</b><br>${x}</div>`, sec = (t, ...rows) => `<h3>${t}</h3><div class="guide">${rows.join('')}</div>`;
  const met = BOSSES.map((b, i) => save.unlocked >= (i + 1) * 5
    ? row(() => `<img src="${bossFace(b)}" alt="">`, `${b.name} (level ${(i + 1) * 5})`, `${b.does} ${b.tip}`)
    : row(() => '<div class="demo unknown">?</div>', `Level ${(i + 1) * 5}`, 'Reach this level to find out who is waiting.'));
  $('help-body').innerHTML =
    sec('The basics', row('glass', 'Match 3', 'Swipe a monster to swap it with its neighbour, or tap one and then the other. Three or more in a line clears them.'),
      row('square', '2×2 squares', 'Four of the same monster in a square also counts as a match.'),
      row(() => '<div class="demo unknown">↺</div>', 'Free mistakes', "A swap that matches nothing slides back and doesn't cost a move. Wait 10 seconds for a hint.")) +
    sec('Special monsters', row('zapper', 'Zapper', 'Match 4 in a line. When it clears, it zaps the whole row or column its lights run along.'),
      row('bomb', 'Bomb', 'Match 5 or more together. It blows up everything around it.'),
      row('pair', 'Swap two specials', 'Two Zappers clear a row and a column. A Zapper and a Bomb clear 3 rows and 3 columns. Two Bombs clear a 5×5 square.'),
      row(() => '<div class="demo unknown">⚡</div>', 'Chain reaction', `Clear ${CHAIN_REACTION} or more in one move and lightning strikes every monster of one kind.`)) +
    sec('Boosters', row(() => tool('hammer'), `Hammer (${COST.hammer}★)`, "Smashes one monster you choose. It doesn't use a move."),
      row(() => tool('shuffle'), `Shuffle (${COST.shuffle}★)`, 'Mixes up the whole board and breaks any chains or webs.'),
      row(() => tool('moves'), `+5 moves (${COST.moves}★)`, 'Five extra moves. You can also buy these after you run out.'),
      row(() => '<div class="demo unknown star">★</div>', 'Paying for them', 'The first of each is free, then you spend stars. Tap a booster once to pick it, then again to use it. For the hammer, tap a monster.')) +
    sec('Goals', row('glass', 'Break the glass', 'Clear a monster on every glass tile. Blue striped glass takes two hits.'),
      row('hunt', 'Monster hunt', 'Clear the number of monsters shown above the board.'),
      row('key', 'Find the keys', 'Clear the monsters below each key until it drops to the bottom.'),
      row('slime', 'Clean the slime', 'Clear every slimed monster. Slime spreads after any move that cleans none.')) +
    sec('Things in your way', row('chain', 'Chains and webs', "These monsters can't be moved. Match them where they sit, or blast them."),
      row('stone', 'Stone', 'Only in the Gravekeeper fight. Break the stone first, then hit that tile again to hurt him.')) +
    sec('Stars and score', row(() => '<div class="demo unknown star">★</div>', 'Earning stars', 'Finish with at least 35% of your moves left for 3 stars, or 15% for 2. Replay a level to improve; only extra stars are added.'),
      row(() => '<div class="demo unknown">+</div>', 'Scoring', 'Combos multiply your points, and each move left over is worth 100.')) +
    sec('Bosses', row(() => '<div class="demo unknown">!</div>', 'Every 5 levels', `Each monster you clear does 1 damage. Bosses attack every ${BOSS_EVERY} moves, and every ${BOSS_EVERY - 1} once they drop to ${FURIOUS * 100}% health.`), ...met);
  $('help-back').onclick = () => { hide('help'); show(back); const m = $(back).querySelector('.btn.main'); if (m) m.focus({ preventScroll: true }); };
  $(back).hidden = true; show('help', 'help-back'); $('help').scrollTop = 0;
}
let toastTimer = 0;
function toast(html, ms) {
  let t = $('toast'); if (t) t.remove(); if (!timeScale) return;
  t = document.createElement('div'); t.id = 'toast'; t.innerHTML = html; $('machine').appendChild(t);
  t.addEventListener('pointerdown', ev => { ev.stopPropagation(); t.remove(); });
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), ms);
}
function banner(text) {
  if (!timeScale) return;
  const d = document.createElement('div'); d.className = 'combo'; d.textContent = text; field.appendChild(d); setTimeout(() => d.remove(), 900);
}
function quake() { field.classList.remove('quake'); void field.offsetWidth; field.classList.add('quake'); }

/* ---------- boosters ---------- */
const canUse = k => save.free[k] > 0 || wallet() >= COST[k];
const price = k => save.free[k] > 0 ? 'free' : COST[k] + '★';
function pay(k) {
  if (!canUse(k)) return false;
  if (save.free[k] > 0) save.free[k]--; else save.spent += COST[k];
  store(); return true;
}
function boostUpdate() {
  $('wallet').textContent = `★ ${wallet()}`;
  for (const k in COST) { const b = $('b-' + k); b.querySelector('small').textContent = price(k); b.classList.toggle('poor', !canUse(k)); b.classList.toggle('armed', armed === k); }
  if (!noteTimer) note(armed ? ARMED[armed] : '');
}
// Booster instructions go in the bar above the board, never over the monsters.
const ARMED = { hammer: '🔨 Tap a monster to smash it', shuffle: 'Tap Shuffle again to use it', moves: 'Tap +5 again to add moves' };
let noteTimer = 0;
function note(text, ms) {
  const n = $('goal-note'); n.textContent = text; n.hidden = !text;
  clearTimeout(noteTimer); noteTimer = 0;
  if (ms) noteTimer = setTimeout(() => { noteTimer = 0; note(armed ? ARMED[armed] : ''); }, ms);
}
function disarm() { if (armed) { armed = ''; if (cfg) boostUpdate(); } }
function useBooster(k) {       // first tap explains it, second tap uses it, so stars aren't spent by accident
  if (busy || over || pausedNow) return;
  select(-1); clearHint();
  if (!canUse(k)) { armHint(); return note(`Needs ${COST[k]}★. Win levels with 3 stars to earn more`, 2600); }
  if (armed !== k) {
    armed = k; note(''); boostUpdate(); armHint(); return;
  }
  if (k === 'hammer') { disarm(); return armHint(); }
  if (!pay(k)) return; disarm();
  if (k === 'moves') { moves += 5; hudUpdate(); banner('+5 MOVES'); sfx('powerup'); return armHint(); }
  busy = true; hudUpdate();
  (async () => { await shuffleTiles(); await wait(150); await resolve(); await afterMove(false); })();
}
async function smash(i) {
  if (!grid[i] || grid[i].type === KEY) { if (grid[i]) shake(grid[i]); return; }
  if (!pay('hammer')) return;
  disarm(); clearHint(); busy = true; sfx('hammer'); setTimeout(() => { quake(); buzz(50); ring(i); }, 170 * timeScale);
  const d = document.createElement('div'); d.className = 'smash'; d.innerHTML = $('b-hammer').querySelector('svg').outerHTML; board.appendChild(d);
  d.style.transform = at(Math.floor(i / W), i % W); await wait(230); d.remove();
  await clear(new Set([i]), [], 1); await fall(); await resolve(); await afterMove(false);
}

/* ---------- touch, mouse, keyboard / remote ---------- */
let down = null;
const cellAt = e => {
  const b = board.getBoundingClientRect(), x = Math.floor((e.clientX - b.left - 4) / S), y = Math.floor((e.clientY - b.top - 4) / S);
  return x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] ? y * W + x : -1;
};
function neighbour(i, dx, dy) { const c = i % W + dx, r = Math.floor(i / W) + dy; return c < 0 || r < 0 || c >= W || r >= H ? -1 : r * W + c; }
const adjacent = (a, b) => Math.abs(a % W - b % W) + Math.abs(Math.floor(a / W) - Math.floor(b / W)) === 1;
function select(i) {
  board.querySelectorAll('.sel').forEach(e => e.classList.remove('sel'));
  selected = i; if (i >= 0 && grid[i]) grid[i].el.classList.add('sel'); drawCursor();
}
function pick(i) {
  if (armed === 'hammer') return smash(i);
        // tap or OK button: choose one tile, then the one next to it
  if (selected < 0) return select(i);
  if (selected === i) return select(-1);
  adjacent(selected, i) ? trySwap(selected, i) : select(i);
}
board.addEventListener('pointerdown', e => {
  if (over) return;
  cursor = -1; drawCursor(); if (busy || pausedNow) return;
  armHint(); const i = cellAt(e); if (i < 0) return;
  down = { i, x: e.clientX, y: e.clientY, id: e.pointerId };
});
addEventListener('pointermove', e => {
  if (!down || e.pointerId !== down.id) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < Math.min(20, S * .45)) return;
  const i = down.i; down = null;
  trySwap(i, Math.abs(dx) > Math.abs(dy) ? neighbour(i, Math.sign(dx), 0) : neighbour(i, 0, Math.sign(dy)));
});
addEventListener('pointerup', e => { if (down && e.pointerId === down.id) { const i = down.i; down = null; if (!busy) pick(i); } });
addEventListener('pointercancel', () => { down = null; });
$('app').addEventListener('pointerdown', () => { if (over) skipping = true; });

function drawCursor() {
  let c = $('cursor');
  if (cursor < 0) { if (c) c.remove(); return; }
  if (!c) { c = document.createElement('div'); c.id = 'cursor'; }
  board.appendChild(c); c.style.transform = at(Math.floor(cursor / W), cursor % W); c.className = selected === cursor ? 'held' : '';
}
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', e => {
  const open = [...document.querySelectorAll('.screen')].find(s => !s.hidden), dir = ARROWS[e.key];
  if (open && open.id === 'intro') { if (e.key === 'Escape') closeCard(); if (dir) e.preventDefault(); return; }
  if (open && open.id === 'help') {
    if (dir && dir[1]) { e.preventDefault(); open.scrollBy({ top: dir[1] * innerHeight * .4, behavior: 'smooth' }); } else if (e.key === 'Escape') $('help-back').click();
    return;
  }
  if (open) {
    if (dir && e.target.tagName === 'TEXTAREA' && dir[0]) return;
    if (dir) {
      const list = [...open.querySelectorAll('button:not(:disabled)')].filter(b => b.offsetParent), cur = list.indexOf(document.activeElement);
      e.preventDefault(); if (cur < 0) return list[0] && list[0].focus();
      const o = document.activeElement.getBoundingClientRect(), ox = o.x + o.width / 2, oy = o.y + o.height / 2; let best = null, bd = 1e9;
      for (const b of list) { const q = b.getBoundingClientRect(), x = q.x + q.width / 2 - ox, y = q.y + q.height / 2 - oy, along = x * dir[0] + y * dir[1];
        if (along > 5) { const d = along + 2 * Math.abs(dir[0] ? y : x); if (d < bd) { bd = d; best = b; } } }
      if (best) best.focus();
    } else if (e.key === 'Escape' && open.id === 'pause-screen') resume();
    return;
  }
  if (over) { skipping = true; return; }
  if (e.key === 'Escape' || e.key === 'p') return pause();
  if (e.key === 'm') return toggleAll();
  const on = document.activeElement;
  if (on && on.classList.contains('icon')) {
    if (!dir) return;
    e.preventDefault();
    const row = [...on.parentElement.querySelectorAll('.icon')], next = row[row.indexOf(on) + dir[0]];
    if (dir[0]) { if (next) next.focus(); return; }
    on.blur(); if (cursor < 0) cursor = cols[W >> 1][0] * W + (W >> 1); return drawCursor();
  }
  if (dir) {
    e.preventDefault(); clearHint(); armHint();
    if (cursor < 0) { cursor = live().sort((a, b) => Math.abs(a - W * H / 2) - Math.abs(b - W * H / 2))[0]; return drawCursor(); }
    let n = neighbour(cursor, ...dir);
    if (selected < 0) while (n >= 0 && hole[n]) n = neighbour(n, ...dir);   // hop over gaps
    if (selected >= 0 && selected === cursor) { if (n >= 0 && grid[n] && !busy) { const a = cursor; cursor = n; trySwap(a, n); drawCursor(); } return; }
    if (n >= 0) cursor = n; else if (dir[1]) { cursor = -1; $(dir[1] < 0 ? 'pause' : 'b-hammer').focus(); }
    drawCursor();
  } else if ((e.key === 'Enter' || e.key === ' ') && cursor >= 0 && !e.repeat) { e.preventDefault(); if (!busy) pick(cursor); }
});

/* ---------- screens ---------- */
function show(id, focus) { $(id).hidden = false; if (focus) $(focus).focus({ preventScroll: true }); }
function hide(id) { $(id).hidden = true; if (document.activeElement) document.activeElement.blur(); }
function pause() { if (over || pausedNow) return; pausedNow = true; syncMusic(); clearHint(); down = null; labels(); show('pause-screen', 'resume'); }
function resume() { hide('pause-screen'); pausedNow = false; syncMusic(); const w = waiting; waiting = []; w.forEach(f => f()); armHint(); }
const SPK = '<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/>';
function labels() {
  $('t-music').textContent = 'Music: ' + (save.music ? 'on' : 'off'); $('t-sfx').textContent = 'Sounds: ' + (save.sfx ? 'on' : 'off');
  $('t-vibe').textContent = 'Vibrate: ' + (save.vibe ? 'on' : 'off'); $('t-vibe').hidden = !navigator.vibrate;
  $('t-season').textContent = 'Holidays: ' + (save.season ? 'on' : 'off');
  const on = save.music || save.sfx;
  $('mute').innerHTML = `<svg viewBox="0 0 24 24">${SPK}${on ? '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="m16 9 5 6M21 9l-5 6"/>'}</svg>`;
  $('mute').setAttribute('aria-label', on ? 'Mute' : 'Unmute');
}
function toggleAll() { const on = !(save.music || save.sfx); save.music = save.sfx = on; store(); labels(); syncMusic(); }
function levelScreen(back) {
  const last = Math.ceil((save.unlocked + 1) / 5) * 5, box = $('levels'); box.innerHTML = '';
  for (let n = 1; n <= Math.max(10, last); n++) {
    const b = document.createElement('button'), s = save.stars[n] || 0; b.disabled = n > save.unlocked;
    if (n % 5 === 0) b.className = 'bosslv';
    b.innerHTML = `${n}<small>${'★'.repeat(s)}</small>`; b.setAttribute('aria-label', `Level ${n}${b.disabled ? ', locked' : `, ${s} stars`}`);
    b.onclick = () => { hide('levels-screen'); begin(n); }; box.appendChild(b);
  }
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  $('totals').innerHTML = `★ ${sum(save.stars)} earned, ${wallet()} to spend<br> Total score ${sum(save.best).toLocaleString()}` + (oldBest ? `<br><small>Best in the original version: ${oldBest.toLocaleString()}</small>` : '');
  $('levels-back').onclick = () => { hide('levels-screen'); show(back); const m = $(back).querySelector('.btn.main'); if (m) m.focus({ preventScroll: true }); };
  $('levels-move').onclick = () => moveScreen(back);
  $(back).hidden = true; show('levels-screen');
  const cur = box.children[Math.min(save.unlocked, save.level) - 1]; if (cur) cur.focus();
}
/* ---------- moving progress between the website and the app ---------- */
function progressCode() {
  const list = o => { const a = []; for (let n = 1; n <= save.unlocked; n++) a.push(o[n] || 0); return a; };
  return 'MM1-' + btoa(JSON.stringify([save.level, save.unlocked, list(save.stars).join(''), list(save.best).map(n => n.toString(36)).join('.'), save.spent, ['hammer', 'shuffle', 'moves'].map(k => save.free[k])]));
}
function loadCode(text) {      // joins the two saves: the better result for each level is kept
  try {
    const m = /MM1-([A-Za-z0-9+/=]+)/.exec(text.replace(/\s+/g, '')), [lv, un, st, be, spent, free] = JSON.parse(atob(m[1]));
    const whole = (n, hi) => { if (!Number.isInteger(n) || n < 0 || n > hi) throw 0; return n; };
    whole(lv, 9999); whole(un, 9999); whole(spent, 99999); if (!lv || !un || lv > un || st.length !== un) throw 0;
    const stars = [...st].map(c => whole(+c, 3)), best = be.split('.').map(c => whole(parseInt(c, 36), 1e9)); if (best.length !== un) throw 0;
    free.forEach(n => whole(n, 1));
    stars.forEach((n, i) => { if (n > (save.stars[i + 1] || 0)) save.stars[i + 1] = n; });
    best.forEach((n, i) => { if (n > (save.best[i + 1] || 0)) save.best[i + 1] = n; });
    if (un >= save.unlocked) save.level = lv;
    save.unlocked = Math.max(save.unlocked, un); save.spent = Math.max(save.spent, spent);
    ['hammer', 'shuffle', 'moves'].forEach((k, i) => { save.free[k] = Math.min(save.free[k], free[i]); });
    store(); return true;
  } catch (e) { return false; }
}
let moveBack = null;
function moveScreen(back) {
  $('levels-screen').hidden = true; $('move-in').value = ''; $('move-msg').textContent = ''; $('move-code').value = progressCode();
  moveBack = () => { hide('move-screen'); levelScreen(back); };
  $('move-back').onclick = moveBack; show('move-screen', 'move-copy');
}
$('move-copy').onclick = async () => {
  const c = $('move-code'); let ok = false;
  try { await navigator.clipboard.writeText(c.value); ok = true; } catch (e) { c.focus(); c.select(); try { ok = document.execCommand('copy'); } catch (e2) {} }
  $('move-msg').textContent = ok ? 'Copied! Now paste it in the other one.' : 'Press and hold the code to copy it.';
};
$('move-load').onclick = () => {
  const ok = loadCode($('move-in').value);
  $('move-msg').textContent = ok ? `Done! You're on level ${save.level} with ${wallet()}★ to spend.` : "That code doesn't look right. Copy the whole thing and try again.";
  if (ok) { $('move-code').value = progressCode(); $('move-in').value = ''; boostUpdate(); $('go').textContent = `CONTINUE - LEVEL ${save.level}`; }
};

/* ---------- called by the Android app ---------- */
window.appSleep = on => { asleep = on; if (on && started && !over && !pausedNow && [...document.querySelectorAll('.screen')].every(s => s.hidden)) pause(); syncMusic(); };
window.appBack = () => {       // true = handled here, false = leave the app
  if (!$('intro').hidden) { if (closeCard) closeCard(); return true; }
  if (!$('help').hidden) { $('help-back').click(); return true; }
  if (!$('move-screen').hidden) { moveBack(); return true; }
  if (!$('levels-screen').hidden) { $('levels-back').click(); return true; }
  if (!$('pause-screen').hidden) { resume(); return true; }
  if (!$('start').hidden) return false;
  if (!$('end').hidden) { levelScreen('end'); return true; }
  if (over) { skipping = true; return true; }
  pause(); return true;
};

function begin(n) { started = true; loadSounds(); syncMusic(); startLevel(n); }
$('go').onclick = () => { hide('start'); begin(save.level); };
$('go-help').onclick = () => helpScreen('start');
$('p-help').onclick = () => helpScreen('pause-screen');
$('go-levels').onclick = () => levelScreen('start');
$('p-levels').onclick = () => levelScreen('pause-screen');
$('end-levels').onclick = () => levelScreen('end');
$('end-again').onclick = () => { hide('end'); startLevel(level); };
$('pause').onclick = pause; $('resume').onclick = resume;
$('restart').onclick = () => { hide('pause-screen'); startLevel(level); };
$('mute').onclick = () => { toggleAll(); $('mute').blur(); };
$('t-music').onclick = () => { save.music = !save.music; store(); labels(); syncMusic(); };
for (const k in COST) $('b-' + k).onclick = () => useBooster(k);
$('t-vibe').onclick = () => { save.vibe = !save.vibe; store(); labels(); buzz(40); };
$('t-season').onclick = () => { save.season = !save.season; store(); labels(); dress(); };
$('t-sfx').onclick = () => { save.sfx = !save.sfx; store(); labels(); };

/* ---------- lightning, sparks and glass shards ---------- */
const fx = $('fx'), ctx = fx.getContext('2d');
let bits = [], arcs = [], fxOn = false, fxLast = 0, slow = 0;
function stopFx() { bits = []; arcs = []; const t = $('toast'); if (t) t.remove(); }
function centre(i) { return [spot.x + (i % W + .5) * S, spot.y + (Math.floor(i / W) + .5) * S]; }
function kick() { if (!fxOn && timeScale) { fxOn = true; fxLast = performance.now(); requestAnimationFrame(frame); } }
function sparks(i, color) {
  if (!timeScale || bits.length > (lite ? 90 : 260)) return; const [x, y] = centre(i);
  for (let k = 0; k < 7; k++) { const a = Math.random() * 6.3, v = 60 + Math.random() * 190; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 1, rate: 1.8 + Math.random(), size: 2 + Math.random() * S * .07, color, rot: 0, spin: 0 }); }
  kick();
}
function shards(i) {
  if (!timeScale || bits.length > (lite ? 90 : 260)) return; const [x, y] = centre(i), color = glass[i] > 1 ? '#b5f0ff' : '#a4ffb4';
  for (let k = 0; k < 6; k++) bits.push({ x: x + (Math.random() - .5) * S * .7, y: y + (Math.random() - .5) * S * .7, vx: (Math.random() - .5) * 220, vy: -40 - Math.random() * 160, life: 1, rate: 1.3 + Math.random() * .5, size: S * (.08 + Math.random() * .1), color, rot: Math.random() * 6, spin: (Math.random() - .5) * 14, shard: true });
  kick();
}
function path(x1, y1, x2, y2, rough) {
  let p = [[x1, y1], [x2, y2]];
  for (let d = rough; d > 3; d /= 2) { const q = [p[0]]; for (let k = 1; k < p.length; k++) { const [a, b] = p[k - 1], [c, e] = p[k]; q.push([(a + c) / 2 + (Math.random() - .5) * d, (b + e) / 2 + (Math.random() - .5) * d], [c, e]); } p = q; }
  return p;
}
function arc(x1, y1, x2, y2, width = 3, color = '#38e1ff') {
  const len = Math.hypot(x2 - x1, y2 - y1), main = path(x1, y1, x2, y2, len * .28), lines = [main];
  for (let k = 0; k < 2; k++) { const [x, y] = main[Math.floor(main.length * (.3 + Math.random() * .5))]; lines.push(path(x, y, x + (Math.random() - .5) * len * .4, y + (Math.random() - .2) * len * .3, len * .12)); }
  arcs.push({ lines, life: 1, width, color });
}
function bossBolts(list) {
  if (!timeScale) return; const b = $('boss-img').getBoundingClientRect();
  for (const i of list) { const [x, y] = centre(i); arc(b.x + b.width / 2, b.y + b.height / 2, x, y, 3, '#ff5c8a'); }
  kick();
}
function bolts(list) {     // from the nearer tesla coil dome to each tile
  if (!timeScale) return;
  for (const i of list) { const [x, y] = centre(i), c = spot.coils[Math.random() < (i % W + .5) / W ? 1 : 0]; arc(c[0], c[1], x, y); }
  kick();
}
function beams(i, kind) {
  if (!timeScale) return; const b = board.getBoundingClientRect(), [x, y] = centre(i);
  if (kind !== 'col') arc(b.left, y, b.right, y, 5, '#7df3ff');
  if (kind !== 'row') arc(x, b.top, x, b.bottom, 5, '#7df3ff');
  kick();
}
function ring(i) { if (!timeScale) return; const [x, y] = centre(i); arcs.push({ ring: true, x, y, life: 1, color: '#ffb300' }); kick(); }
function frame(now) {
  const gap = now - fxLast;
  if (!lite && gap < 200) { slow = Math.max(0, slow + (gap > 24 ? 1 : -.5)); if (slow > 40) { lite = true; document.body.classList.add('lite'); setTimeout(layout, 600); } }
  const dt = Math.min(.05, gap / 1000); fxLast = now; ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.lineJoin = ctx.lineCap = 'round';
  arcs = arcs.filter(a => (a.life -= dt * (a.ring ? 2.6 : 4.5)) > 0);
  for (const a of arcs) {
    ctx.globalAlpha = Math.min(1, a.life * 1.6);
    if (a.ring) { ctx.strokeStyle = a.color; ctx.lineWidth = S * .3 * a.life; ctx.beginPath(); ctx.arc(a.x, a.y, S * (.3 + 1.7 * (1 - a.life)), 0, 7); ctx.stroke(); continue; }
    a.lines.forEach((p, k) => {
      ctx.beginPath(); p.forEach(([x, y], j) => j ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      const w = k ? a.width * .5 : a.width, al = ctx.globalAlpha;
      ctx.strokeStyle = a.color; ctx.globalAlpha = al * .3; ctx.lineWidth = w * 4; ctx.stroke(); ctx.globalAlpha = al; ctx.lineWidth = w; ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = w * .45; ctx.stroke();
    });
  }
  bits = bits.filter(b => (b.life -= dt * b.rate) > 0);
  for (const b of bits) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 520 * dt; b.rot += b.spin * dt;
    ctx.globalAlpha = Math.min(1, b.life * 1.5); ctx.fillStyle = b.color;
    if (b.shard) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.beginPath(); ctx.moveTo(-b.size, b.size * .7); ctx.lineTo(b.size, b.size * .3); ctx.lineTo(0, -b.size); ctx.fill(); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(b.x, b.y, b.size * b.life, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  if (bits.length || arcs.length) requestAnimationFrame(frame); else { fxOn = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
}

/* ---------- go ---------- */
save.level = Math.min(save.level, save.unlocked);
labels(); dress(); startLevel(save.level); busy = true;
stopFx();
if (save.unlocked > 1) $('go').textContent = `CONTINUE - LEVEL ${save.level}`;
$('go').focus({ preventScroll: true });

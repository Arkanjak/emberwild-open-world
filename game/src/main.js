'use strict';
/* AURELIA VALE — Open World Courier
   A complete offline 2D open-world game in one canvas: a 4200x3000 valley with a
   port city, pine forest, mirror lake, frostpeak, ember dunes and sunfield farm.
   Walk or drive, follow eight courier quests between named landmarks, watch the
   day turn and the weather roll in. No assets, no network: every pixel is drawn.
   The seeded world is deterministic, so screenshot poses stay stable between runs. */
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const W = 1280, H = 720, WORLD = { w: 4200, h: 3000 };
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const TAU = Math.PI * 2;
// Deterministic seeded RNG so the valley is identical for every player (and screenshot).
let _s = 123456789;
function rnd() { _s ^= _s << 13; _s ^= _s >> 17; _s ^= _s << 5; _s >>>= 0; return _s / 4294967296; }
function hash2(x, y) { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967296; }
const pick = a => a[Math.floor(rnd() * a.length)];

/* ---------------- geography ---------------- */
const LANDMARKS = [
  { id: 'port',   name: 'Port Aurelia',      x: 1180, y: 2380, icon: '⚓', tint: '#2e7fb8' },
  { id: 'clock',  name: 'Clocktower Square', x: 1750, y: 2050, icon: '🕰', tint: '#b85c2e' },
  { id: 'pine',   name: 'Pinewood Camp',     x: 760,  y: 1180, icon: '🌲', tint: '#2e7d4f' },
  { id: 'lake',   name: 'Mirror Lake',       x: 2550, y: 980,  icon: '🛶', tint: '#3aa6c9' },
  { id: 'frost',  name: 'Frostpeak Shrine',  x: 620,  y: 430,  icon: '⛩', tint: '#7d9fc4' },
  { id: 'farm',   name: 'Sunfield Farm',     x: 3050, y: 1850, icon: '🌻', tint: '#c9a13a' },
  { id: 'oasis',  name: 'Ember Dunes Oasis', x: 3550, y: 2580, icon: '🌴', tint: '#d97b36' },
  { id: 'light',  name: 'Lighthouse Point',  x: 3850, y: 620,  icon: '🗼', tint: '#c94f4f' },
];
const LM = Object.fromEntries(LANDMARKS.map(l => [l.id, l]));
// Winding roads stitching the landmarks together (polylines, Catmull-Rom smoothed when drawn).
const ROADS = [
  [[1180,2380],[1420,2280],[1600,2160],[1750,2050],[2050,1980],[2450,1920],[3050,1850],[3350,2150],[3550,2580]],
  [[1750,2050],[1600,1750],[1280,1480],[950,1300],[760,1180],[660,800],[620,430]],
  [[1750,2050],[1980,1650],[2280,1250],[2550,980],[3050,820],[3550,700],[3850,620]],
  [[3050,1850],[3150,1400],[3050,1050],[3050,820]],
  [[1180,2380],[900,2550],[520,2620],[300,2750]],
  [[760,1180],[1150,950],[1700,760],[2280,720],[3050,820]],
];
const LAKE = { x: 2620, y: 900, rx: 620, ry: 330 };
const inLake = (x, y, pad = 0) => ((x - LAKE.x) / (LAKE.rx + pad)) ** 2 + ((y - LAKE.y) / (LAKE.ry + pad)) ** 2 < 1;
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function roadDist(x, y) {
  let m = 1e9;
  for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) m = Math.min(m, segDist(x, y, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]));
  return m;
}
const inCity = (x, y) => x > 1280 && x < 2280 && y > 1780 && y < 2450;
const inDesert = (x, y) => x > 2950 && y > 2050;
const inSnow = (x, y) => x < 1250 && y < 760;

/* ---------------- generated world dressing ---------------- */
const buildings = [], trees = [], rocks = [], cacti = [], flowers = [], lamps = [], crates = [];
(function buildCity() {
  const roofs = ['#b5523c','#c96f3f','#8c4a56','#4f6f8f','#7a5c3e','#a03d3d','#5d7d5a','#946b4a'];
  const walls = ['#f2e3c6','#e8d3ae','#f6ead2','#dfc9a8','#efe0c0'];
  for (let gx = 1360; gx < 2220; gx += 118) for (let gy = 1860; gy < 2400; gy += 112) {
    if (roadDist(gx, gy) < 95 || rnd() < 0.16) continue;
    const w = 62 + rnd() * 34, h = 52 + rnd() * 30;
    buildings.push({ x: gx + rnd() * 18, y: gy + rnd() * 14, w, h, roof: pick(roofs), wall: pick(walls), floors: 1 + Math.floor(rnd() * 4), seed: rnd() * 99 });
  }
  // Port warehouses + farm barns + camp cabins: hand-placed anchors outside the city grid.
  const extra = [[1080,2300,120,64,'#4f6f8f'],[1280,2520,110,60,'#8c4a56'],[950,2480,96,58,'#5d7d5a'],
    [2960,1760,110,62,'#a03d3d'],[3160,1960,90,54,'#c96f3f'],[700,1100,72,50,'#7a5c3e'],[840,1260,66,46,'#946b4a'],
    [3760,700,80,52,'#f2e3c6'],[560,520,76,50,'#7d9fc4'],[3480,2480,84,54,'#c9a13a']];
  for (const [x,y,w,h,roof] of extra) buildings.push({ x, y, w, h, roof, wall: '#f2e3c6', floors: 2, seed: rnd() * 99 });
})();
(function scatter() {
  for (let i = 0; i < 5200 && trees.length < 950; i++) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    if (inLake(x, y, 30) || inCity(x, y) || inDesert(x, y) || roadDist(x, y) < 52) continue;
    const forest = (x < 1500 && y > 700 && y < 1900) || (y < 900 && x > 1200 && x < 3000);
    if (!forest && rnd() < 0.72) continue;
    trees.push({ x, y, r: 17 + rnd() * 22, pine: inSnow(x, y) || rnd() < 0.55, hue: rnd() });
  }
  for (let i = 0; i < 260; i++) { const x = rnd() * WORLD.w, y = rnd() * WORLD.h; if (!inLake(x,y,10) && roadDist(x,y) > 46) rocks.push({ x, y, r: 7 + rnd() * 16, a: rnd() * TAU }); }
  for (let i = 0; i < 130; i++) { const x = 3000 + rnd() * 1150, y = 2100 + rnd() * 830; if (roadDist(x,y) > 50) cacti.push({ x, y, h: 26 + rnd() * 30 }); }
  for (let i = 0; i < 900; i++) { const x = rnd() * WORLD.w, y = rnd() * WORLD.h; if (!inLake(x,y,6) && !inDesert(x,y) && !inSnow(x,y)) flowers.push({ x, y, c: pick(['#ffd166','#ef476f','#ffffff','#c77dff','#ff9f6e']) }); }
  for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) {
    const [ax, ay] = r[i], [bx, by] = r[i + 1], n = Math.floor(Math.hypot(bx-ax, by-ay) / 260);
    for (let k = 0; k < n; k++) lamps.push({ x: lerp(ax, bx, k / n) + 34, y: lerp(ay, by, k / n) - 20 });
  }
  for (let i = 0; i < 60; i++) crates.push({ x: 1000 + rnd() * 420, y: 2260 + rnd() * 300, a: rnd() * 0.6 - 0.3 });
})();

/* ---------------- state ---------------- */
const QUESTS = [
  { from: 'port',  to: 'clock', cargo: 'a crate of harbour clocks',   pay: 60 },
  { from: 'clock', to: 'pine',  cargo: 'lantern oil for the camp',    pay: 80 },
  { from: 'pine',  to: 'frost', cargo: 'prayer flags for the shrine', pay: 110 },
  { from: 'frost', to: 'lake',  cargo: 'a carved cedar oar',          pay: 130 },
  { from: 'lake',  to: 'farm',  cargo: 'a basket of lake trout',      pay: 120 },
  { from: 'farm',  to: 'oasis', cargo: 'sunflower seed sacks',        pay: 150 },
  { from: 'oasis', to: 'light', cargo: 'a brass lighthouse lens',     pay: 190 },
  { from: 'light', to: 'port',  cargo: 'the Keeper’s sealed letter',  pay: 220 },
];
const G = {
  mode: 'title', t: 0, dayT: 0.32, weather: 'clear', weatherT: 50,
  player: { x: LM.port.x + 60, y: LM.port.y + 40, a: -0.6, speed: 0, walk: 0, inCar: null },
  cam: { x: LM.port.x, y: LM.port.y, zoom: 0.9 },
  quest: 0, phase: 'pickup', coins: 0, delivered: 0, elapsed: 0, msg: '', msgT: 0,
  waypoint: null, muted: false, rain: [], birds: [], clouds: [], shake: 0,
};
const cars = [
  { x: LM.port.x + 150, y: LM.port.y - 30, a: -0.5, v: 0, color: '#c94f4f', parked: true, name: 'the red runabout' },
  { x: LM.clock.x - 190, y: LM.clock.y + 120, a: 0.2, v: 0, color: '#2e7fb8', parked: true, name: 'the blue tourer' },
  { x: LM.farm.x - 140, y: LM.farm.y - 60, a: 2.8, v: 0, color: '#e0a83c', parked: true, name: 'the farm pickup' },
  { x: LM.oasis.x - 170, y: LM.oasis.y - 90, a: -2.2, v: 0, color: '#7d5ba6', parked: true, name: 'the dune buggy' },
];
const traffic = [];
for (let i = 0; i < 9; i++) traffic.push({ road: i % 3, u: rnd(), dir: i % 2 ? 1 : -1, v: 130 + rnd() * 90, color: pick(['#e8e3d5','#4f6f8f','#c96f3f','#5d7d5a','#8c4a56','#d9d9d9']), x: 0, y: 0, a: 0 });
const npcs = [];
for (let i = 0; i < 26; i++) {
  const c = i < 16;
  npcs.push({ x: c ? 1400 + rnd() * 760 : 500 + rnd() * 3200, y: c ? 1900 + rnd() * 460 : 500 + rnd() * 2100,
    a: rnd() * TAU, v: 26 + rnd() * 30, walk: rnd() * 9, coat: pick(['#c94f4f','#2e7fb8','#e0a83c','#5d7d5a','#7d5ba6','#e8e3d5','#946b4a']), hat: rnd() < 0.5 });
}
for (let i = 0; i < 14; i++) G.clouds.push({ x: rnd() * WORLD.w, y: rnd() * WORLD.h, r: 180 + rnd() * 320, v: 12 + rnd() * 18 });
for (let i = 0; i < 16; i++) G.birds.push({ x: rnd() * WORLD.w, y: rnd() * 1600, a: rnd() * TAU, v: 60 + rnd() * 50, ph: rnd() * 9 });
const boats = [{ x: LAKE.x - 240, y: LAKE.y + 60, a: 0.4 }, { x: LAKE.x + 260, y: LAKE.y - 90, a: 2.6 }, { x: LAKE.x + 40, y: LAKE.y + 170, a: -1.2 }];

/* ---------------- audio (tiny WebAudio synth) ---------------- */
let AC = null;
function beep(f, d = 0.14, type = 'sine', g = 0.08, slide = 0) {
  if (G.muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), gn = AC.createGain(), t = AC.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
    gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(gn).connect(AC.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* audio is optional */ }
}
const jingle = notes => notes.forEach((n, i) => setTimeout(() => beep(n, 0.22, 'triangle', 0.09), i * 110));

/* ---------------- input ---------------- */
const keys = {};
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase())) e.preventDefault();
  if (G.mode === 'title' && (e.key === 'Enter' || e.key === ' ')) startGame();
  else if (G.mode === 'win' && e.key.toLowerCase() === 'r') location.reload();
  else if (e.key.toLowerCase() === 'e') toggleCar();
  else if (e.key.toLowerCase() === 'm') { G.muted = !G.muted; say(G.muted ? 'Sound off' : 'Sound on'); }
  else if (e.key.toLowerCase() === 'n') { G.dayT = (G.dayT + 0.25) % 1; say('Time drifts…'); }
});
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
cv.addEventListener('click', e => {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) / r.width * W, my = (e.clientY - r.top) / r.height * H;
  if (G.mode === 'title') { startGame(); return; }
  G.waypoint = screenToWorld(mx, my); beep(880, 0.08, 'sine', 0.05);
  say('Waypoint set — follow the white diamond');
});
cv.addEventListener('wheel', e => { e.preventDefault(); G.cam.zoom = clamp(G.cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.32, 1.6); }, { passive: false });
function say(m) { G.msg = m; G.msgT = 4; }
function startGame() { if (G.mode !== 'title') return; G.mode = 'play'; say('Pick up ' + QUESTS[0].cargo + ' at Port Aurelia'); jingle([523, 659, 784]); }
function toggleCar() {
  if (G.mode !== 'play') return;
  const p = G.player;
  if (p.inCar) { p.x = p.inCar.x + Math.cos(p.inCar.a + 1.57) * 44; p.y = p.inCar.y + Math.sin(p.inCar.a + 1.57) * 44; p.inCar.parked = true; p.inCar.v = 0; p.inCar = null; beep(330, 0.12, 'square', 0.05); say('On foot again'); return; }
  const car = cars.find(c => dist(c, p) < 78);
  if (car) { p.inCar = car; car.parked = false; beep(196, 0.3, 'sawtooth', 0.06, 220); say('Driving ' + car.name + ' — W/S throttle, A/D steer, E to park'); }
  else say('No vehicle nearby — find a parked car and press E');
}
const screenToWorld = (sx, sy) => ({ x: G.cam.x + (sx - W / 2) / G.cam.zoom, y: G.cam.y + (sy - H / 2) / G.cam.zoom });

/* ---------------- simulation ---------------- */
function blocked(x, y, r) {
  if (x < 40 || y < 40 || x > WORLD.w - 40 || y > WORLD.h - 40) return true;
  if (inLake(x, y, -6)) return true;
  for (const b of buildings) if (x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r) return true;
  return false;
}
function target() { const q = QUESTS[G.quest]; return q ? LM[G.phase === 'pickup' ? q.from : q.to] : null; }
function update(dt) {
  G.t += dt;
  G.dayT = (G.dayT + dt / 240) % 1;                       // a full day every four minutes
  G.weatherT -= dt;
  if (G.weatherT < 0) { G.weatherT = 45 + rnd() * 50; G.weather = pick(['clear','clear','clear','rain','mist']); if (G.mode === 'play') say(G.weather === 'rain' ? 'Rain rolls over the vale…' : G.weather === 'mist' ? 'Mist settles on the water…' : 'The sky clears'); }
  for (const c of G.clouds) { c.x += c.v * dt; if (c.x - c.r > WORLD.w) c.x = -c.r; }
  for (const b of G.birds) { b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt; b.a += Math.sin(G.t * 0.4 + b.ph) * 0.25 * dt; if (b.x < -80) b.x = WORLD.w + 80; if (b.x > WORLD.w + 80) b.x = -80; if (b.y < 40 || b.y > 1900) b.a = -b.a; }
  for (const bt of boats) { bt.x += Math.cos(bt.a) * 14 * dt; bt.y += Math.sin(bt.a) * 14 * dt; if (!inLake(bt.x, bt.y, -90)) bt.a += Math.PI * 0.9; }
  // traffic follows the road polylines
  for (const t of traffic) {
    const r = ROADS[t.road]; let total = 0; const lens = [];
    for (let i = 0; i < r.length - 1; i++) { const L = Math.hypot(r[i+1][0]-r[i][0], r[i+1][1]-r[i][1]); lens.push(L); total += L; }
    t.u += t.dir * t.v * dt / total; if (t.u > 1) { t.u = 1; t.dir = -1; } if (t.u < 0) { t.u = 0; t.dir = 1; }
    let d = t.u * total;
    for (let i = 0; i < lens.length; i++) { if (d <= lens[i] || i === lens.length - 1) { const f = clamp(d / lens[i], 0, 1); t.x = lerp(r[i][0], r[i+1][0], f); t.y = lerp(r[i][1], r[i+1][1], f); t.a = Math.atan2(r[i+1][1]-r[i][1], r[i+1][0]-r[i][0]) + (t.dir < 0 ? Math.PI : 0); break; } d -= lens[i]; }
    const side = t.dir > 0 ? 17 : -17; t.x += Math.cos(t.a + 1.57) * side * 0.4; t.y += Math.sin(t.a + 1.57) * side * 0.4;
  }
  for (const n of npcs) {
    n.walk += dt * 7; n.a += (hash2(Math.floor(G.t * 2), Math.floor(n.x)) - 0.5) * 0.7 * dt;
    const nx = n.x + Math.cos(n.a) * n.v * dt, ny = n.y + Math.sin(n.a) * n.v * dt;
    if (!blocked(nx, ny, 8)) { n.x = nx; n.y = ny; } else n.a += Math.PI * 0.8;
  }
  if (G.mode !== 'play') { // title / win: slow cinematic pan across the valley
    const cx = G.mode === 'title' ? 2100 + Math.sin(G.t * 0.05) * 900 : LM.light.x;
    const cy = G.mode === 'title' ? 1500 + Math.cos(G.t * 0.04) * 620 : LM.light.y + 160;
    G.cam.x = lerp(G.cam.x, cx, dt * 0.5); G.cam.y = lerp(G.cam.y, cy, dt * 0.5);
    G.cam.zoom = lerp(G.cam.zoom, G.mode === 'title' ? 0.42 : 0.62, dt * 0.5);
    return;
  }
  G.elapsed += dt; if (G.msgT > 0) G.msgT -= dt;
  const p = G.player;
  const up = keys.w || keys.arrowup, dn = keys.s || keys.arrowdown, lf = keys.a || keys.arrowleft, rt = keys.d || keys.arrowright;
  if (p.inCar) {
    const c = p.inCar;
    if (up) c.v += 340 * dt; if (dn) c.v -= 260 * dt;
    c.v *= Math.pow(0.35, dt); c.v = clamp(c.v, -150, roadDist(c.x, c.y) < 46 ? 430 : 235); // roads are fast, fields are slow
    if (lf) c.a -= 1.9 * dt * clamp(Math.abs(c.v) / 160, 0, 1) * Math.sign(c.v || 1);
    if (rt) c.a += 1.9 * dt * clamp(Math.abs(c.v) / 160, 0, 1) * Math.sign(c.v || 1);
    const nx = c.x + Math.cos(c.a) * c.v * dt, ny = c.y + Math.sin(c.a) * c.v * dt;
    if (!blocked(nx, ny, 16)) { c.x = nx; c.y = ny; } else { c.v *= -0.25; G.shake = 5; beep(90, 0.18, 'square', 0.07); }
    p.x = c.x; p.y = c.y; p.a = c.a;
    if (Math.abs(c.v) > 60 && Math.floor(G.t * 9) !== Math.floor((G.t - dt) * 9)) beep(70 + Math.abs(c.v) * 0.22, 0.07, 'sawtooth', 0.018);
  } else {
    let dx = (rt ? 1 : 0) - (lf ? 1 : 0), dy = (dn ? 1 : 0) - (up ? 1 : 0);
    const sprint = keys.shift ? 1.65 : 1;
    if (dx || dy) { const m = Math.hypot(dx, dy); dx /= m; dy /= m; p.a = Math.atan2(dy, dx); p.walk += dt * 11 * sprint; G.waypoint = null; }
    else if (G.waypoint && dist(p, G.waypoint) > 14) { const a = Math.atan2(G.waypoint.y - p.y, G.waypoint.x - p.x); dx = Math.cos(a); dy = Math.sin(a); p.a = a; p.walk += dt * 11; }
    else if (G.waypoint) G.waypoint = null;
    const sp = 215 * sprint * (inSnow(p.x, p.y) ? 0.78 : 1);
    const nx = p.x + dx * sp * dt, ny = p.y + dy * sp * dt;
    if (!blocked(nx, p.y, 10)) p.x = nx;
    if (!blocked(p.x, ny, 10)) p.y = ny;
  }
  // quest progression: walk/drive into the beacon
  const tg = target();
  if (tg && dist(p, tg) < 92) {
    const q = QUESTS[G.quest];
    if (G.phase === 'pickup') { G.phase = 'deliver'; say('Picked up ' + q.cargo + ' — deliver to ' + LM[q.to].name); jingle([659, 880]); }
    else {
      G.coins += q.pay; G.delivered++; G.quest++; G.phase = 'pickup'; jingle([784, 988, 1175, 1568]);
      if (G.quest >= QUESTS.length) { G.mode = 'win'; }
      else say('Delivered! +' + q.pay + ' coins. Next: ' + QUESTS[G.quest].cargo + ' at ' + LM[QUESTS[G.quest].from].name);
    }
  }
  const lead = p.inCar ? 130 : 40;
  G.cam.x = lerp(G.cam.x, clamp(p.x + Math.cos(p.a) * lead, 500, WORLD.w - 500), dt * 3.2);
  G.cam.y = lerp(G.cam.y, clamp(p.y + Math.sin(p.a) * lead, 340, WORLD.h - 340), dt * 3.2);
  G.cam.zoom = lerp(G.cam.zoom, p.inCar ? 0.72 : 0.95, dt * 1.6);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 14);
}

/* ---------------- drawing helpers ---------------- */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function label(x, y, text, size = 21, fg = '#fff8e7') {
  ctx.font = '700 ' + size + 'px Georgia, serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 26;
  ctx.fillStyle = 'rgba(24,34,46,.72)'; rr(x - w / 2, y - size * 0.95, w, size * 1.5, size * 0.7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,225,160,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = fg; ctx.fillText(text, x, y + size * 0.28);
}
function smoothPath(pts) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
}
function drawPerson(x, y, a, walk, coat, hat, isPlayer) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,30,20,.28)'; ctx.beginPath(); ctx.ellipse(3, 14, 13, 5, 0, 0, TAU); ctx.fill();
  const sw = Math.sin(walk) * 7;
  ctx.strokeStyle = '#33404f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(sw * Math.cos(a), 13); ctx.moveTo(0, 2); ctx.lineTo(-sw * Math.cos(a), 13); ctx.stroke();
  ctx.fillStyle = coat; rr(-9, -14, 18, 20, 7); ctx.fill();
  ctx.strokeStyle = coat; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-13, 3 + sw * 0.5); ctx.moveTo(8, -8); ctx.lineTo(13, 3 - sw * 0.5); ctx.stroke();
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(0, -21, 8.5, 0, TAU); ctx.fill();
  if (hat) { ctx.fillStyle = isPlayer ? '#ffd166' : '#5b4636'; ctx.beginPath(); ctx.ellipse(0, -26, 12, 4.5, 0, 0, TAU); ctx.fill(); rr(-7, -34, 14, 9, 3); ctx.fill(); }
  else { ctx.fillStyle = '#4a3220'; ctx.beginPath(); ctx.arc(0, -24, 8.5, Math.PI, TAU); ctx.fill(); }
  if (isPlayer) { ctx.fillStyle = '#8a5a2b'; rr(6, -12, 12, 14, 3); ctx.fill(); ctx.fillStyle = '#ffd166'; ctx.fillRect(9, -9, 6, 3); }
  ctx.restore();
}
function drawCar(c, isPlayerCar) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
  ctx.fillStyle = 'rgba(15,25,20,.32)'; rr(-34, -15, 74, 36, 12); ctx.fill();
  ctx.fillStyle = '#1c222b';
  for (const [wx, wy] of [[-22,-19],[20,-19],[-22,13],[20,13]]) { rr(wx, wy, 15, 8, 3); ctx.fill(); }
  const g = ctx.createLinearGradient(0, -18, 0, 18); g.addColorStop(0, '#ffffff55'); g.addColorStop(0.35, c.color); g.addColorStop(1, c.color);
  ctx.fillStyle = g; rr(-38, -18, 76, 36, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#bfe3f2'; rr(-14, -14, 30, 28, 8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; rr(-10, -12, 10, 24, 4); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(37, -11, 4, 0, TAU); ctx.arc(37, 11, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff5a5a'; ctx.fillRect(-39, -13, 4, 7); ctx.fillRect(-39, 6, 4, 7);
  if (isPlayerCar) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]); rr(-46, -26, 92, 52, 16); ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
}

/* ---------------- world rendering ---------------- */
function drawWorld() {
  const z = G.cam.zoom, vx = G.cam.x - W / 2 / z - 90, vy = G.cam.y - H / 2 / z - 90, vw = W / z + 180, vh = H / z + 180;
  const vis = (x, y, m = 120) => x > vx - m && x < vx + vw + m && y > vy - m && y < vy + vh + m;
  ctx.save();
  ctx.translate(W / 2 + (G.shake ? (hash2(Math.floor(G.t * 40), 7) - 0.5) * G.shake : 0), H / 2);
  ctx.scale(z, z); ctx.translate(-G.cam.x, -G.cam.y);
  // base meadow with large soft biome washes
  ctx.fillStyle = '#79b368'; ctx.fillRect(vx, vy, vw, vh);
  const wash = (x, y, r, c) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  wash(900, 1300, 1050, '#4e8f57'); wash(2700, 1500, 1200, '#93c46d'); wash(700, 420, 900, '#dfe9ee');
  wash(3600, 2550, 950, '#e8c07a'); wash(3100, 1850, 620, '#d9b85c'); wash(1800, 2150, 700, '#a8a184');
  // ground texture: deterministic tufts / speckles per 90px cell
  for (let gx = Math.floor(vx / 90); gx < (vx + vw) / 90; gx++) for (let gy = Math.floor(vy / 90); gy < (vy + vh) / 90; gy++) {
    const h1 = hash2(gx, gy), x = gx * 90 + h1 * 70, y = gy * 90 + hash2(gy, gx) * 70;
    if (inLake(x, y, 4)) continue;
    ctx.strokeStyle = inDesert(x, y) ? 'rgba(160,110,50,.35)' : inSnow(x, y) ? 'rgba(255,255,255,.8)' : 'rgba(46,105,52,.4)';
    ctx.lineWidth = 2; ctx.beginPath();
    for (let k = -1; k <= 1; k++) { ctx.moveTo(x + k * 5, y); ctx.lineTo(x + k * 7, y - 9 - h1 * 6); }
    ctx.stroke();
  }
  // Sunfield farm: striped crop fields
  const fieldCols = ['#d9a83c','#b7c94e','#e3c566','#8fb84e','#c98f3a','#a9bd55'];
  for (let i = 0; i < 6; i++) {
    const fx = 2720 + (i % 3) * 300, fy = 1560 + Math.floor(i / 3) * 330;
    ctx.fillStyle = fieldCols[i]; rr(fx, fy, 272, 292, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,20,.35)'; ctx.lineWidth = 3;
    for (let s = 18; s < 272; s += 26) { ctx.beginPath(); ctx.moveTo(fx + s, fy + 8); ctx.lineTo(fx + s, fy + 284); ctx.stroke(); }
  }
  // desert dunes
  ctx.strokeStyle = 'rgba(190,135,60,.55)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const x = 3000 + hash2(i, 31) * 1120, y = 2120 + hash2(31, i) * 800; if (!vis(x, y)) continue; ctx.beginPath(); ctx.arc(x, y, 60 + hash2(i, 7) * 90, Math.PI * 1.08, Math.PI * 1.62); ctx.stroke(); }
  // Frostpeak mountains
  const peaks = [[240,300,300],[520,210,380],[850,300,320],[380,560,260],[1050,520,240],[120,640,220],[700,470,220]];
  for (const [x, y, s] of peaks) {
    if (!vis(x, y, s)) continue;
    ctx.fillStyle = 'rgba(60,80,100,.25)'; ctx.beginPath(); ctx.moveTo(x - s * 0.62, y + s * 0.42); ctx.lineTo(x + s * 0.2, y - s * 0.5); ctx.lineTo(x + s * 0.72, y + s * 0.42); ctx.closePath(); ctx.fill();
    const g = ctx.createLinearGradient(x, y - s * 0.55, x, y + s * 0.4); g.addColorStop(0, '#f4f9fc'); g.addColorStop(0.45, '#aebfd0'); g.addColorStop(1, '#71879c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - s * 0.55, y + s * 0.4); ctx.lineTo(x, y - s * 0.55); ctx.lineTo(x + s * 0.55, y + s * 0.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(90,115,140,.5)'; ctx.beginPath(); ctx.moveTo(x, y - s * 0.55); ctx.lineTo(x + s * 0.55, y + s * 0.4); ctx.lineTo(x + s * 0.08, y + s * 0.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - s * 0.17, y - s * 0.26); ctx.lineTo(x, y - s * 0.55); ctx.lineTo(x + s * 0.17, y - s * 0.26); ctx.lineTo(x + s * 0.06, y - s * 0.33); ctx.lineTo(x - s * 0.05, y - s * 0.24); ctx.closePath(); ctx.fill();
  }
  // sea along the south + east coasts, with a sandy shore
  const sea = ctx.createLinearGradient(0, 2680, 0, WORLD.h); sea.addColorStop(0, '#4fa8c9'); sea.addColorStop(1, '#1d6f9e');
  ctx.fillStyle = '#ecd9a8'; ctx.fillRect(vx, 2700, vw, 46); ctx.fillRect(3980, vy, 44, vh);
  ctx.fillStyle = sea; ctx.fillRect(vx, 2746, vw, WORLD.h - 2746 + 200); ctx.fillRect(4024, vy, WORLD.w - 4024 + 200, vh);
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 3;
  for (let i = 0; i < 40; i++) { const x = hash2(i, 91) * WORLD.w, y = 2780 + hash2(91, i) * 200 + Math.sin(G.t * 1.4 + i) * 5; if (vis(x, y)) { ctx.beginPath(); ctx.arc(x, y, 26, Math.PI * 1.12, Math.PI * 1.7); ctx.stroke(); } }
  // Mirror Lake
  ctx.fillStyle = '#ecd9a8'; ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + 26, LAKE.ry + 24, 0, 0, TAU); ctx.fill();
  const lg = ctx.createRadialGradient(LAKE.x - 160, LAKE.y - 110, 60, LAKE.x, LAKE.y, LAKE.rx);
  lg.addColorStop(0, '#a8dcf0'); lg.addColorStop(0.55, '#4fa8c9'); lg.addColorStop(1, '#2b7fae');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 34; i++) { const x = LAKE.x + (hash2(i, 55) - 0.5) * LAKE.rx * 1.7, y = LAKE.y + (hash2(55, i) - 0.5) * LAKE.ry * 1.6; if (inLake(x, y, -30) && vis(x, y)) { const w = 16 + hash2(i, 3) * 30 + Math.sin(G.t * 2 + i * 1.7) * 5; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.stroke(); } }
  // river from lake to sea
  ctx.strokeStyle = '#4fa8c9'; ctx.lineCap = 'round';
  smoothPath([[2620,1230],[2500,1560],[2620,1900],[2450,2280],[2350,2620],[2380,2760]]); ctx.lineWidth = 44; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 5; ctx.setLineDash([26, 34]); ctx.lineDashOffset = -G.t * 46;
  smoothPath([[2620,1230],[2500,1560],[2620,1900],[2450,2280],[2350,2620],[2380,2760]]); ctx.stroke(); ctx.setLineDash([]);
  // city pavement + plaza
  ctx.fillStyle = '#b9b0a0'; rr(1300, 1800, 960, 630, 36); ctx.fill();
  ctx.fillStyle = '#c9bfa9'; for (let gx = 1330; gx < 2240; gx += 92) for (let gy = 1830; gy < 2410; gy += 92) ctx.fillRect(gx, gy, 84, 84);
  ctx.fillStyle = '#d8c9a3'; ctx.beginPath(); ctx.arc(LM.clock.x, LM.clock.y, 128, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#b39b6d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(LM.clock.x, LM.clock.y, 104, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#4fa8c9'; ctx.beginPath(); ctx.arc(LM.clock.x, LM.clock.y + 58, 34, 0, TAU); ctx.fill(); // plaza fountain
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + G.t * 0.7; ctx.beginPath(); ctx.moveTo(LM.clock.x, LM.clock.y + 44); ctx.quadraticCurveTo(LM.clock.x + Math.cos(a) * 24, LM.clock.y + 22, LM.clock.x + Math.cos(a) * 32, LM.clock.y + 58 + Math.sin(a) * 10); ctx.stroke(); }
  // roads: dark casing, warm asphalt, centre dashes
  for (const pass of [[64, '#6e6252'], [52, '#8d8172'], [44, '#9a8d7a']]) {
    ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0]; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const r of ROADS) { smoothPath(r); ctx.stroke(); }
  }
  ctx.strokeStyle = '#f6e3ae'; ctx.lineWidth = 4.5; ctx.setLineDash([30, 34]);
  for (const r of ROADS) { smoothPath(r); ctx.stroke(); }
  ctx.setLineDash([]);
  // port docks + moored boats
  ctx.fillStyle = '#8a6a48';
  for (let i = 0; i < 4; i++) ctx.fillRect(880 + i * 190, 2620, 34, 150);
  for (const [bx, by, c] of [[930,2700,'#c94f4f'],[1120,2720,'#2e7fb8'],[1310,2690,'#e0a83c'],[1500,2710,'#5d7d5a']]) {
    ctx.save(); ctx.translate(bx, by + Math.sin(G.t * 1.6 + bx) * 4); ctx.rotate(0.12);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-52, 0); ctx.lineTo(52, 0); ctx.lineTo(34, 24); ctx.lineTo(-34, 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8e7'; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -58); ctx.lineTo(34, -6); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  for (const c of crates) if (vis(c.x, c.y)) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.fillStyle = '#b0824f'; ctx.fillRect(-15, -15, 30, 30); ctx.strokeStyle = '#7d5a33'; ctx.lineWidth = 3; ctx.strokeRect(-15, -15, 30, 30); ctx.beginPath(); ctx.moveTo(-15, -15); ctx.lineTo(15, 15); ctx.stroke(); ctx.restore(); }
  for (const f of flowers) if (vis(f.x, f.y, 10)) { ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(f.x, f.y, 3.4, 0, TAU); ctx.fill(); }
  for (const r of rocks) if (vis(r.x, r.y)) { ctx.fillStyle = '#8d99a6'; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.72, r.a, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(r.x - r.r * 0.3, r.y - r.r * 0.3, r.r * 0.45, r.r * 0.3, r.a, 0, TAU); ctx.fill(); }
  for (const c of cacti) if (vis(c.x, c.y)) {
    ctx.strokeStyle = '#3f7d4e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x, c.y - c.h); ctx.moveTo(c.x, c.y - c.h * 0.55); ctx.lineTo(c.x - 15, c.y - c.h * 0.55); ctx.lineTo(c.x - 15, c.y - c.h * 0.85);
    ctx.moveTo(c.x, c.y - c.h * 0.4); ctx.lineTo(c.x + 15, c.y - c.h * 0.4); ctx.lineTo(c.x + 15, c.y - c.h * 0.72); ctx.stroke();
    ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(c.x, c.y - c.h - 3, 4.5, 0, TAU); ctx.fill();
  }
  // oasis pool + palms handled with trees below via landmark dressing
  ctx.fillStyle = '#57b8d6'; ctx.beginPath(); ctx.ellipse(LM.oasis.x + 90, LM.oasis.y + 70, 130, 62, 0.3, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(LM.oasis.x + 90, LM.oasis.y + 70, 96, 42, 0.3, 0, TAU); ctx.stroke();
  // buildings (sorted feel: draw in y order with trees via simple painter merge)
  const drawBuilding = b => {
    if (!vis(b.x + b.w / 2, b.y + b.h / 2, 190)) return;
    ctx.fillStyle = 'rgba(30,35,30,.30)'; rr(b.x + 10, b.y + 14, b.w, b.h, 8); ctx.fill();
    ctx.fillStyle = b.wall; rr(b.x, b.y + b.h * 0.34, b.w, b.h * 0.66, 5); ctx.fill();
    ctx.fillStyle = 'rgba(90,70,50,.85)'; ctx.fillRect(b.x + b.w / 2 - 8, b.y + b.h - 22, 16, 22);
    ctx.fillStyle = '#ffe9a8';
    const cols = Math.max(2, Math.floor(b.w / 26));
    for (let i = 0; i < cols; i++) for (let f = 0; f < Math.min(2, b.floors); f++)
      if (hash2(Math.floor(b.seed * 10) + i, f) > 0.3) ctx.fillRect(b.x + 10 + i * (b.w - 20) / cols, b.y + b.h * 0.46 + f * 17, 11, 12);
    const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h * 0.5); g.addColorStop(0, b.roof); g.addColorStop(1, b.roof + 'cc');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(b.x - 6, b.y + b.h * 0.42); ctx.lineTo(b.x + b.w * 0.16, b.y - 4); ctx.lineTo(b.x + b.w * 0.84, b.y - 4); ctx.lineTo(b.x + b.w + 6, b.y + b.h * 0.42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x + b.w * 0.16, b.y - 2); ctx.lineTo(b.x + b.w * 0.84, b.y - 2); ctx.stroke();
    if (b.floors >= 4) { ctx.fillStyle = '#7d5a33'; ctx.fillRect(b.x + b.w * 0.68, b.y - 20, 13, 18); }
  };
  const drawTree = t => {
    if (!vis(t.x, t.y, 90)) return;
    ctx.fillStyle = 'rgba(25,45,25,.30)'; ctx.beginPath(); ctx.ellipse(t.x + 8, t.y + 10, t.r * 0.95, t.r * 0.42, 0, 0, TAU); ctx.fill();
    if (t.pine) {
      ctx.fillStyle = '#6b4a2f'; ctx.fillRect(t.x - 3.5, t.y - 4, 7, 14);
      const greens = ['#2e6b45', '#35794e', '#3f8a58'];
      for (let i = 0; i < 3; i++) { const wdt = t.r * (1.25 - i * 0.3), top = t.y - t.r * (0.7 + i * 0.72);
        ctx.fillStyle = greens[i]; ctx.beginPath(); ctx.moveTo(t.x - wdt, top + t.r * 0.85); ctx.lineTo(t.x, top); ctx.lineTo(t.x + wdt, top + t.r * 0.85); ctx.closePath(); ctx.fill(); }
      if (inSnow(t.x, t.y)) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.moveTo(t.x - t.r * 0.34, t.y - t.r * 1.55); ctx.lineTo(t.x, t.y - t.r * 2.14); ctx.lineTo(t.x + t.r * 0.34, t.y - t.r * 1.55); ctx.closePath(); ctx.fill(); }
    } else {
      ctx.fillStyle = '#6b4a2f'; ctx.fillRect(t.x - 4, t.y - 6, 8, 16);
      const base = t.hue < 0.18 ? '#d98a3c' : t.hue < 0.3 ? '#c96f7a' : '#4e9a52';
      for (const [ox, oy, rr2, c] of [[0,-t.r*0.75,t.r,base],[-t.r*0.62,-t.r*0.35,t.r*0.68,base],[t.r*0.62,-t.r*0.35,t.r*0.68,base],[0,-t.r*1.15,t.r*0.66,'#63b368']]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(t.x + ox, t.y + oy, rr2, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,220,.35)'; ctx.beginPath(); ctx.arc(t.x - t.r * 0.35, t.y - t.r * 1.05, t.r * 0.4, 0, TAU); ctx.fill();
    }
  };
  const paint = [];
  for (const b of buildings) paint.push([b.y + b.h, () => drawBuilding(b)]);
  for (const t of trees) paint.push([t.y, () => drawTree(t)]);
  paint.sort((a, b) => a[0] - b[0]).forEach(p => p[1]());
  // palms around the oasis + lighthouse + shrine + clocktower: hero landmarks
  for (let i = 0; i < 9; i++) {
    const x = LM.oasis.x - 130 + hash2(i, 77) * 340, y = LM.oasis.y - 60 + hash2(77, i) * 220;
    ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 14, y - 52, x + 30, y - 86); ctx.stroke();
    ctx.strokeStyle = '#3f9a52'; ctx.lineWidth = 6;
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.4; ctx.beginPath(); ctx.moveTo(x + 30, y - 86); ctx.quadraticCurveTo(x + 30 + Math.cos(a) * 44, y - 96 + Math.sin(a) * 20, x + 30 + Math.cos(a) * 66, y - 72 + Math.sin(a) * 34); ctx.stroke(); }
  }
  (function lighthouse() { const { x, y } = LM.light;
    ctx.fillStyle = 'rgba(30,35,30,.3)'; ctx.beginPath(); ctx.ellipse(x + 16, y + 8, 52, 16, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#f4efe2' : '#c94f4f'; const wdt = 46 - i * 4.4; ctx.fillRect(x - wdt / 2, y - i * 44 - 44, wdt, 44); }
    ctx.fillStyle = '#33404f'; rr(x - 24, y - 252, 48, 34, 6); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(x, y - 235, 13 + Math.sin(G.t * 3) * 2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#33404f'; ctx.beginPath(); ctx.moveTo(x - 30, y - 252); ctx.lineTo(x, y - 288); ctx.lineTo(x + 30, y - 252); ctx.closePath(); ctx.fill();
    const beam = ctx.createLinearGradient(x, y - 235, x + 620, y - 320);
    beam.addColorStop(0, 'rgba(255,233,168,.34)'); beam.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(x, y - 235); ctx.lineTo(x + 640, y - 370); ctx.lineTo(x + 640, y - 190); ctx.closePath(); ctx.fill();
  })();
  (function clocktower() { const { x, y } = LM.clock;
    ctx.fillStyle = 'rgba(30,35,30,.3)'; ctx.beginPath(); ctx.ellipse(x + 14, y + 6, 46, 14, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8d3ae'; rr(x - 27, y - 196, 54, 196, 6); ctx.fill();
    ctx.fillStyle = '#c9b18a'; for (let i = 0; i < 5; i++) ctx.fillRect(x - 27, y - 40 - i * 38, 54, 5);
    ctx.fillStyle = '#fff8e7'; ctx.beginPath(); ctx.arc(x, y - 158, 24, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#33404f'; ctx.lineWidth = 3.4; ctx.stroke();
    const ha = G.dayT * TAU * 2 - Math.PI / 2, ma = G.dayT * TAU * 24;
    ctx.beginPath(); ctx.moveTo(x, y - 158); ctx.lineTo(x + Math.cos(ha) * 13, y - 158 + Math.sin(ha) * 13);
    ctx.moveTo(x, y - 158); ctx.lineTo(x + Math.cos(ma) * 19, y - 158 + Math.sin(ma) * 19); ctx.stroke();
    ctx.fillStyle = '#b5523c'; ctx.beginPath(); ctx.moveTo(x - 38, y - 196); ctx.lineTo(x, y - 262); ctx.lineTo(x + 38, y - 196); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y - 266, 6, 0, TAU); ctx.fill();
  })();
  (function shrine() { const { x, y } = LM.frost;
    ctx.strokeStyle = '#b5523c'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 58, y + 10); ctx.lineTo(x - 58, y - 104); ctx.moveTo(x + 58, y + 10); ctx.lineTo(x + 58, y - 104);
    ctx.moveTo(x - 86, y - 112); ctx.quadraticCurveTo(x, y - 138, x + 86, y - 112); ctx.moveTo(x - 66, y - 72); ctx.lineTo(x + 66, y - 72); ctx.stroke();
    const cols = ['#ef476f','#ffd166','#4fa8c9','#5dba7a','#ffffff'];
    for (let i = 0; i < 12; i++) { const fx = x - 150 + i * 27, fy = y - 66 + Math.sin(i * 1.3 + G.t * 2) * 5; ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 20, fy + 3); ctx.lineTo(fx + 10, fy + 22); ctx.closePath(); ctx.fill(); }
  })();
  // camp tents + farm windmill + sunflower rows
  for (const [x, y, c] of [[700,1240,'#e0a83c'],[820,1120,'#4fa8c9'],[640,1060,'#c96f7a']]) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 42, y + 26); ctx.lineTo(x, y - 40); ctx.lineTo(x + 42, y + 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(x - 13, y + 26); ctx.lineTo(x, y - 8); ctx.lineTo(x + 13, y + 26); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ff8c42'; ctx.beginPath(); ctx.arc(760, 1210, 12 + Math.sin(G.t * 9) * 3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(760, 1214, 6.5, 0, TAU); ctx.fill();
  (function windmill() { const x = LM.farm.x + 190, y = LM.farm.y - 170;
    ctx.fillStyle = '#e8d3ae'; ctx.beginPath(); ctx.moveTo(x - 26, y + 90); ctx.lineTo(x - 13, y - 70); ctx.lineTo(x + 13, y - 70); ctx.lineTo(x + 26, y + 90); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5523c'; ctx.beginPath(); ctx.moveTo(x - 20, y - 70); ctx.lineTo(x, y - 104); ctx.lineTo(x + 20, y - 70); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f6ead2'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const a = G.t * 0.55 + i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(x, y - 62); ctx.lineTo(x + Math.cos(a) * 82, y - 62 + Math.sin(a) * 82); ctx.stroke(); }
  })();
  for (let i = 0; i < 46; i++) { const x = 2860 + hash2(i, 13) * 430, y = 1980 + hash2(13, i) * 150; if (!vis(x, y)) continue;
    ctx.strokeStyle = '#4e7d3a'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 26); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y - 32, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7d5a33'; ctx.beginPath(); ctx.arc(x, y - 32, 5, 0, TAU); ctx.fill(); }
  // boats, traffic, parked cars, people
  for (const b of boats) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(38, 0); ctx.lineTo(24, 15); ctx.lineTo(-24, 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8e7'; ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(0, -46); ctx.lineTo(27, -5); ctx.closePath(); ctx.fill(); ctx.restore(); }
  for (const t of traffic) if (vis(t.x, t.y)) drawCar(t, false);
  for (const c of cars) if (vis(c.x, c.y)) drawCar(c, G.player.inCar === c);
  for (const n of npcs) if (vis(n.x, n.y)) drawPerson(n.x, n.y, n.a, n.walk, n.coat, n.hat, false);
  // quest beacon + waypoint + route ribbon
  const tg = target();
  if (tg && G.mode === 'play') {
    const pulse = 66 + Math.sin(G.t * 4) * 10;
    const bg = ctx.createRadialGradient(tg.x, tg.y, 4, tg.x, tg.y, pulse + 46);
    bg.addColorStop(0, 'rgba(255,209,102,.85)'); bg.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(tg.x, tg.y, pulse + 46, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -G.t * 60;
    ctx.beginPath(); ctx.arc(tg.x, tg.y, pulse, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166'; const bob = Math.sin(G.t * 4) * 9;
    ctx.beginPath(); ctx.moveTo(tg.x - 17, tg.y - 118 + bob); ctx.lineTo(tg.x + 17, tg.y - 118 + bob); ctx.lineTo(tg.x, tg.y - 88 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.lineWidth = 6; ctx.setLineDash([4, 22]); ctx.lineDashOffset = -G.t * 90;
    ctx.beginPath(); ctx.moveTo(G.player.x, G.player.y); ctx.quadraticCurveTo((G.player.x + tg.x) / 2, (G.player.y + tg.y) / 2 - 160, tg.x, tg.y); ctx.stroke(); ctx.setLineDash([]);
  }
  if (G.waypoint) { ctx.save(); ctx.translate(G.waypoint.x, G.waypoint.y); ctx.rotate(Math.PI / 4 + G.t);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-11, -11, 22, 22); ctx.strokeStyle = '#2e7fb8'; ctx.lineWidth = 4; ctx.strokeRect(-11, -11, 22, 22); ctx.restore(); }
  if (!G.player.inCar && G.mode !== 'title') drawPerson(G.player.x, G.player.y, G.player.a, G.player.walk, '#c94f4f', true, true);
  // landmark nameplates (fade in when reasonably zoomed / near)
  for (const l of LANDMARKS) if (vis(l.x, l.y, 260) && (z > 0.55 || G.mode === 'title')) label(l.x, l.y - 96, l.icon + ' ' + l.name, z > 0.8 ? 22 : 30);
  // drifting cloud shadows
  for (const c of G.clouds) if (vis(c.x, c.y, c.r)) { ctx.fillStyle = 'rgba(30,50,70,.13)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.42, 0.2, 0, TAU); ctx.fill(); }
  // birds
  ctx.strokeStyle = 'rgba(30,45,60,.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const b of G.birds) if (vis(b.x, b.y)) { const f = Math.sin(G.t * 10 + b.ph) * 7; ctx.beginPath(); ctx.moveTo(b.x - 13, b.y - f); ctx.quadraticCurveTo(b.x, b.y + 4, b.x + 13, b.y - f); ctx.stroke(); }
  ctx.restore();
}

/* ---------------- atmosphere + HUD ---------------- */
function atmosphere() {
  const d = G.dayT; // 0 dawn, .25 noon, .5 dusk, .75 midnight
  const sun = Math.sin(d * TAU); // -1..1
  if (sun < 0.25) {
    const night = clamp((0.25 - sun) / 1.1, 0, 0.62);
    ctx.fillStyle = 'rgba(16,24,58,' + night + ')'; ctx.fillRect(0, 0, W, H);
    if (night > 0.25) for (let i = 0; i < 130; i++) { const x = hash2(i, 3) * W, y = hash2(3, i) * H * 0.7; ctx.fillStyle = 'rgba(255,255,240,' + (0.35 + 0.6 * Math.abs(Math.sin(G.t * 2 + i))) * night + ')'; ctx.fillRect(x, y, 2.4, 2.4); }
    // warm lamp glows at night
    if (night > 0.18) for (const l of lamps) {
      const sx = W / 2 + (l.x - G.cam.x) * G.cam.zoom, sy = H / 2 + (l.y - G.cam.y) * G.cam.zoom;
      if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 54); g.addColorStop(0, 'rgba(255,205,110,.75)'); g.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 54, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(sx, sy, 4, 0, TAU); ctx.fill();
    }
  } else if (sun < 0.55) { ctx.fillStyle = 'rgba(255,150,70,.13)'; ctx.fillRect(0, 0, W, H); }
  if (G.weather === 'mist') { ctx.fillStyle = 'rgba(225,235,240,.30)'; ctx.fillRect(0, 0, W, H); }
  if (G.weather === 'rain') {
    ctx.fillStyle = 'rgba(60,80,110,.18)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(190,220,245,.65)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < 170; i++) { const x = (hash2(i, 8) * (W + 200) + G.t * 260) % (W + 200) - 100, y = (hash2(8, i) * H + G.t * 780) % H; ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 19); }
    ctx.stroke();
  }
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,18,28,.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
function minimap(x, y, w, h, big) {
  ctx.save();
  ctx.fillStyle = 'rgba(18,30,42,.86)'; rr(x - 8, y - 8, w + 16, h + 16, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,225,160,.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); rr(x, y, w, h, 10); ctx.clip();
  const sx = v => x + v / WORLD.w * w, sy = v => y + v / WORLD.h * h;
  ctx.fillStyle = '#79b368'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#e8c07a'; ctx.fillRect(sx(2950), sy(2050), w * 0.3, h * 0.32);
  ctx.fillStyle = '#dfe9ee'; ctx.fillRect(x, y, w * 0.3, h * 0.26);
  ctx.fillStyle = '#4fa8c9'; ctx.fillRect(x, sy(2746), w, h * 0.09); ctx.fillRect(sx(4024), y, w * 0.05, h);
  ctx.beginPath(); ctx.ellipse(sx(LAKE.x), sy(LAKE.y), LAKE.rx / WORLD.w * w, LAKE.ry / WORLD.h * h, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#f2e3c6'; ctx.lineWidth = big ? 3.4 : 2.2;
  for (const r of ROADS) { ctx.beginPath(); r.forEach((p, i) => i ? ctx.lineTo(sx(p[0]), sy(p[1])) : ctx.moveTo(sx(p[0]), sy(p[1]))); ctx.stroke(); }
  if (big) { // biome blobs so the big map reads like the valley, not a blank chart
    ctx.fillStyle = 'rgba(46,107,69,.55)';
    for (let i = 0; i < 70; i++) { const bx = sx(150 + hash2(i, 41) * 1500), by = sy(750 + hash2(41, i) * 1250); ctx.beginPath(); ctx.arc(bx, by, 7 + hash2(i, 9) * 9, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(217,168,60,.8)';
    for (let i = 0; i < 6; i++) ctx.fillRect(sx(2720 + (i % 3) * 300), sy(1560 + Math.floor(i / 3) * 330), 272 / WORLD.w * w, 292 / WORLD.h * h);
    ctx.fillStyle = 'rgba(185,176,160,.95)'; ctx.fillRect(sx(1300), sy(1800), 960 / WORLD.w * w, 630 / WORLD.h * h);
  }
  for (const l of LANDMARKS) { ctx.fillStyle = l.tint; ctx.beginPath(); ctx.arc(sx(l.x), sy(l.y), big ? 6 : 4.4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
    if (big) { const flip = sx(l.x) > x + w - 190; ctx.fillStyle = '#fff8e7'; ctx.font = '700 15px Georgia,serif';
      ctx.textAlign = flip ? 'right' : 'left'; ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 4;
      ctx.fillText(l.name, sx(l.x) + (flip ? -11 : 11), sy(l.y) + 5); ctx.shadowBlur = 0; } }
  const tg = target();
  if (tg && G.mode === 'play') { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(sx(G.player.x), sy(G.player.y)); ctx.lineTo(sx(tg.x), sy(tg.y)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(sx(tg.x), sy(tg.y), 8 + Math.sin(G.t * 5) * 2.4, 0, TAU); ctx.fill(); }
  ctx.save(); ctx.translate(sx(G.player.x), sy(G.player.y)); ctx.rotate(G.player.a);
  ctx.fillStyle = '#ff5a5a'; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#ffe9a8'; ctx.font = '700 13px Georgia,serif'; ctx.textAlign = 'left'; ctx.fillText('AURELIA VALE', x + 2, y - 14);
}
function hud() {
  if (G.mode === 'title') return;
  const q = QUESTS[Math.min(G.quest, QUESTS.length - 1)], tg = target();
  // quest card
  ctx.fillStyle = 'rgba(18,30,42,.86)'; rr(22, 20, 472, 118, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,225,160,.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166'; ctx.font = '700 15px Georgia,serif';
  ctx.fillText('✉  COURIER QUEST  ' + Math.min(G.quest + 1, 8) + ' / 8' + (G.phase === 'pickup' ? '  ·  PICK UP' : '  ·  DELIVER'), 42, 50);
  ctx.fillStyle = '#fff8e7'; ctx.font = '700 23px Georgia,serif';
  ctx.fillText(G.mode === 'win' ? 'Every parcel delivered!' : (G.phase === 'pickup' ? 'Collect ' + q.cargo : 'Deliver to ' + LM[q.to].name), 42, 82);
  ctx.fillStyle = '#cfe0ee'; ctx.font = '17px Georgia,serif';
  const d = tg ? Math.round(dist(G.player, tg) / 10) : 0;
  ctx.fillText(G.mode === 'win' ? 'The valley thanks you, courier.' : tg.name + '  ·  ' + d + ' m  ·  reward ' + q.pay + ' coins', 42, 110);
  // purse + clock + weather
  ctx.fillStyle = 'rgba(18,30,42,.86)'; rr(22, 150, 300, 46, 13); ctx.fill(); ctx.strokeStyle = 'rgba(255,225,160,.45)'; ctx.stroke();
  const hh = Math.floor(((G.dayT + 0.25) % 1) * 24), mm = Math.floor((((G.dayT + 0.25) % 1) * 24 % 1) * 60);
  ctx.fillStyle = '#fff8e7'; ctx.font = '700 19px Georgia,serif';
  ctx.fillText('🪙 ' + G.coins + '    ' + (hh < 6 || hh >= 19 ? '🌙' : '☀') + ' ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + '    ' + (G.weather === 'rain' ? '🌧 rain' : G.weather === 'mist' ? '🌫 mist' : '✨ clear'), 40, 180);
  // progress pips
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i < G.delivered ? '#ffd166' : 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(42 + i * 30, 222, 9, 0, TAU); ctx.fill(); }
  // controls footer
  ctx.fillStyle = 'rgba(18,30,42,.78)'; rr(22, H - 58, 760, 40, 12); ctx.fill();
  ctx.fillStyle = '#e8f0f8'; ctx.font = '16.5px Georgia,serif';
  ctx.fillText('WASD / arrows move · Shift sprint · E drive / park · Click waypoint · Wheel zoom · N time · M sound', 40, H - 32);
  if (G.player.inCar) { ctx.fillStyle = '#ffd166'; ctx.font = '700 20px Georgia,serif'; ctx.textAlign = 'right';
    ctx.fillText(Math.abs(Math.round(G.player.inCar.v * 0.36)) + ' km/h', W - 34, H - 86); ctx.textAlign = 'left'; }
  // off-screen quest arrow
  if (tg && G.mode === 'play') {
    const sx = W / 2 + (tg.x - G.cam.x) * G.cam.zoom, sy = H / 2 + (tg.y - G.cam.y) * G.cam.zoom;
    if (sx < 30 || sx > W - 30 || sy < 30 || sy > H - 30) {
      const a = Math.atan2(sy - H / 2, sx - W / 2);
      const ax = clamp(sx, 56, W - 56), ay = clamp(sy, 150, H - 90);
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -15); ctx.lineTo(-6, 0); ctx.lineTo(-14, 15); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,0,.7)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
      label(ax, ay + 44, d + ' m', 17);
    }
  }
  if (G.msgT > 0 && G.msg) label(W / 2, 66, G.msg, 21);
  minimap(W - 292, 44, 252, 180, false);
}
function titleScreen() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(10,24,40,.18)'); g.addColorStop(0.62, 'rgba(10,24,40,.34)'); g.addColorStop(1, 'rgba(10,24,40,.78)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '700 21px Georgia,serif';
  ctx.fillText('✦  AN  OPEN-WORLD  COURIER  ADVENTURE  ✦', W / 2, 118);
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#fff8e7'; ctx.font = '700 104px Georgia,serif'; ctx.fillText('AURELIA VALE', W / 2, 228);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'italic 27px Georgia,serif';
  ctx.fillText('Eight parcels. One valley. Port, pinewood, mirror lake, frostpeak & ember dunes.', W / 2, 278);
  // feature chips
  const chips = ['🗺 4200×3000 world', '🚗 drive anywhere', '🌦 day · night · weather', '🧭 8 courier quests', '🏔 8 landmarks'];
  ctx.font = '700 18px Georgia,serif';
  let total = 0; const widths = chips.map(c => ctx.measureText(c).width + 38); total = widths.reduce((a, b) => a + b + 12, -12);
  let cx = W / 2 - total / 2;
  chips.forEach((c, i) => { ctx.fillStyle = 'rgba(18,30,42,.82)'; rr(cx, 312, widths[i], 42, 21); ctx.fill(); ctx.strokeStyle = 'rgba(255,225,160,.55)'; ctx.stroke();
    ctx.fillStyle = '#fff8e7'; ctx.fillText(c, cx + widths[i] / 2, 340); cx += widths[i] + 12; });
  const pulse = 1 + Math.sin(G.t * 3.4) * 0.025;
  ctx.save(); ctx.translate(W / 2, 560); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#c94f4f'; rr(-238, -36, 476, 72, 36); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff8e7'; ctx.font = '700 30px Georgia,serif'; ctx.fillText('▶   START DELIVERING', 0, 11); ctx.restore();
  ctx.fillStyle = '#e8f0f8'; ctx.font = '19px Georgia,serif';
  ctx.fillText('WASD / arrows to walk · Shift to sprint · E to drive a parked car · Click to set a waypoint', W / 2, 652);
  ctx.fillStyle = '#bcd2e4'; ctx.font = '16.5px Georgia,serif';
  ctx.fillText('Follow the golden beacon. Roads are fast, fields are slow, the lake is for boats. Press Enter or click to begin.', W / 2, 682);
}
function winScreen() {
  ctx.fillStyle = 'rgba(14,26,42,.42)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '700 22px Georgia,serif'; ctx.fillText('✦  ALL  EIGHT  PARCELS  DELIVERED  ✦', W / 2, 190);
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff8e7'; ctx.font = '700 84px Georgia,serif'; ctx.fillText('VALLEY LEGEND!', W / 2, 282);
  ctx.shadowBlur = 0;
  const mins = Math.floor(G.elapsed / 60), secs = Math.floor(G.elapsed % 60);
  ctx.fillStyle = 'rgba(18,30,42,.88)'; rr(W / 2 - 350, 322, 700, 150, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,225,160,.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = '700 30px Georgia,serif';
  ctx.fillText('🪙  ' + G.coins + ' coins earned', W / 2, 380);
  ctx.fillStyle = '#e8f0f8'; ctx.font = '20px Georgia,serif';
  ctx.fillText('Route time  ' + mins + ':' + String(secs).padStart(2, '0') + '  ·  Port → Clocktower → Pinewood → Frostpeak', W / 2, 422);
  ctx.fillText('→ Mirror Lake → Sunfield → Ember Dunes → Lighthouse → home.', W / 2, 452);
  ctx.fillStyle = '#fff8e7'; ctx.font = '700 24px Georgia,serif';
  ctx.fillText('Press R to ride the valley again', W / 2, 548);
  for (let i = 0; i < 90; i++) { const x = (hash2(i, 21) * W + G.t * (30 + hash2(i, 2) * 60)) % W, y = (hash2(21, i) * H + G.t * (70 + hash2(i, 5) * 90)) % H;
    ctx.save(); ctx.translate(x, y); ctx.rotate(G.t * 2 + i); ctx.fillStyle = ['#ffd166','#ef476f','#4fa8c9','#5dba7a'][i % 4]; ctx.fillRect(-6, -3, 12, 6); ctx.restore(); }
}

/* ---------------- screenshot poses (?shot=…) ---------------- */
function poseShot() {
  const s = { start: 'start', play: 'play', end: 'end', map: 'map', 1: 'start', 2: 'play', 3: 'end', 4: 'map' }[SHOT];
  if (!s) return false;
  for (let i = 0; i < 6; i++) update(0.5); // settle traffic, townsfolk and boats into the world
  G.t = 12.5;
  if (s === 'start') { G.mode = 'title'; G.dayT = 0.30; G.cam.x = 2050; G.cam.y = 1420; G.cam.zoom = 0.40; }
  if (s === 'play') { // golden hour in the city, driving past the clocktower
    G.mode = 'play'; G.dayT = 0.44; G.quest = 0; G.phase = 'deliver'; G.coins = 140; G.delivered = 0;
    const c = cars[0]; c.x = 1560; c.y = 2220; c.a = -0.62; c.v = 260; c.parked = false;
    G.player.inCar = c; G.player.x = c.x; G.player.y = c.y; G.player.a = c.a;
    G.cam.x = 1680; G.cam.y = 2100; G.cam.zoom = 0.78; G.msg = 'Deliver to Clocktower Square'; G.msgT = 9;
  }
  if (s === 'end') { G.mode = 'win'; G.dayT = 0.50; G.coins = 1060; G.delivered = 8; G.quest = 8; G.elapsed = 754;
    G.player.x = LM.light.x - 120; G.player.y = LM.light.y + 90; G.cam.x = LM.light.x - 160; G.cam.y = LM.light.y + 40; G.cam.zoom = 0.66; }
  if (s === 'map') { // the whole valley + route, from the lake shore at noon
    G.mode = 'play'; G.dayT = 0.26; G.quest = 4; G.phase = 'deliver'; G.coins = 470; G.delivered = 4;
    G.player.x = 2380; G.player.y = 1180; G.player.a = 0.7; G.waypoint = { x: LM.farm.x, y: LM.farm.y };
    G.cam.x = 2580; G.cam.y = 1120; G.cam.zoom = 0.60; G.msg = 'Mirror Lake → Sunfield Farm'; G.msgT = 9; G._bigMap = true;
  }
  return true;
}
const isShot = poseShot();

/* ---------------- main loop ---------------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!isShot) update(dt); else { G.t += dt; for (const t of traffic) { /* keep traffic posed */ } }
  drawWorld(); atmosphere(); hud();
  if (G._bigMap) minimap(300, 150, 680, 440, true);
  if (G.mode === 'title') titleScreen();
  if (G.mode === 'win') winScreen();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

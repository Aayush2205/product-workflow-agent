// The lab: one room in pixel art, a bench and a character for each agent. Drawing and movement only, no Claude calls.
const HEROES = { manager: { hero: "Meera" }, analysis: { hero: "Theo" }, prd: { hero: "Zoya" }, tests: { hero: "Marcus" } };
const LOOKS = { manager: "Top bun and plum coat", analysis: "Red curls and glasses", prd: "Long waves and scarf", tests: "Beard and goggles", other: "Dark bob and headphones" };
const lookFor = f => Object.hasOwn(LOOKS, f.look) ? f.look : HEROES[f.id] ? f.id : "other";

// Room size in art pixels. The manager has the raised bench at the top; specialists stand below in work order, three to a row.
const W = 288, WALL = 64, LANE0 = 78, TOP = 112, FIRST = 198, ROW = 86, GAPS = [96, 192], TICK = 90;
const rowsFor = n => Math.max(1, Math.ceil((n - 1) / 3));
const roomHeight = n => FIRST + (rowsFor(n) - 1) * ROW + 58;
const spot = i => { if (!i) return { x: 144, y: TOP, aisle: TOP + 52 }; const y = FIRST + ((i - 1) / 3 | 0) * ROW; return { x: 48 + (i - 1) % 3 * 96, y, aisle: y + 52 }; };

const INK = "#1b2230";
// skin, its shadow and a warm highlight; hair and its shine; coat, its shadow and lapel; shirt, trousers and shoes
const STYLE = {
  manager: { skin: "#a5673f", dim: "#87502f", lip: "#8a2f3c", hair: "#1f1a24", shine: "#433850", coat: "#8b3558", shade: "#6a2542", lapel: "#a94b71", top: "#f6efe2", legs: "#2b2f40", shoe: "#15171f" },
  analysis: { skin: "#f0c3a0", dim: "#d89f7c", lip: "#b8665a", hair: "#a5431f", shine: "#cf6a35", coat: "#f3f1ea", shade: "#ccd0d1", lapel: "#ffffff", top: "#2d7f86", legs: "#4a5670", shoe: "#6b4128" },
  prd: { skin: "#d49a6c", dim: "#b57c50", lip: "#a83e45", hair: "#4a2a1c", shine: "#7d4a2d", coat: "#34599a", shade: "#264378", lapel: "#4a72b8", top: "#f6efe2", legs: "#23283a", shoe: "#8b3a2c" },
  tests: { skin: "#6f4530", dim: "#573322", lip: "#4c2a20", hair: "#1d1a1b", shine: "#6d696b", coat: "#f3f1ea", shade: "#ccd0d1", lapel: "#ffffff", top: "#d2692f", legs: "#3b3f36", shoe: "#2a2320" },
  other: { skin: "#dfae86", dim: "#c08d66", lip: "#a85a52", hair: "#1c2130", shine: "#3d4765", coat: "#f3f1ea", shade: "#ccd0d1", lapel: "#ffffff", top: "#3f74b5", legs: "#3a3f4d", shoe: "#22242c" }
};
const ACCENTS = ["#d9553f", "#3f74b5", "#c98a24", "#a34d83", "#4d8a5c"];
const sum = s => [...s].reduce((n, c) => n + c.charCodeAt(0), 0);

const sprites = new Map(), pictures = new Map();
function picture(id) {
  if (!pictures.has(id)) { const p = { img: new Image(), ok: false }; p.img.onload = () => { p.ok = true; sprites.clear(); if (lab) paint(lab); }; p.img.src = "/_blob/" + encodeURIComponent(id); pictures.set(id, p); }
  return pictures.get(id);
}
// One pose of one character, drawn once and reused. Feet are at (20, 38) in a 40 by 40 tile.
function sprite(f, pose) {
  const { arms = "down", step = 0, back = false, blink = false, bob = 0 } = pose, look = lookFor(f);
  const key = [f.id, look, f.pic, arms, step, back, blink, bob].join();
  if (sprites.has(key)) return sprites.get(key);
  const c = document.createElement("canvas"); c.width = c.height = 40; const g = c.getContext("2d");
  const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(20 + x, 38 + y, w, h); };
  const p = f.pic && picture(f.pic);
  if (p?.ok) {
    const k = Math.min(26 / p.img.width, 31 / p.img.height), w = Math.max(1, Math.round(p.img.width * k)), h = Math.max(1, Math.round(p.img.height * k));
    g.imageSmoothingQuality = "high"; g.drawImage(p.img, 20 - (w >> 1) + (step === 1 ? 1 : step === 2 ? -1 : 0), 38 - h - (step || bob || arms === "up" ? 1 : 0), w, h);
  } else {
    const s = STYLE[look], y = -bob, accent = ACCENTS[sum(f.id) % ACCENTS.length], top = look === "other" ? accent : s.top;
    // legs and shoes
    for (const [x, up] of [[-5, step === 1], [1, step === 2]]) { r(x, -7 - up, 4, 6, s.legs); r(x + 3, -7 - up, 1, 6, INK); r(x - (x < 0 ? 1 : 0), -2 - up, 5, 2, s.shoe); }
    hairBehind(r, look, s, y, back);
    // coat: shoulders, open front, lapels, pocket and hem
    r(-6, y - 16, 12, 13, s.coat); r(-7, y - 15, 14, 11, s.coat); r(4, y - 15, 3, 12, s.shade); r(-7, y - 4, 14, 1, s.shade);
    if (back) { r(0, y - 9, 1, 6, s.shade); r(-4, y - 9, 8, 1, s.shade); }
    else { r(-2, y - 16, 4, 10, top); r(-3, y - 16, 1, 6, s.lapel); r(2, y - 16, 1, 6, s.lapel); r(-1, y - 6, 2, 3, s.legs); r(-6, y - 8, 3, 1, s.shade); r(-2, y - 7, 4, 1, INK); }
    // neck, ears and a rounded head
    r(-2, y - 18, 4, 3, s.dim); r(-5, y - 28, 10, 11, s.skin); r(-6, y - 27, 12, 9, s.skin); r(4, y - 26, 2, 8, s.dim); r(-4, y - 18, 8, 1, s.dim); r(-7, y - 23, 1, 3, s.skin); r(6, y - 23, 1, 3, s.dim);
    if (!back) {
      if (blink) { r(-4, y - 22, 2, 1, INK); r(2, y - 22, 2, 1, INK); }
      else { r(-4, y - 23, 2, 2, "#fff"); r(-3, y - 23, 1, 2, INK); r(2, y - 23, 2, 2, "#fff"); r(2, y - 23, 1, 2, INK); }
      r(-4, y - 25, 2, 1, s.hair); r(2, y - 25, 2, 1, s.hair); r(0, y - 21, 1, 1, s.dim); r(-1, y - 19, 3, 1, s.lip);
    }
    hairFront(r, look, s, y, back, accent);
    limbs(r, y, arms, s.coat, s.skin);
  }
  // A dark edge around the shape keeps characters readable against the room.
  const o = document.createElement("canvas"); o.width = o.height = 40; const q = o.getContext("2d");
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.drawImage(c, dx, dy);
  q.globalCompositeOperation = "source-in"; q.fillStyle = INK; q.fillRect(0, 0, 40, 40); q.globalCompositeOperation = "source-over"; q.drawImage(c, 0, 0);
  sprites.set(key, o); return o;
}
// Hair is drawn in two layers, so long hair falls behind the shoulders.
function hairBehind(r, look, s, y, back) {
  if (look === "prd" && !back) { r(-8, y - 26, 16, 14, s.hair); r(-9, y - 20, 3, 9, s.hair); r(6, y - 20, 3, 9, s.hair); r(-8, y - 18, 1, 6, s.shine); }
  if (look === "other" && !back) r(-7, y - 26, 14, 10, s.hair);
}
function hairFront(r, look, s, y, back, accent) {
  const cap = (h, col = s.hair) => { r(-5, y - 30, 10, 2, col); r(-7, y - 28, 14, h, col); };
  if (look === "manager") { r(-3, y - 34, 6, 5, s.hair); r(-2, y - 35, 4, 1, s.hair); r(-2, y - 33, 2, 1, s.shine); r(-3, y - 30, 6, 1, "#e0a92e"); cap(back ? 9 : 2); r(-7, y - 27, 2, 4, s.hair); r(5, y - 27, 2, 4, s.hair); r(-4, y - 29, 5, 1, s.shine); if (!back) { r(-7, y - 20, 1, 2, "#e0a92e"); r(6, y - 20, 1, 2, "#e0a92e"); } }
  if (look === "analysis") { cap(back ? 8 : 2); for (const [x, h] of [[-8, 27], [-7, 30], [-4, 32], [0, 31], [3, 32], [5, 29], [6, 26]]) r(x, y - h, 3, 4, s.hair); for (const [x, h] of [[-6, 29], [-3, 31], [1, 30], [4, 31], [-7, 26], [7, 25]]) r(x, y - h, 1, 1, s.shine);
    if (!back) { const g = "#26303f"; r(-5, y - 24, 4, 1, g); r(1, y - 24, 4, 1, g); r(-5, y - 21, 4, 1, g); r(1, y - 21, 4, 1, g); for (const x of [-5, -2, 1, 4]) r(x, y - 23, 1, 2, g); r(-1, y - 23, 2, 1, g); r(-4, y - 20, 1, 1, "#d98a68"); r(4, y - 20, 1, 1, "#d98a68"); } }
  if (look === "prd") { cap(back ? 15 : 2); if (back) { r(-6, y - 14, 12, 3, s.hair); r(-3, y - 26, 1, 12, s.shine); r(2, y - 24, 1, 10, s.shine); } else { r(-7, y - 27, 3, 5, s.hair); r(-4, y - 27, 3, 1, s.hair); r(5, y - 27, 2, 7, s.hair); r(0, y - 29, 4, 1, s.shine); r(-4, y - 17, 8, 3, "#e0633f"); r(-4, y - 15, 8, 1, "#b84a2b"); r(1, y - 14, 3, 5, "#e0633f"); r(1, y - 10, 3, 1, "#f6efe2"); } }
  if (look === "tests") { r(-5, y - 29, 10, 1, s.hair); r(-6, y - 28, 12, back ? 8 : 2, s.hair); r(-3, y - 29, 3, 1, s.shine); r(-6, y - 26, 1, 3, s.hair); r(5, y - 26, 1, 3, s.hair);
    if (!back) { r(-6, y - 21, 2, 4, s.hair); r(4, y - 21, 2, 4, s.hair); r(-5, y - 18, 10, 2, s.hair); r(-3, y - 20, 7, 1, s.hair); r(-3, y - 16, 6, 1, s.hair); r(-1, y - 19, 3, 1, s.lip); r(-2, y - 17, 1, 1, s.shine); r(1, y - 17, 1, 1, s.shine); r(-4, y - 28, 3, 2, "#9fdcd6"); r(1, y - 28, 3, 2, "#9fdcd6"); r(-1, y - 28, 2, 1, "#3b4644"); r(-6, y - 28, 2, 1, "#3b4644"); r(4, y - 28, 2, 1, "#3b4644"); } }
  if (look === "other") { cap(back ? 11 : 2); if (!back) { r(-6, y - 27, 12, 2, s.hair); r(-7, y - 26, 2, 8, s.hair); r(5, y - 26, 2, 8, s.hair); } r(-3, y - 29, 5, 1, s.shine); r(-6, y - 31, 12, 1, accent); r(-8, y - 30, 2, 5, accent); r(6, y - 30, 2, 5, accent); r(-9, y - 25, 3, 5, accent); r(6, y - 25, 3, 5, accent); }
}
function limbs(r, y, arms, sleeve, hand) {
  const down = x => { r(x, y - 15, 3, 8, sleeve); r(x, y - 7, 3, 2, hand); };
  if (arms === "up") { down(-9); r(6, y - 23, 3, 10, sleeve); r(6, y - 26, 3, 3, hand); }
  else if (arms === "cheer") { r(-9, y - 23, 3, 10, sleeve); r(-9, y - 26, 3, 3, hand); r(6, y - 23, 3, 10, sleeve); r(6, y - 26, 3, 3, hand); }
  else if (arms === "a" || arms === "b") { const a = arms === "a" ? 0 : 2; r(-9, y - 15, 3, 5, sleeve); r(-9, y - 11 + a, 5, 2, hand); r(6, y - 15, 3, 5, sleeve); r(4, y - 9 - a, 5, 2, hand); }
  else if (arms === "carry") { r(-8, y - 14, 3, 5, sleeve); r(5, y - 14, 3, 5, sleeve); r(-5, y - 13, 10, 7, "#ef5b4c"); r(-5, y - 14, 4, 1, "#ef5b4c"); r(-3, y - 11, 6, 1, "#fff"); r(-3, y - 9, 4, 1, "#fff"); r(-6, y - 9, 2, 2, hand); r(4, y - 9, 2, 2, hand); }
  else if (arms === "sip") { down(-9); r(6, y - 15, 3, 4, sleeve); r(4, y - 18, 3, 3, hand); r(2, y - 20, 4, 4, "#fff"); }
  else if (arms === "hold") { r(-8, y - 14, 3, 5, sleeve); r(5, y - 14, 3, 5, sleeve); r(-6, y - 10, 3, 2, hand); r(3, y - 10, 3, 2, hand); }
  else if (arms === "reach") { down(-9); r(6, y - 15, 6, 3, sleeve); r(12, y - 15, 2, 3, hand); }
  else { down(-9); down(6); }
}

// The room itself never changes, so it is drawn once. An industrial chemistry lab somewhere hot and dry.
function drawRoom(n) {
  const H = roomHeight(n), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  // stained concrete floor with drains
  r(0, WALL, W, H - WALL, "#a79f8f");
  for (let y = WALL; y < H; y += 24) for (let x = 0; x < W; x += 24) { r(x, y, 24, 1, "#8f8778"); r(x, y, 1, 24, "#8f8778"); r(x + 1, y + 1, 23, 1, "#b5ad9c"); }
  for (let k = 0; k < 90; k++) r((k * 67 + 13) % W, WALL + (k * 41 + 7) % (H - WALL), 2 + k % 3, 1, k % 2 ? "#9a9283" : "#b9b1a1");
  for (const x of GAPS) for (let y = LANE0 + 62; y < H - 20; y += ROW) { r(x - 8, y, 16, 9, "#4c4a46"); for (let k = 0; k < 5; k++) r(x - 6 + k * 3, y + 2, 1, 5, "#8a857a"); }
  // painted lines: from the manager down to each specialist, then along the work order
  const line = (x, y, w, h) => r(x, y, w, h, "#e0a92e");
  line(143, TOP + 20, 2, 32); line(48, TOP + 50, 193, 2); for (const x of [48, 144, 239]) line(x, TOP + 50, 2, 8);
  for (let i = 1; i < n - 1; i++) if (i % 3) { const s = spot(i), x = s.x + 41; for (let k = 0; k < 5; k++) line(x + 8 + k, s.y + 4 + k, 2, 1), line(x + 8 + k, s.y + 12 - k, 2, 1); line(x, s.y + 8, 12, 1); }
  // walls, ducts and pipes
  r(0, 0, W, WALL, "#6d7f7c"); for (let x = 0; x < W; x += 12) r(x, 10, 1, WALL - 16, "#61726f"); for (let y = 20; y < WALL - 8; y += 10) r(0, y, W, 1, "#61726f");
  r(0, 40, W, 3, "#c97c3a"); r(0, WALL - 7, W, 7, "#3b4644"); r(0, WALL, W, 2, "#7d7566");
  r(0, 0, W, 10, "#48514f"); r(0, 2, W, 5, "#a4aeab"); r(0, 6, W, 1, "#7c8784"); for (let x = 14; x < W; x += 30) r(x, 1, 3, 8, "#5f6967");
  // desert outside the window
  r(3, 14, 32, 24, INK); r(5, 16, 28, 20, "#f0a35c"); r(5, 16, 28, 6, "#d9684a"); r(22, 19, 6, 6, "#ffe39b"); r(5, 29, 10, 7, "#a3503a"); r(9, 26, 6, 3, "#a3503a"); r(15, 32, 18, 4, "#c9783f"); r(25, 27, 2, 7, "#3f5a3a"); r(23, 28, 2, 3, "#3f5a3a"); r(27, 29, 2, 2, "#3f5a3a"); r(18, 16, 2, 20, INK);
  // two copper-topped reactor tanks
  for (const x of [40, 64]) { r(x + 8, 7, 4, 12, "#c97c3a"); r(x, 18, 20, 50, INK); r(x + 1, 24, 18, 40, "#b9c3c2"); r(x + 13, 24, 6, 40, "#8d9998"); r(x + 1, 19, 18, 6, "#c97c3a"); r(x + 13, 19, 6, 6, "#96562a"); r(x + 1, 36, 18, 1, "#6c7877"); r(x + 1, 52, 18, 1, "#6c7877"); r(x + 4, 40, 9, 9, INK); r(x + 5, 41, 7, 7, "#fbfbf6"); r(x + 3, 64, 3, 6, INK); r(x + 14, 64, 3, 6, INK); }
  // whiteboard of working notes
  r(92, 13, 52, 27, "#48514f"); r(94, 15, 48, 23, "#f3f1e6"); r(98, 19, 7, 7, "#1f8a83"); r(115, 19, 7, 7, "#e0a92e"); r(132, 19, 6, 7, "#ef5b4c"); r(106, 22, 8, 1, INK); r(123, 22, 8, 1, INK); r(98, 30, 30, 1, "#87908e"); r(98, 33, 20, 1, "#87908e");
  // heavy steel door with a warning light
  r(152, 14, 28, 50, INK); r(154, 16, 24, 48, "#7f5138"); r(154, 16, 24, 3, "#9b6749"); r(160, 23, 12, 8, "#f0c46a"); r(165, 23, 1, 8, INK); r(172, 42, 3, 6, "#d9d2c0"); r(154, 56, 24, 4, "#e0a92e"); for (let k = 0; k < 5; k++) r(156 + k * 5, 56, 2, 4, INK); r(163, 11, 6, 3, "#ef5b4c");
  // jars on two shelves
  for (const y of [28, 48]) { r(188, y, 34, 2, "#5a3d28"); for (let k = 0; k < 4; k++) { const h = 4 + (k * 3 + y) % 4, x = 190 + k * 8; r(x, y - 9, 6, 9, "#dce9e2"); r(x, y - h, 6, h, ["#ef5b4c", "#a57bd0", "#e0a92e", "#6b8f4e"][(k + y) % 4]); r(x + 1, y - 11, 4, 2, "#3b4644"); } }
  // fume cupboard, coffee machine, gas cylinders
  r(227, 14, 26, 50, INK); r(229, 16, 22, 26, "#2c4746"); r(229, 16, 22, 4, "#d9d2c0"); r(230, 42, 20, 20, "#d9d2c0"); r(239, 44, 2, 16, "#a39b88"); r(233, 33, 5, 7, "#dce9e2"); r(233, 36, 5, 4, "#a57bd0"); r(242, 31, 5, 9, "#dce9e2"); r(242, 36, 5, 4, "#ef5b4c");
  r(257, 32, 13, 32, "#2b3431"); r(259, 35, 9, 7, "#87908e"); r(261, 47, 5, 6, "#fbfbf6"); r(266, 34, 2, 2, "#ef5b4c");
  for (const [x, col] of [[273, "#b5452f"], [280, "#4e7a5a"]]) { r(x, 30, 6, 38, INK); r(x + 1, 32, 4, 35, col); r(x + 2, 28, 2, 3, "#d9d2c0"); }
  // manager's raised steel platform with a striped edge
  r(100, TOP - 16, 88, 38, "#5e6a68"); r(100, TOP - 16, 88, 2, "#8d9998"); for (let x = 102; x < 188; x += 6) r(x, TOP - 12, 3, 1, "#707d7a"); r(100, TOP + 18, 88, 5, "#e0a92e"); for (let x = 102; x < 186; x += 8) r(x, TOP + 18, 4, 5, INK);
  // drums and crates on the left, a battered sofa on the right
  for (const [x, y, col] of [[10, 98, "#b5652f"], [27, 98, "#47706c"], [18, 110, "#b5652f"]]) { r(x, y, 16, 21, INK); r(x + 1, y + 1, 14, 19, col); r(x + 1, y + 1, 14, 3, "#d9d2c0"); r(x + 1, y + 9, 14, 1, INK); r(x + 5, y + 12, 6, 5, "#e8dfc8"); }
  r(48, 112, 22, 18, INK); r(49, 113, 20, 16, "#a5794c"); r(49, 120, 20, 1, "#7b5733"); r(58, 113, 2, 16, "#7b5733");
  r(214, 100, 54, 24, INK); r(215, 101, 52, 10, "#6f4a36"); r(215, 111, 52, 11, "#8c5f45"); r(240, 111, 1, 11, "#54362a"); r(215, 104, 5, 18, "#54362a"); r(262, 104, 5, 18, "#54362a"); r(248, 113, 7, 1, "#c9a27a");
  for (let i = 0; i < n; i++) { const s = spot(i); r(s.x - 34, s.y + 16, 68, 3, i ? "#857d6e" : "#e0a92e"); }
  plant(r, 278, H - 6);
  return c;
}
function plant(r, x, y) { r(x - 5, y - 7, 11, 7, "#b5654a"); r(x - 6, y - 8, 13, 2, "#d08163"); r(x - 2, y - 24, 5, 16, "#4b7a45"); r(x - 7, y - 19, 3, 7, "#4b7a45"); r(x - 4, y - 14, 2, 3, "#4b7a45"); r(x + 5, y - 22, 3, 8, "#4b7a45"); r(x + 3, y - 16, 2, 3, "#4b7a45"); r(x - 1, y - 23, 1, 14, "#6f9f5f"); }

function flask(r, x, y, col, t, on) {
  r(x + 2, y - 10, 3, 4, "#dff3f0"); r(x + 1, y - 11, 5, 1, INK); r(x, y - 6, 7, 6, "#dff3f0"); r(x, y - 4, 7, 4, col);
  if (on) { r(x + 1 + t % 5, y - 4 - t % 3, 1, 1, "#fff"); r(x + 2 + t % 3, y - 13 - t % 6, 2, 1, "#fff"); r(x + 4 - t % 3, y - 17 - (t + 3) % 6, 2, 1, "#fff"); }
}
function bench(g, f, i, busy, t, folder) {
  const s = spot(i), x = s.x - 32, y = s.y - 6, on = busy, r = (a, b, w, h, col) => { g.fillStyle = col; g.fillRect(x + a, y + b, w, h); };
  r(-1, -1, 66, 24, INK); r(0, 0, 64, 4, "#e3e6e0"); r(0, 4, 64, 2, "#98a3a0"); r(0, 6, 64, 16, "#56635f"); r(0, 20, 64, 2, "#3b4644");
  const screen = (a, w, h) => { r(a - 1, 1 - h, w + 2, h + 1, INK); r(a, 2 - h, w, h - 2, on ? "#123c46" : "#26343f"); r(a + (w >> 1) - 2, 2, 4, 1, INK); };
  const kind = HEROES[f.id] ? f.id : "other", glow = on ? "#7ff0df" : "#4f8088";
  if (kind === "manager") { screen(44, 17, 14); [[46, 5], [52, 9], [57, 4]].forEach(([a, b], k) => r(a, -b, 2, 2, on && (t >> 2) % 3 === k ? "#f7d774" : glow)); r(3, 0, 11, 3, "#d8cba9"); r(3, -2, 11, 2, "#fff"); r(4, -4, 10, 2, "#e0a92e"); r(16, -2, 4, 4, "#ef5b4c"); }
  if (kind === "analysis") { screen(1, 20, 16); for (let k = 0; k < 5; k++) { const h = on ? 3 + (t * (k + 2) + k * 5 >> 1) % 9 : 10 - k * 2; r(2 + k * 4, -h, 3, h, k === 2 ? "#ff8a73" : glow); } r(46, 0, 12, 2, "#5b6677"); r(53, -10, 3, 10, "#5b6677"); r(47, -9, 6, 4, "#dfe5ea"); r(48, -12, 3, 8, "#dfe5ea"); r(46, -3, 8, 1, INK); }
  if (kind === "prd") { r(1, -6, 19, 8, "#2f8f9d"); r(3, -4, 15, 2, "#c6f4ee"); r(3, -1, 15, 2, "#c6f4ee"); const h = on ? 4 + (t >> 2) % 9 : 7; r(5, -6 - h, 11, h, "#fff"); for (let k = 1; k < h - 1; k += 2) r(7, -6 - h + k, k % 4 === 1 ? 7 : 5, 1, "#8b97a8"); r(45, -1, 16, 3, "#a34d83"); r(47, -4, 14, 3, "#e0a92e"); r(46, -7, 13, 3, "#1f8a83"); }
  if (kind === "tests") { r(1, -14, 11, 16, INK); r(2, -12, 9, 12, "#fff"); r(4, -10, 5, 3, "#e0a92e"); r(4, -5, 5, 2, on && t % 6 < 3 ? "#4d8a5c" : "#ef5b4c"); r(15, -5, 2, 6, "#dff3f0"); r(18, -5, 2, 6, "#dff3f0"); r(15, -2, 2, 3, "#e58b3c"); r(18, -3, 2, 4, "#1f8a83"); flask(r, 45, 1, "#a57bd0", t, on); flask(r, 55, 1, "#ef5b4c", t + 2, on); }
  if (kind === "other") { screen(1, 18, 12); for (let k = 0; k < 3; k++) r(3, -8 + k * 3, on ? 4 + (t + k * 4) % 10 : 9 - k * 2, 1, glow); flask(r, 50, 1, "#e0a92e", t, on); }
  if (folder) { const b = t % 8 < 4 ? 0 : 1; r(26, -4 - b, 13, 8, INK); r(27, -3 - b, 11, 6, "#ef5b4c"); r(29, -1 - b, 7, 1, "#fff"); r(29, 1 - b, 5, 1, "#fff"); }
}

// Things people do between jobs. `at` is where; `pose` picks arms, bounce or a back view for each beat; `prop` draws what they hold.
// k counts up from 0, p(x, y, w, h, colour) draws relative to the person's feet.
const beat = (k, n = 4) => k % n < n / 2;
const steam = (p, x, y, k, col = "#fff") => { p(x + k % 3, y - k % 7, 1, 2, col); p(x + 3 - k % 3, y - 3 - (k + 3) % 7, 1, 2, col); };
const note = (p, x, y) => { p(x, y, 1, 5, INK); p(x, y, 3, 1, INK); p(x - 2, y + 4, 3, 2, INK); };
const glass = (p, x, y, col, k) => { p(x + 2, y - 2, 4, 3, "#dff3f0"); p(x, y + 1, 8, 7, "#dff3f0"); p(x, y + 3, 8, 5, col); p(x + 1 + k % 6, y + 6 - k % 4, 1, 1, "#fff"); };
const DOINGS = {
  pour: { at: "home", chem: 1, for: 46, busy: 1, pose: k => ({ arms: "hold", bob: beat(k, 8) ? 1 : 0 }), prop: (p, k) => { p(4, -17, 5, 6, "#dff3f0"); p(4, -14, 5, 3, "#a57bd0"); if (k % 9 < 5) p(1, -12 + k % 3, 1, 4, "#a57bd0"); p(-6, -10, 7, 5, "#dff3f0"); p(-6, -5 - Math.min(4, k / 10 | 0), 7, Math.min(4, k / 10 | 0), "#a57bd0"); if (k > 34) steam(p, -5, -14, k); } },
  shake: { at: "home", chem: 1, for: 34, pose: k => ({ arms: "up", bob: beat(k, 2) ? 1 : 0 }), prop: (p, k) => { const d = beat(k, 2) ? 0 : 2; p(7 + d, -33, 3, 8, "#dff3f0"); p(7 + d, -30, 3, 5, k > 22 ? "#ef5b4c" : "#e0a92e"); } },
  type: { at: "home", for: 50, busy: 1, pose: k => ({ arms: beat(k) ? "a" : "b" }) },
  notes: { at: "home", for: 44, pose: k => ({ arms: "hold", bob: beat(k, 12) ? 1 : 0 }), prop: (p, k) => { p(-5, -14, 10, 9, "#7b5733"); p(-4, -13, 8, 7, "#fff"); p(-3, -12, 1 + k % 6, 1, INK); p(-3, -10, 5, 1, "#87908e"); p(2 + k % 3, -11, 1, 4, "#ef5b4c"); } },
  bang: { at: "home", chem: 1, for: 40, pose: k => k < 14 ? { arms: "hold" } : { arms: k < 22 ? "cheer" : "down" }, prop: (p, k) => { if (k < 14) { p(-3, -12, 7, 5, "#dff3f0"); p(-3, -10, 7, 3, beat(k, 2) ? "#ef5b4c" : "#e0a92e"); steam(p, -2, -14, k); } else { const d = k - 14; if (d < 14) for (let j = 0; j < 9; j++) p(-3 + Math.round(Math.sin(j * 2.4) * (4 + d)), -20 + Math.round(Math.cos(j * 2.4) * (3 + d * .6)) - (d >> 1), 6 - (d >> 2), 6 - (d >> 2), j % 3 ? "#57504a" : "#ef9b4c"); p(-5, -24, 3, 2, "#3a322d"); p(1, -20, 4, 2, "#3a322d"); p(-3, -18, 2, 1, "#3a322d"); } } },
  heat: { at: "home", chem: 1, busy: 1, for: 60, pose: k => ({ arms: "reach", bob: beat(k, 10) ? 1 : 0 }), prop: (p, k) => { p(15, -12, 5, 2, "#5b6677"); p(16, -14 - k % 2, 3, 2 + k % 2, "#ffd45e"); p(17, -14, 1, 2, "#ef5b4c"); glass(p, 14, -24, ["#e0a92e", "#e58b3c", "#ef5b4c"][Math.min(2, k / 20 | 0)], k); steam(p, 15, -29, k); } },
  drip: { at: "home", chem: 1, busy: 1, for: 64, pose: k => ({ arms: beat(k, 16) ? "reach" : "hold" }), prop: (p, k) => { p(20, -36, 1, 27, "#5b6677"); p(15, -34, 5, 1, "#5b6677"); p(14, -36, 3, 13, "#dff3f0"); const h = Math.max(1, 11 - (k / 6 | 0)); p(14, -23 - h, 3, h, "#ef5b4c"); p(15, -23, 1, 2, INK); p(15, -21 + k % 4, 1, 1, "#ef5b4c"); glass(p, 12, -16, k > 40 ? "#d868a0" : "#e8e4d4", k); } },
  foam: { at: "home", chem: 1, for: 56, pose: k => k < 14 ? { arms: "reach" } : { arms: "cheer", bob: beat(k, 4) ? 1 : 0 }, prop: (p, k) => { p(13, -20, 6, 10, "#dff3f0"); p(13, -14, 6, 4, "#6b8f4e"); if (k < 14) return p(15, -25 + k % 6, 2, 2, "#e0a92e"); const h = Math.min(12, k - 14), c = ["#f7d774", "#fff2c4"]; for (let j = 0; j < h; j++) p(12 - (j % 3) + (k + j) % 2, -21 - j, 7 + j % 3, 2, c[j % 2]); p(10, -17, 3, Math.min(8, h), c[0]); p(19, -18, 3, Math.min(8, h), c[1]); } },
  fog: { at: "home", chem: 1, for: 58, pose: k => ({ arms: "hold", bob: beat(k, 12) ? 1 : 0 }), prop: (p, k) => { p(-6, -13, 12, 7, "#47706c"); p(-6, -13, 12, 2, "#dff3f0"); for (let j = 0; j < 8; j++) { const d = (k + j * 5) % 20; p(-6 + (j * 5) % 12 + (j % 2 ? d >> 1 : -(d >> 1)), -13 + (d >> 2), 5, 2, `rgba(255,255,255,${.9 - d / 26})`); } } },
  mix: { at: "home", chem: 1, busy: 1, for: 54, pose: k => ({ arms: beat(k) ? "a" : "b" }), prop: (p, k) => { p(-6, -15, 12, 9, INK); p(-5, -14, 10, 7, "#dff3f0"); p(-5, -12, 10, 5, k < 18 ? "#e0a92e" : k < 36 ? "#d9774a" : "#a57bd0"); p(-3 + [0, 2, 4, 2][k % 4], -20, 1, 11, "#fff"); p(-3 + k % 5, -11, 1, 1, "#fff"); } },
  tubes: { at: "lane", chem: 1, slide: 1, for: 60, pose: k => ({ arms: "hold", step: 1 + (k >> 2) % 2 }), prop: (p, k) => { p(-7, -11, 14, 3, "#a5794c"); ["#ef5b4c", "#e0a92e", "#a57bd0", "#6b8f4e"].forEach((c, j) => { p(-6 + j * 3, -17, 2, 6, "#dff3f0"); p(-6 + j * 3, -14 + (k >> 2) % 2, 2, 3, c); }); } },
  board: { at: [[104, LANE0], [128, LANE0]], for: 60, pose: k => ({ arms: beat(k) ? "up" : "reach", back: true }), prop: (p, k) => { for (let j = 0; j < Math.min(4, k / 13 | 0); j++) p(-6, -48 + j * 3, 12 - j * 2, 1, "#ef5b4c"); } },
  tank: { chem: 1, at: [[50, LANE0], [74, LANE0]], for: 48, pose: k => ({ arms: beat(k, 6) ? "up" : "reach", back: true }), prop: (p, k) => { p(-2 + k % 4, -34, 1, 3, "#ef5b4c"); steam(p, 8, -52, k); steam(p, 12, -50, k + 2); } },
  hood: { chem: 1, at: [[240, LANE0]], for: 52, pose: k => ({ arms: beat(k) ? "a" : "b", back: true }), prop: (p, k) => { p(-9, -58, 20, 1, beat(k, 4) ? "#7ff0df" : "#e8f7f3"); steam(p, -5, -48, k); steam(p, 4, -48, k + 3); } },
  jars: { at: [[196, LANE0], [212, LANE0]], for: 36, pose: k => k < 20 ? { arms: "up", back: true } : { arms: "hold" }, prop: (p, k) => { if (k >= 20) { p(-3, -14, 6, 8, "#dff3f0"); p(-3, -10, 6, 4, "#6b8f4e"); p(-2, -16, 4, 2, "#3b4644"); } } },
  coffee: { at: [[264, LANE0]], for: 48, pose: k => k < 16 ? { arms: "reach", back: true } : { arms: beat(k, 14) ? "sip" : "hold" }, prop: (p, k) => { if (k >= 16) steam(p, 2, -24, k); } },
  sweep: { at: "lane", for: 64, slide: 1, pose: k => ({ arms: "hold", bob: beat(k, 6) ? 1 : 0 }), prop: (p, k) => { const d = beat(k, 6) ? 0 : 3; for (let j = 0; j < 16; j++) p(6 + (j * (4 + d) >> 4), -16 + j, 1, 1, "#a5794c"); p(8 + d, -1, 7, 3, "#e0a92e"); p(17 + d, -1 - k % 3, 1, 1, "#857d6e"); } },
  dance: { at: "lane", for: 50, pose: k => ({ arms: k % 12 < 6 ? "cheer" : beat(k) ? "up" : "hold", bob: beat(k, 4) ? 2 : 0, step: 1 + (k >> 1) % 2 }), prop: (p, k) => { p(-7, -23, 2, 4, "#ef5b4c"); p(5, -23, 2, 4, "#ef5b4c"); note(p, 13, -32 - k % 8); if (k % 16 > 7) note(p, -13, -28 - k % 6); } },
  plane: { at: "lane", for: 42, pose: k => ({ arms: k < 10 ? "up" : "down" }), prop: (p, k) => { const d = k < 10 ? 0 : (k - 10) * 4; p(8 + d, -28 - Math.round(Math.sin(d / 18) * 6), 6, 1, "#fff"); p(8 + d, -27 - Math.round(Math.sin(d / 18) * 6), 3, 2, "#dfe5ea"); } },
  phone: { at: "lane", for: 56, slide: 1, pose: k => ({ arms: "sip", bob: beat(k, 8) ? 1 : 0 }), prop: (p, k) => { p(4, -23, 3, 5, INK); p(10, -36, 14, 9, INK); p(11, -35, 12, 7, "#fff"); for (let j = 0; j <= (k >> 2) % 3; j++) p(13 + j * 3, -32, 2, 2, INK); } },
  drum: { at: "lane", for: 60, slide: 2, pose: k => ({ arms: "reach", step: 1 + (k >> 1) % 2 }), prop: (p, k) => { p(13, -15, 16, 16, INK); p(14, -14, 14, 14, "#b5652f"); p(16 + (k >> 1) % 4 * 2, -12, 3, 3, "#e8dfc8"); p(20, -8, 2, 2, INK); } },
  sofa: { at: [[228, TOP + 8], [252, TOP + 8]], for: 80, sit: 1, pose: k => ({ arms: "down", blink: true, bob: beat(k, 24) ? 1 : 0 }), prop: (p, k) => { const y = -30 - k % 12, x = 7 + (k % 12 >> 2); p(x, y, 5, 1, "#fff"); p(x + 2, y + 1, 1, 1, "#fff"); p(x + 1, y + 2, 1, 1, "#fff"); p(x, y + 3, 5, 1, "#fff"); } },
  read: { at: [[228, TOP + 8], [252, TOP + 8]], for: 70, sit: 1, pose: () => ({ arms: "hold" }), prop: (p, k) => { p(-6, -14, 12, 7, "#a34d83"); p(-5, -13, 5, 5, "#fff"); p(1, -13, k % 20 < 3 ? 2 : 4, 5, "#fff"); } },
  cat: { at: "cat", for: 44, pose: k => ({ arms: "reach", bob: 0, step: 0, low: beat(k, 6) }), prop: (p, k) => { const y = -20 - k % 9; p(16, y, 2, 2, "#ef5b4c"); p(19, y, 2, 2, "#ef5b4c"); p(16, y + 2, 5, 1, "#ef5b4c"); p(17, y + 3, 3, 1, "#ef5b4c"); p(18, y + 4, 1, 1, "#ef5b4c"); } },
  water: { at: "plant", for: 34, pose: () => ({ arms: "reach" }), prop: (p, k) => { p(12, -17, 7, 6, "#47706c"); p(19, -16, 3, 2, "#47706c"); p(21, -13 + k % 5, 1, 2, "#7fc4d8"); p(23, -11 + (k + 2) % 5, 1, 2, "#7fc4d8"); } },
  inspect: { at: "crew", for: 40, only: "manager", pose: k => ({ arms: "hold", back: k % 20 < 9, bob: beat(k, 10) ? 1 : 0 }), prop: (p, k) => { if (k % 20 >= 9) { p(-5, -14, 10, 9, "#7b5733"); p(-4, -13, 8, 7, "#fff"); p(-2, -10, 1, 2, "#4d8a5c"); p(-1, -9, 1, 2, "#4d8a5c"); p(0, -11, 1, 3, "#4d8a5c"); } } }
};

// What people say in comic bubbles between jobs. Lines match what they are doing, or who they are.
const LINES = {
  pour: ["Easy… easy…", "One drop too many?"], shake: ["Shaken, not measured.", "Is it meant to fizz?"], heat: ["Smells like progress!", "Low heat. LOW heat!"], drip: ["Wait for it…", "Pink! It went pink!"],
  foam: ["Uh-oh.", "Somebody get a mop!"], fog: ["Ooh, spooky.", "Very dramatic."], mix: ["Stir, don't slosh.", "New colour!"], bang: ["I'm fine!", "That was on purpose."], tubes: ["Coming through!", "Don't bump me!"],
  hood: ["Fan's on. Phew."], tank: ["Pressure's good.", "Why is it humming?"], board: ["What if we did this…", "Boxes and arrows!"], jars: ["Who took the green one?"], coffee: ["Fuel first.", "Third cup. Don't judge."],
  sweep: ["Who made this mess?", "Oh. It was me."], dance: ["This is my song!"], plane: ["Wheee!"], phone: ["You're on mute!", "Can this be an email?"], drum: ["Heavier than it looks!"], sofa: ["Five more minutes…"],
  read: ["Plot twist!"], cat: ["Who's a good cat?", "Best colleague here."], water: ["Grow, little cactus!"], inspect: ["Looking good!", "Label your jars!"], type: ["Almost done…"], notes: ["Note to self…"],
  manager: ["Any blockers?", "Great work, team!", "Who has a job for us?"], analysis: ["Numbers never nap.", "Correlation? Maybe."], prd: ["Out of scope!", "Needs one more draft."], tests: ["I can break that.", "Works on my bench."], other: ["What's next?", "Ready when you are!"]
};
const lineFor = a => { const own = LINES[a.f.id] || LINES.other, all = Math.random() < .65 && LINES[a.doing] || own; return all[Math.random() * all.length | 0]; };

let lab = null, timer = 0;
const still = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const lanes = n => [LANE0, TOP + 52, ...Array.from({ length: rowsFor(n) }, (_, r) => FIRST + r * ROW + 52)];

function buildLab(el, list) {
  const n = list.length, H = roomHeight(n);
  el.innerHTML = `<canvas width="${W}" height="${H}" aria-hidden="true"></canvas>${list.map((f, i) => { const s = spot(i), role = f.hero === f.name ? "" : f.name;
    return `<button class="desk" data-a="desk" data-f="${esc(f.id)}" style="left:${(s.x - 42) / W * 100}%;top:${(s.y - 34) / H * 100}%;width:${84 / W * 100}%;height:${52 / H * 100}%"><span class="tag"><b>${esc(f.hero)}</b>${role ? `<span>${esc(role)}</span>` : ""}</span><em class="sr"></em></button>`; }).join("")}
    <canvas class="front" width="${W}" height="${H}" aria-hidden="true"></canvas>${list.map((f, i) => { const s = spot(i); return `<span class="say" style="left:${s.x / W * 100}%;bottom:${(H - s.y + 39) / H * 100}%" hidden></span>`; }).join("")}${list.map(() => '<span class="say talk" aria-hidden="true" hidden></span>').join("")}`;
  const [canvas, front] = el.querySelectorAll("canvas"), old = lab;
  lab = { el, canvas, list, n, g: canvas.getContext("2d"), g2: front.getContext("2d"), room: drawRoom(n), t: 0, talks: el.querySelectorAll(".talk"), quiet: 40, job: old?.job, target: old?.target, folder: old?.folder ?? null, party: 0,
    crew: list.map((f, i) => ({ f, i, state: "off", x: spot(i).x, y: spot(i).y, path: [], wave: 0, k: 0 })), cat: { x: 150, y: TOP + 52, path: [], act: "sit", k: 0, long: 30, dir: 1 } };
  sprites.clear(); clearInterval(timer); timer = setInterval(() => { if (!document.hidden && !still()) { move(lab); paint(lab); } }, TICK);
}

// Everyone keeps to the open lanes and the two gaps between benches, so nobody walks through furniture.
function route(L, a, x, y) {
  const ls = lanes(L.n), lane = v => ls.includes(v), gap = (px, other) => px < 96 ? 96 : px > 192 ? 192 : Math.abs(other - 96) <= Math.abs(other - 192) ? 96 : 192;
  if (a.y === y && (lane(y) || a.x === x)) return [[x, y]];
  const out = [], g2 = lane(y) ? (GAPS.includes(a.x) ? a.x : gap(a.x, x)) : gap(x, a.x); let g1 = lane(a.y) ? g2 : GAPS.includes(a.x) ? a.x : gap(a.x, x);
  if (g1 !== g2) { const via = ls.reduce((b, v) => Math.abs(v - a.y) < Math.abs(b - a.y) ? v : b); out.push([g1, a.y], [g1, via], [g2, via]); } else out.push([g1, a.y]);
  out.push([g2, y], [x, y]); return out;
}
const isHome = a => a.x === spot(a.i).x && a.y === spot(a.i).y && !a.path.length;
const goHome = (L, a) => { const s = spot(a.i); a.doing = null; a.then = null; a.path = route(L, a, s.x, s.y); };
const onJob = a => a.state === "running" || a.state === "review";

function deliver(L, from, to) {
  const a = L.crew[from], s = spot(to);
  L.folder = null; a.carry = true; a.doing = null; a.path = route(L, a, s.x, s.aisle);
  a.then = () => { a.carry = false; L.folder = L.list[to].id; goHome(L, a); };
}
// Pick something to do: never the same thing twice in a row, and never a place someone else is using.
function pick(L, a) {
  let names = Object.keys(DOINGS).filter(k => k !== a.last && (!DOINGS[k].only || DOINGS[k].only === a.f.id) && !L.crew.some(b => b !== a && b.doing === k && DOINGS[k].at !== "home"));
  if (a.f.id === "manager") names.push("inspect", "inspect", "inspect");
  // It is a lab: about two times in three, pick some chemistry.
  if (Math.random() < .66) names = names.filter(k => DOINGS[k].chem);
  const free = (x, y) => !L.crew.some(b => b !== a && b.goal && Math.abs(b.goal[0] - x) < 22 && Math.abs(b.goal[1] - y) < 8);
  for (let tries = 0; tries < 12; tries++) {
    const name = names[Math.random() * names.length | 0], d = DOINGS[name], s = spot(a.i), ls = lanes(L.n); let goal;
    if (d.at === "home") goal = [s.x, s.y];
    else if (d.at === "lane") goal = [40 + Math.random() * 170 | 0, ls[1 + Math.random() * (ls.length - 1) | 0]];
    else if (d.at === "plant") goal = [252, ls.at(-1)];
    else if (d.at === "crew") { const o = spot(1 + Math.random() * (L.n - 1) | 0); goal = [o.x + 14, o.aisle]; }
    else if (d.at === "cat") { const c = L.cat; if (c.x < 34 || c.path.length || !ls.includes(c.y) || !["sit", "groom", "sleep"].includes(c.act)) continue; goal = [c.x - 20, c.y]; Object.assign(c, { act: "sit", k: 0, long: 150, dir: -1 }); }
    else goal = d.at[Math.random() * d.at.length | 0];
    if (d.at !== "home" && !free(...goal)) continue;
    a.goal = goal; a.last = name; a.path = route(L, a, ...goal); a.doing = null; a.dir = goal[0] > 150 ? -1 : 1;
    a.then = () => { a.doing = name; a.k = 0; a.long = d.for * (.8 + Math.random() * .6) | 0; }; return;
  }
}
function updateLab(states, target, job, done) {
  const L = lab; if (!L) return;
  const says = L.el.querySelectorAll(".say:not(.talk)");
  L.el.querySelectorAll(".desk").forEach((b, i) => {
    const s = states[i], a = L.crew[i]; b.className = `desk ${s.state}${s.selected ? " sel" : ""}`; b.setAttribute("aria-pressed", !!s.selected); b.title = s.label;
    b.querySelector("em").textContent = s.label; says[i].textContent = s.say || ""; says[i].hidden = !s.say;
    if (a.state !== s.state) { a.state = s.state; a.k = 0; if (onJob(a) && !a.carry) goHome(L, a); }
  });
  const at = L.list.findIndex(f => f.id === target), carrier = L.crew.find(a => a.carry);
  if (job !== L.job || target !== L.target) {
    // A new job starts at the manager's bench; an approved step is carried by whoever finished it.
    const from = job === L.job ? L.list.findIndex(f => f.id === L.target) : L.planning && job ? 0 : -1;
    if (carrier) { carrier.carry = false; goHome(L, carrier); }
    if (done && job === L.job && L.target) { L.party = 40; L.folder = null; }
    else if (from >= 0 && at >= 0 && from !== at && !still()) deliver(L, from, at);
    else L.folder = at >= 0 ? L.list[at].id : null;
    L.job = job; L.target = target;
  }
  L.planning = states[0]?.state === "running"; paint(L);
}
function waveFrom(id) { const a = lab?.crew.find(a => a.f.id === id); if (a) a.wave = 9; }

function move(L) {
  L.t++; if (L.party) L.party--;
  // Now and then one idle person speaks. Anyone with a job stays focused and says nothing.
  for (const a of L.crew) if (a.talk && (--a.talk === 0 || onJob(a) || a.carry)) a.talk = 0;
  if (--L.quiet <= 0) {
    const idle = L.crew.filter(a => !onJob(a) && !a.carry && !a.path.length && DOINGS[a.doing]);
    if (idle.length) { const a = idle[Math.random() * idle.length | 0]; a.line = lineFor(a); a.talk = 36; L.quiet = 90 + Math.random() * 130 | 0; }
  }
  for (const a of L.crew) {
    if (a.wave) a.wave--;
    if (a.path.length) {
      const [x, y] = a.path[0], v = a.carry || onJob(a) ? 5 : 3, dx = x - a.x, dy = y - a.y;
      if (dx) a.x += Math.sign(dx) * Math.min(v, Math.abs(dx)); else if (dy) a.y += Math.sign(dy) * Math.min(v, Math.abs(dy));
      a.back = !dx && dy < 0; if (a.x === x && a.y === y) a.path.shift(); if (a.path.length) continue;
    }
    a.back = false; a.k++;
    if (a.then) { const f = a.then; a.then = null; f(); continue; }
    if (onJob(a)) { if (!isHome(a)) goHome(L, a); continue; }
    if (L.party) continue;
    const d = DOINGS[a.doing];
    if (d && a.k < a.long) { if (d.slide && a.k % 2) { const x = a.x + a.dir * d.slide; if (x > 22 && x < 230) a.x = x; else a.dir *= -1; } continue; }
    a.goal = null; pick(L, a);
  }
  moveCat(L);
}
// The cat keeps its own hours: how long each thing lasts, in beats, and how often it is picked.
const CAT = { sleep: [170, 3], crate: [200, 2], groom: [60, 2], sit: [45, 2], stretch: [24, 2], yarn: [100, 2], zoom: [0, 1], chase: [260, 4] };
function moveCat(L) {
  const c = L.cat, ls = lanes(L.n); c.k++;
  if (c.path.length) {
    const [x, y] = c.path[0], v = c.act === "zoom" ? 7 : 2, dx = x - c.x, dy = y - c.y;
    if (dx) { c.dir = Math.sign(dx); c.x += c.dir * Math.min(v, Math.abs(dx)); } else if (dy) c.y += Math.sign(dy) * Math.min(v, Math.abs(dy));
    if (c.x === x && c.y === y) c.path.shift(); if (!c.path.length) c.k = 0; return;
  }
  if (c.act === "chase" && L.mouse) {
    const m = L.mouse, gap = (m.x - c.x) * m.dir;
    if (c.k < 14) { c.dir = m.x < c.x ? -1 : 1; if (c.k > 4) m.x += m.dir * 2; return; } // the cat crouches while the mouse creeps out
    if (m.skid) m.skid--; else { c.dir = m.dir; c.x += c.dir * Math.min(6, Math.max(0, gap - 9)); }
    m.x += m.dir * 5;
    // Nearly caught: the mouse doubles back under the cat's nose, and the cat skids.
    if (gap > 0 && gap < 22 && m.turns && m.x > 50 && m.x < 238) { m.dir *= -1; m.turns--; m.skid = 7; }
    if (m.x < -6 || m.x > W + 6 || c.k > c.long) { L.mouse = null; c.x = Math.max(12, Math.min(W - 12, c.x)); Object.assign(c, { act: "lost", k: 0, long: 34 }); }
    return;
  }
  if (c.k < c.long) return;
  const pool = Object.keys(CAT).filter(a => a !== c.last).flatMap(a => Array(CAT[a][1]).fill(a)), act = pool[Math.random() * pool.length | 0], lane = () => ls[1 + Math.random() * (ls.length - 1) | 0];
  Object.assign(c, { act, last: act, k: 0, long: CAT[act][0] });
  if (act === "chase") {
    if (!ls.includes(c.y)) c.path = route(L, c, 96, TOP + 52);
    const left = Math.random() < .5; L.mouse = { x: left ? 2 : W - 2, dir: left ? 1 : -1, turns: 1 + Math.random() * 2 | 0, skid: 0 };
  } else c.path = act === "crate" ? route(L, c, 59, TOP + 4) : act === "stretch" || act === "groom" ? [] : route(L, c, 20 + Math.random() * 244 | 0, lane());
}
function drawCat(g, L) {
  const c = L.cat, t = L.t, k = c.k, F = "#e58b3c", D = "#bd6a26", C = "#ffe1b8", going = c.path.length > 0, y0 = c.y + 3;
  const b = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(c.dir > 0 ? c.x + x : c.x - x - w, y0 + y, w, h); };
  const head = (x, y, shut) => { b(x, y, 9, 8, INK); b(x + 1, y - 2, 3, 3, INK); b(x + 5, y - 2, 3, 3, INK); b(x + 2, y - 1, 1, 2, D); b(x + 6, y - 1, 1, 2, D); b(x + 1, y + 1, 7, 6, F); b(x + 4, y + 4, 4, 3, C); b(x + 7, y + 4, 1, 1, "#c4574a"); b(x + 3, y + 1, 1, 2, D); b(x + 5, y + 1, 1, 2, D); shut ? b(x + 5, y + 3, 2, 1, INK) : b(x + 6, y + 2, 1, 2, INK); };
  const sign = (x, y, ch) => { b(x, y, 7, 9, INK); b(x + 1, y + 1, 5, 7, "#fff"); if (ch === "!") { b(x + 3, y + 2, 1, 3, "#d9553f"); b(x + 3, y + 6, 1, 1, "#d9553f"); } else { b(x + 2, y + 2, 3, 1, INK); b(x + 4, y + 3, 1, 1, INK); b(x + 3, y + 4, 1, 1, INK); b(x + 3, y + 6, 1, 1, INK); } };
  const standing = (step, fast) => { b(-9, -9, 13, 7, INK); b(-8, -8, 11, 5, F); for (const x of [-6, -3, 0]) b(x, -8, 1, 3, D); b(-7, -4, 9, 1, C); b(fast ? -13 : -10, fast ? -9 : -14 - (t >> 3) % 2, fast ? 5 : 2, fast ? 2 : 7, F); const l = step ? fast ? 3 : 1 : 0; for (const x of [-7 + l, -4 - l, 0 + l, 2 - l]) b(x, -2, 2, 2, x < -2 ? D : F); head(2, -14); };
  const curled = () => { const p = k % 24 < 12 ? 0 : 1; b(-9, -7 - p, 18, 7 + p, INK); b(-8, -6 - p, 16, 5 + p, F); for (const x of [-5, -2, 1]) b(x, -6 - p, 1, 3, D); b(-8, -2, 13, 1, D); head(1, -8, true); const z = k % 18, x = 11 + (z >> 2); b(x, -13 - z, 4, 1, "#fff"); b(x + 2, -12 - z, 1, 1, "#fff"); b(x + 1, -11 - z, 1, 1, "#fff"); b(x, -10 - z, 4, 1, "#fff"); };
  const seated = tilt => { b(-6, -10, 9, 10, INK); b(-5, -9, 7, 8, F); b(-4, -7, 1, 4, D); b(-2, -8, 1, 3, D); b(0, -6, 2, 5, C); b(-9 - (t >> 2) % 2, -2, 5, 2, F); head(-3, -18 + tilt); };
  if (going) standing(t % 4 < 2, c.act === "zoom");
  else if (c.act === "sleep" || c.act === "crate") curled();
  else if (c.act === "groom") { const u = k % 8 < 4 ? 0 : 1; seated(u); b(3, -11 - u, 3, 2, F); b(5, -13 - u, 2, 3, C); if (!u) b(4, -12, 1, 1, "#e98b8b"); }
  else if (c.act === "stretch") { b(-9, -11, 8, 8, INK); b(-8, -10, 6, 6, F); b(-2, -7, 8, 5, INK); b(-3, -6, 8, 3, F); b(-6, -10, 1, 3, D); b(-7, -3, 2, 3, D); b(4, -2, 7, 2, F); b(-9, -18, 2, 8, F); head(4, -11, true); }
  else if (c.act === "yarn") { const w = k % 25, roll = w < 5 ? 0 : Math.min(9, w - 5), back = w > 16 ? Math.min(roll, w - 16) : 0, x = 12 + roll - back; standing(w > 4 && w < 9); if (w < 6) b(8, -5, 5, 2, F); b(x, -6, 6, 6, INK); b(x + 1, -5, 4, 4, "#d868a0"); b(x + 1 + w % 3, -5, 1, 4, "#f3b3d0"); b(9, -1, x - 8, 1, "#d868a0"); }
  else if (c.act === "chase") { if (k < 14) { const w = k % 2; b(-9 - w, -8, 13, 6, INK); b(-8 - w, -7, 11, 4, F); for (const x of [-6, -3, 0]) b(x - w, -7, 1, 3, D); b(-7, -2, 3, 2, D); b(1, -2, 4, 2, F); b(-11 + w, -12, 2, 5, F); head(2, -10); sign(5, -24, "!"); } else { standing(t % 2, true); if (L.mouse?.skid) for (const x of [-14, -10]) b(x, -2 - t % 3, 3, 2, "#e2dccd"); } }
  else { seated(0); if (c.act === "lost") sign(2, -31, "?"); }
  const m = L.mouse; if (m && !(c.act === "chase" && going)) { const q = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(m.dir > 0 ? m.x + x : m.x - x - w, y0 + y, w, h); }; q(-4, -5, 8, 5, INK); q(-3, -4, 6, 3, "#b9b4b0"); q(0, -6, 2, 2, "#e9a6a0"); q(2, -3, 1, 1, INK); q(4, -2, 1, 1, "#e9a6a0"); q(-8, -2 - t % 2, 4, 1, "#e9a6a0"); q(-2 + t % 2, 0, 1, 1, INK); q(2 - t % 2, 0, 1, 1, INK); }
}
function person(g, L, a) {
  const walking = a.path.length > 0, b = L.t + a.i * 3, d = !walking && DOINGS[a.doing];
  const p = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(a.x + (flip ? -x - w : x), a.y + y, w, h); };
  let pose = { arms: "down", bob: 0 }, prop = null, flip = false, sit = false;
  if (a.carry) pose = { arms: "carry" };
  else if (L.party && !walking) pose = { arms: "cheer", bob: b % 4 < 2 ? 2 : 0 };
  else if (!walking && a.state === "running") { // at work: a mix of typing, pouring and note-taking
    const w = DOINGS[["type", "pour", "mix", "drip"][(L.t / 34 + a.i | 0) % 4]], k = L.t % 34 * (w.for > 60 ? 2 : 1); pose = w.pose(k); prop = () => w.prop?.(p, k);
  } else if (!walking && a.state === "review" || a.wave) pose = { arms: "up", bob: b % 6 < 3 ? 1 : 0 };
  else if (d) { pose = { ...d.pose(a.k) }; prop = () => d.prop?.(p, a.k); sit = d.sit; flip = a.dir < 0 && (d.slide || a.doing === "plane"); }
  if (walking) pose.step = 1 + (b >> 1) % 2, pose.back = a.back;
  const low = pose.low ? 2 : 0, img = sprite(a.f, { blink: (b * 7 + a.i * 11) % 230 < 14, ...pose });
  if (!sit) { g.fillStyle = "rgba(27,34,48,.3)"; g.fillRect(a.x - 7, a.y - 1, 14, 2); }
  g.save(); g.translate(a.x, 0); if (flip) g.scale(-1, 1); g.drawImage(img, 0, 0, 40, sit ? 34 : 40 - low, -20, a.y - 38 + low, 40, sit ? 34 : 40 - low); g.restore();
  prop?.();
}
function paint(L) {
  const { g, g2, t } = L; g.drawImage(L.room, 0, 0); g2.clearRect(0, 0, W, L.canvas.height);
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  // the room is never quite still: gauges, a warning light, steam from the ducts
  px(47 + (t >> 3) % 3, 43, 1, 3, "#ef5b4c"); px(71 + (t >> 2) % 3, 43, 1, 3, "#ef5b4c"); if (t % 14 < 7) px(163, 11, 6, 3, "#ffd45e");
  for (const x of [88, 184, 224]) for (let k = 0; k < 3; k++) { const h = (t + k * 5 + x) % 15; px(x + (h >> 2) % 2, 10 + h, 3, 2, `rgba(255,255,255,${.5 - h / 32})`); }
  const behind = L.crew.filter(a => L.list.some((_, i) => spot(i).y === a.y) || a.y === LANE0 || a.y === TOP + 8), things = [];
  L.list.forEach((f, i) => { const a = L.crew[i], here = isHome(a); things.push({ y: spot(i).y + 16, draw: () => bench(g, f, i, a.state === "running" || here && !!DOINGS[a.doing]?.busy, t, L.folder === f.id) }); });
  for (const a of behind) things.push({ y: a.y, draw: () => person(g, L, a) });
  things.sort((a, b) => a.y - b.y).forEach(o => o.draw());
  // Anyone out on the floor is drawn above the name plates, so they are never cut off.
  const cat = { y: L.cat.y + 3, draw: () => drawCat(g2, L) };
  [cat, ...L.crew.filter(a => !behind.includes(a)).map(a => ({ y: a.y, draw: () => person(g2, L, a) }))].sort((a, b) => a.y - b.y).forEach(o => o.draw());
  if (L.party) for (let k = 0; k < 60; k++) { g2.fillStyle = ["#ef5b4c", "#f7d774", "#1f8a83", "#a57bd0"][k % 4]; g2.fillRect((k * 53 + 11) % W, (k * 29 + (40 - L.party) * (3 + k % 3)) % L.canvas.height, 2, 2); }
  L.crew.forEach((a, i) => {
    const b = L.talks[i]; b.hidden = !a.talk; if (!a.talk) return;
    const x = Math.max(16, Math.min(84, a.x / W * 100)), H = L.canvas.height;
    if (b.textContent !== a.line) b.textContent = a.line;
    b.style.left = x + "%"; b.style.bottom = (H - a.y + 40) / H * 100 + "%"; b.style.setProperty("--tail", (a.x / W * 100 - x) / 100 * L.el.clientWidth + "px");
  });
  L.canvas.dataset.folder = L.folder || "";
}

import { ACTIVITIES, BOOKS, AYAHS, SURAHS, HADITHS, RECIPES, WALKS, CALLS, MOVES, WATCHES, COLOR_PAGES, PALETTE } from "./content.js";
import { drawAvatar, drawTree, drawFlower, drawLantern, drawBuilding, BUILDINGS } from "./art.js";

const WORLD_W = 180;
const WORLD_H = 500;
const SAVE = "bugun-ne-yapsak";

const canvas = document.getElementById("view");
const ctx = canvas.getContext("2d");
const hud = document.getElementById("hud");
const title = document.getElementById("title");
const prompt = document.getElementById("prompt");
const enterBtn = document.getElementById("enterBtn");
const roomEl = document.getElementById("room");
const joy = document.getElementById("joy");
const knob = document.getElementById("knob");
const surpriseBtn = document.getElementById("surprise");
const toastEl = document.getElementById("toast");
const starsEl = document.getElementById("stars");
const muteBtn = document.getElementById("muteBtn");
const lookBtn = document.getElementById("lookBtn");

const state = {
  mode: "title",
  look: "hijab",
  muted: false,
  done: {},
  player: { x: 90, y: 268, dir: "down", step: 0, walk: 0 },
  cam: { x: 0, y: 0 },
  keys: new Set(),
  stick: { x: 0, y: 0, active: false },
  target: null,
  near: null,
  night: false,
  room: null,
  toast: 0,
};

const spots = ACTIVITIES.map((a) => {
  const spec = BUILDINGS[a.id];
  return {
    ...a,
    spec,
    bx: Math.round(a.x - spec.w / 2),
    by: Math.round(a.y - spec.h),
  };
});

const trees = [
  [12, 78, "#3f7a48"], [168, 80, "#347048"], [14, 150, "#3f7a48"], [166, 188, "#2f6840"],
  [14, 268, "#3f7a48"], [166, 276, "#347048"], [16, 390, "#3f7a48"], [164, 372, "#2f6840"],
  [70, 188, "#4c8a52"], [112, 300, "#3f7a48"],
];
const flowers = [[64, 248, "#f4b8c5"], [116, 252, "#f2c14e"], [68, 310, "#e07a8a"], [112, 316, "#c9b6e4"], [90, 236, "#fff6ea"]];
const lanterns = [[60, 128], [120, 128], [58, 250], [122, 250], [58, 368], [122, 368]];

let audio;
let last = performance.now();
let roomTimer = 0;
let roomTick = null;

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE) || "{}");
    if (raw.look === "niqab" || raw.look === "hijab") state.look = raw.look;
    state.muted = !!raw.muted;
    state.done = raw.done && typeof raw.done === "object" ? raw.done : {};
  } catch {
    state.done = {};
  }
}

function save() {
  localStorage.setItem(SAVE, JSON.stringify({ look: state.look, muted: state.muted, done: state.done }));
}

function doneCount() {
  return ACTIVITIES.filter((a) => state.done[a.id]).length;
}

function refreshHud() {
  starsEl.textContent = `♡ ${doneCount()}/11`;
  muteBtn.textContent = state.muted ? "∅" : "♪";
  lookBtn.textContent = state.look === "niqab" ? "◉" : "♡";
  document.querySelectorAll("[data-look]").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.look === state.look ? "true" : "false");
  });
}

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add("on");
  state.toast = 2.2;
}

function beep(freq, dur = 0.08) {
  if (state.muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = "square";
    o.frequency.value = freq;
    g.gain.value = 0.03;
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.stop(audio.currentTime + dur);
  } catch {
    /* audio is optional */
  }
}

function fit() {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  canvas.width = 180;
  canvas.height = Math.max(240, Math.round(180 * (h / w)));
  ctx.imageSmoothingEnabled = false;
}

function solid(x, y) {
  if (x < 8 || y < 10 || x > WORLD_W - 8 || y > WORLD_H - 8) return true;
  if (x > 114 && x < 146 && y > 248 && y < 272) return true;
  for (const s of spots) {
    if (x > s.bx - 2 && x < s.bx + s.spec.w + 2 && y > s.by + 4 && y < s.by + s.spec.h + 7) return true;
  }
  for (const [tx, ty] of trees) {
    if (Math.abs(x - tx) < 4 && y > ty - 8 && y < ty + 2) return true;
  }
  return false;
}

function tryMove(nx, ny) {
  const p = state.player;
  if (!solid(nx, p.y)) p.x = nx;
  if (!solid(p.x, ny)) p.y = ny;
}

function nearest() {
  let best = null;
  let bestD = 28;
  for (const s of spots) {
    const d = Math.hypot(state.player.x - s.x, state.player.y - (s.y + 8));
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function update(dt) {
  if (state.toast > 0) {
    state.toast -= dt;
    if (state.toast <= 0) toastEl.classList.remove("on");
  }
  if (state.mode !== "play") return;

  const p = state.player;
  let mx = 0;
  let my = 0;
  if (state.keys.has("ArrowLeft") || state.keys.has("a")) mx -= 1;
  if (state.keys.has("ArrowRight") || state.keys.has("d")) mx += 1;
  if (state.keys.has("ArrowUp") || state.keys.has("w")) my -= 1;
  if (state.keys.has("ArrowDown") || state.keys.has("s")) my += 1;
  if (state.stick.active) {
    mx = state.stick.x;
    my = state.stick.y;
    state.target = null;
  } else if (state.target) {
    const dx = state.target.x - p.x;
    const dy = state.target.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) state.target = null;
    else {
      mx = dx / d;
      my = dy / d;
    }
  }

  const speed = 42;
  const moving = Math.hypot(mx, my) > 0.15;
  if (moving) {
    const len = Math.hypot(mx, my) || 1;
    tryMove(p.x + (mx / len) * speed * dt, p.y + (my / len) * speed * dt);
    if (Math.abs(mx) > Math.abs(my)) p.dir = mx < 0 ? "left" : "right";
    else p.dir = my < 0 ? "up" : "down";
    p.walk += dt * 8;
    p.step = Math.floor(p.walk);
  }

  state.near = nearest();
  if (state.near) {
    prompt.classList.add("on");
    enterBtn.textContent = `${state.near.name} · gir`;
  } else prompt.classList.remove("on");

  const viewW = canvas.width;
  const viewH = canvas.height;
  const maxX = Math.max(0, WORLD_W - viewW);
  const maxY = Math.max(0, WORLD_H - viewH);
  const wantX = viewW >= WORLD_W ? (WORLD_W - viewW) / 2 : clamp(p.x - viewW / 2, 0, maxX);
  const wantY = viewH >= WORLD_H ? (WORLD_H - viewH) / 2 : clamp(p.y - viewH * 0.42, 0, maxY);
  state.cam.x += (wantX - state.cam.x) * Math.min(1, dt * 6);
  state.cam.y += (wantY - state.cam.y) * Math.min(1, dt * 6);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function drawWorld() {
  const night = state.night;
  ctx.fillStyle = night ? "#243044" : "#8ec8e6";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-Math.round(state.cam.x), -Math.round(state.cam.y));

  for (let y = 0; y < WORLD_H; y += 8) {
    for (let x = 0; x < WORLD_W; x += 8) {
      const n = (x * 13 + y * 7) % 5;
      ctx.fillStyle = night ? (n ? "#2d4a38" : "#274433") : (n ? "#7cbc6a" : "#74b464");
      ctx.fillRect(x, y, 8, 8);
    }
  }

  ctx.fillStyle = night ? "#8a7a68" : "#d9c4a0";
  ctx.fillRect(78, 64, 24, 380);
  ctx.fillRect(30, 196, 120, 16);
  ctx.fillRect(32, 292, 116, 16);
  ctx.fillRect(34, 372, 112, 16);
  ctx.fillStyle = night ? "#6e6254" : "#c4ae8c";
  for (let y = 70; y < 430; y += 10) ctx.fillRect(88, y, 4, 4);

  ctx.fillStyle = "#c9a57c";
  ctx.fillRect(112, 246, 36, 26);
  ctx.fillStyle = night ? "#3d6d78" : "#6eb7c9";
  ctx.fillRect(116, 250, 28, 18);
  ctx.fillStyle = night ? "#d7eef8" : "#e7f7fb";
  ctx.fillRect(120, 255, 8, 3);
  ctx.fillRect(132, 260, 6, 2);

  for (const [x, y, color] of flowers) drawFlower(ctx, x, y, color);
  for (const [x, y] of lanterns) drawLantern(ctx, x, y, night);

  const draws = [];
  for (const [x, y, tone] of trees) draws.push({ y, draw: () => drawTree(ctx, x, y, night ? "#24543a" : tone) });
  for (const s of spots) {
    draws.push({
      y: s.by + s.spec.h,
      draw: () => {
        drawBuilding(ctx, { x: s.bx, y: s.by, ...s.spec }, night);
        const label = s.short;
        ctx.font = "8px 'Pixelify Sans', sans-serif";
        const tw = ctx.measureText(label).width;
        const boxW = Math.ceil(tw) + 4;
        const lx = Math.round(clamp(s.x - boxW / 2, 2, WORLD_W - boxW - 2));
        const ly = s.by - 14;
        ctx.fillStyle = "#fff6ea";
        ctx.fillRect(lx, ly, boxW, 10);
        ctx.strokeStyle = "#2a1c24";
        ctx.strokeRect(lx + 0.5, ly + 0.5, boxW - 1, 9);
        ctx.fillStyle = "#2a1c24";
        ctx.fillText(label, lx + 2, ly + 8);
        if (state.done[s.id]) {
          ctx.fillStyle = "#e07a8a";
          ctx.fillRect(s.bx + s.spec.w - 4, s.by - 3, 3, 3);
        }
      },
    });
  }
  if (state.mode !== "title") {
    draws.push({
      y: state.player.y,
      draw: () => drawAvatar(ctx, state.player.x, state.player.y, state.player.dir, state.player.step, state.look),
    });
  }
  draws.sort((a, b) => a.y - b.y);
  for (const d of draws) d.draw();

  if (night) {
    ctx.fillStyle = "rgba(18, 22, 48, 0.28)";
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
  ctx.restore();

  if (state.mode === "title") {
    state.cam.x = 0;
    state.cam.y = 0;
    drawAvatar(ctx, canvas.width / 2, 168, "down", Math.floor(performance.now() / 420) % 2, state.look);
  }
}

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawWorld();
  requestAnimationFrame(loop);
}

function startPlay(andSurprise) {
  state.mode = "play";
  title.style.display = "none";
  document.getElementById("app").classList.add("playing");
  hud.classList.add("on");
  fit();
  joy.classList.add("on");
  surpriseBtn.classList.add("on");
  beep(520, 0.1);
  if (andSurprise) surprise();
}

function surprise() {
  const pool = ACTIVITIES.filter((a) => !state.done[a.id]);
  const pick = (pool.length ? pool : ACTIVITIES)[Math.floor(Math.random() * (pool.length ? pool.length : ACTIVITIES.length))];
  state.target = { x: pick.x, y: pick.y + 10 };
  state.player.dir = "down";
  toast(pick.name);
  beep(660, 0.08);
}

function openRoom(id) {
  const act = ACTIVITIES.find((a) => a.id === id);
  if (!act) return;
  document.getElementById("app").classList.remove("playing");
  state.mode = "room";
  state.room = id;
  prompt.classList.remove("on");
  joy.classList.remove("on");
  surpriseBtn.classList.remove("on");
  roomEl.classList.add("on");
  roomEl.innerHTML = "";
  const scene = document.createElement("div");
  scene.className = "scene";
  const sc = document.createElement("canvas");
  sc.width = 180;
  sc.height = 74;
  scene.appendChild(sc);
  paintScene(sc, act);
  const body = document.createElement("div");
  body.className = "body";
  roomEl.append(scene, body);
  renderRoom(body, act);
  beep(740, 0.1);
  roomEl.scrollTop = 0;
}

function closeRoom() {
  stopRoomTimer();
  state.mode = "play";
  document.getElementById("app").classList.add("playing");
  fit();
  state.room = null;
  roomEl.classList.remove("on");
  roomEl.innerHTML = "";
  joy.classList.add("on");
  surpriseBtn.classList.add("on");
  beep(400, 0.06);
}

function markDone(id) {
  state.done[id] = true;
  save();
  refreshHud();
  toast("Kalbe bir işaret düştü");
  beep(880, 0.12);
}

function actions(body, act, extra) {
  const row = document.createElement("div");
  row.className = "room-actions";
  const back = document.createElement("button");
  back.type = "button";
  back.textContent = "Dışarı çık";
  back.addEventListener("click", closeRoom);
  const done = document.createElement("button");
  done.type = "button";
  done.className = "done";
  done.textContent = state.done[act.id] ? "Yapıldı ♡" : "Bunu yaptım";
  done.addEventListener("click", () => {
    markDone(act.id);
    done.textContent = "Yapıldı ♡";
  });
  row.append(back, done);
  if (extra) body.append(extra);
  body.append(row);
}

function heading(body, act) {
  const h = document.createElement("h2");
  h.textContent = act.name;
  const v = document.createElement("p");
  v.className = "vibe";
  v.textContent = act.vibe;
  body.append(h, v);
}

function card(titleText, lines) {
  const el = document.createElement("div");
  el.className = "card";
  if (titleText) {
    const h = document.createElement("h3");
    h.textContent = titleText;
    el.append(h);
  }
  for (const line of lines) {
    const p = document.createElement("p");
    if (line.ar) p.className = "ar";
    else if (line.muted) p.className = "muted";
    p.textContent = line.text;
    el.append(p);
  }
  return el;
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function renderRoom(body, act) {
  heading(body, act);
  if (act.id === "kitap") roomBook(body, act);
  else if (act.id === "kuran") roomQuran(body, act);
  else if (act.id === "tarif") roomRecipe(body, act);
  else if (act.id === "yuruyus") roomWalk(body, act);
  else if (act.id === "ara") roomCall(body, act);
  else if (act.id === "sure") roomSurah(body, act);
  else if (act.id === "hadis") roomHadith(body, act);
  else if (act.id === "spor") roomSport(body, act);
  else if (act.id === "bulmaca") roomPuzzle(body, act);
  else if (act.id === "boyama") roomPaint(body, act);
  else if (act.id === "youtube") roomYoutube(body, act);
}

function roomBook(body, act) {
  const show = () => {
    body.querySelectorAll(".dyn").forEach((n) => n.remove());
    const b = pick(BOOKS);
    const c = card(b.title, [{ text: b.mood, muted: true }, { text: b.note }]);
    c.classList.add("dyn");
    const again = button("Başka bir öneri", show);
    again.classList.add("dyn");
    body.insertBefore(again, body.querySelector(".room-actions"));
    body.insertBefore(c, again);
  };
  body.append(card("Nasıl?", [{ text: "Telefonu bırak. 10 sayfa ya da bir bölüm. Bitince buraya dönüp işaretle." }]));
  actions(body, act);
  show();
}

function roomQuran(body, act) {
  const show = () => {
    body.querySelectorAll(".dyn").forEach((n) => n.remove());
    const a = pick(AYAHS);
    const c = card(a.ref, [
      { text: a.ar, ar: true },
      { text: a.okunus, muted: true },
      { text: a.meal },
    ]);
    c.classList.add("dyn");
    const again = button("Başka bir ayet", show);
    again.classList.add("dyn");
    body.insertBefore(again, body.querySelector(".room-actions"));
    body.insertBefore(c, again);
  };
  body.append(card("", [{ text: "Mümkünse mushafı aç. Buradaki ayet sadece bir kapı. Asıl okuma senin." }]));
  actions(body, act);
  show();
}

function roomRecipe(body, act) {
  const show = () => {
    body.querySelectorAll(".dyn").forEach((n) => n.remove());
    const r = pick(RECIPES);
    const c = card(r.name, [
      { text: `${r.kind} · ${r.time} · ${r.mood}`, muted: true },
      { text: r.items.join(" · ") },
    ]);
    const ol = document.createElement("ol");
    ol.className = "steps";
    for (const step of r.steps) {
      const li = document.createElement("li");
      li.textContent = step;
      ol.append(li);
    }
    c.append(ol);
    c.classList.add("dyn");
    const again = button("Başka bir tatlı ya da içecek", show);
    again.classList.add("dyn");
    body.insertBefore(again, body.querySelector(".room-actions"));
    body.insertBefore(c, again);
  };
  body.append(card("", [{ text: "Modern, küçük porsiyon. Smoothie, soğuk kahve, kup tatlısı. Evde olanla başla." }]));
  actions(body, act);
  show();
}

function roomWalk(body, act) {
  const w = pick(WALKS);
  body.append(card(w.title, [{ text: w.text }]));
  actions(body, act, button("Başka bir fikir", () => {
    const next = pick(WALKS);
    const c = body.querySelector(".card");
    c.querySelector("h3").textContent = next.title;
    c.querySelector("p").textContent = next.text;
  }));
}

function roomCall(body, act) {
  for (const c of CALLS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "choice";
    b.textContent = `${c.who}: ${c.line}`;
    b.addEventListener("click", () => toast(c.line));
    body.append(b);
  }
  body.append(card("", [{ text: "Bu oda kimi arayacağını seçmez. Telefonunu açman yeterli. Mesaj da olur, arama da." }]));
  actions(body, act);
}

function roomSurah(body, act) {
  let current = SURAHS[0];
  let hidden = false;
  const mount = document.createElement("div");
  body.append(mount);
  const paint = () => {
    mount.innerHTML = "";
    mount.append(card(current.name, [{ text: current.hint, muted: true }]));
    current.lines.forEach((line, i) => {
      mount.append(card(`${i + 1}`, hidden
        ? [{ text: "…", muted: true }, { text: line.meal }]
        : [{ text: line.ar, ar: true }, { text: line.ok, muted: true }, { text: line.meal }]));
    });
  };
  const row = document.createElement("div");
  row.className = "pages";
  for (const s of SURAHS) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = s.name;
    b.addEventListener("click", () => {
      current = s;
      hidden = false;
      paint();
    });
    row.append(b);
  }
  body.append(row);
  body.append(button("Yazıyı gizle, mealden hatırla", () => {
    hidden = !hidden;
    paint();
  }));
  paint();
  actions(body, act);
}

function roomHadith(body, act) {
  const show = () => {
    body.querySelectorAll(".dyn").forEach((n) => n.remove());
    const h = pick(HADITHS);
    const c = card("Bugünün hadisi", [{ text: h.text }, { text: h.source, muted: true }, { text: h.note }]);
    c.classList.add("dyn");
    const again = button("Başka bir hadis", show);
    again.classList.add("dyn");
    body.insertBefore(again, body.querySelector(".room-actions"));
    body.insertBefore(c, again);
  };
  actions(body, act);
  show();
}

function roomSport(body, act) {
  const plan = MOVES.slice();
  let i = 0;
  let left = plan[0].sec;
  const name = document.createElement("h3");
  const how = document.createElement("p");
  const timer = document.createElement("div");
  timer.className = "timer";
  const box = card("Kısa rutin", []);
  box.append(name, how, timer);
  body.append(box);
  const paint = () => {
    name.textContent = `${i + 1}/${plan.length} · ${plan[i].name}`;
    how.textContent = plan[i].how;
    timer.textContent = String(left);
  };
  paint();
  body.append(button("Başlat", () => {
    stopRoomTimer();
    i = 0;
    left = plan[0].sec;
    paint();
    roomTick = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        i += 1;
        beep(600, 0.08);
        if (i >= plan.length) {
          stopRoomTimer();
          name.textContent = "Bitti";
          how.textContent = "Su iç. Omuzlarını bırak.";
          timer.textContent = "♡";
          return;
        }
        left = plan[i].sec;
      }
      paint();
    }, 1000);
  }));
  actions(body, act);
}

function stopRoomTimer() {
  if (roomTick) clearInterval(roomTick);
  roomTick = null;
  roomTimer = 0;
}

function roomPuzzle(body, act) {
  let tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  const grid = document.createElement("div");
  grid.className = "puzzle";
  const status = document.createElement("p");
  status.className = "muted";
  const draw = () => {
    grid.innerHTML = "";
    tiles.forEach((n, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = n ? String(n) : "";
      if (!n) b.className = "empty";
      b.addEventListener("click", () => {
        const z = tiles.indexOf(0);
        const ok = Math.abs(z - idx) === 3 || (Math.abs(z - idx) === 1 && Math.floor(z / 3) === Math.floor(idx / 3));
        if (!ok) return;
        tiles[z] = tiles[idx];
        tiles[idx] = 0;
        beep(500, 0.04);
        draw();
        if (tiles.every((v, i) => v === (i + 1) % 9)) {
          status.textContent = "Çözüldü. Güzel.";
          markDone(act.id);
        }
      });
      grid.append(b);
    });
  };
  const shuffle = () => {
    tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    for (let k = 0; k < 40; k++) {
      const z = tiles.indexOf(0);
      const opts = [z - 1, z + 1, z - 3, z + 3].filter((n) => n >= 0 && n < 9 && !(Math.abs(n - z) === 1 && Math.floor(n / 3) !== Math.floor(z / 3)));
      const n = opts[Math.floor(Math.random() * opts.length)];
      tiles[z] = tiles[n];
      tiles[n] = 0;
    }
    status.textContent = "Boşluğun yanındaki sayıya dokun.";
    draw();
  };
  body.append(status, grid, button("Karıştır", shuffle));
  shuffle();
  actions(body, act);
}

function roomPaint(body, act) {
  let page = 0;
  let color = PALETTE[1];
  const fills = {};
  const pages = document.createElement("div");
  pages.className = "pages";
  const swatches = document.createElement("div");
  swatches.className = "swatches";
  const grid = document.createElement("div");
  grid.className = "paint";
  const key = (p, i) => `${p}:${i}`;

  PALETTE.forEach((c) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch";
    b.style.background = c;
    b.setAttribute("aria-pressed", c === color ? "true" : "false");
    b.addEventListener("click", () => {
      color = c;
      swatches.querySelectorAll("button").forEach((n) => n.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
    });
    swatches.append(b);
  });

  const draw = () => {
    grid.innerHTML = "";
    const rows = COLOR_PAGES[page].rows;
    const cols = rows[0].length;
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const i = y * cols + x;
        const b = document.createElement("button");
        b.type = "button";
        if (ch !== ".") {
          b.className = "line";
          b.disabled = true;
        } else if (fills[key(page, i)]) {
          b.style.background = fills[key(page, i)];
        }
        b.addEventListener("click", () => {
          if (ch !== ".") return;
          fills[key(page, i)] = color;
          b.style.background = color;
        });
        grid.append(b);
      });
    });
  };

  COLOR_PAGES.forEach((p, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = p.name;
    b.setAttribute("aria-pressed", idx === 0 ? "true" : "false");
    b.addEventListener("click", () => {
      page = idx;
      pages.querySelectorAll("button").forEach((n) => n.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
      draw();
    });
    pages.append(b);
  });

  body.append(pages, swatches, grid, button("Sayfayı temizle", () => {
    Object.keys(fills).forEach((k) => {
      if (k.startsWith(page + ":")) delete fills[k];
    });
    draw();
  }));
  draw();
  actions(body, act);
}

function roomYoutube(body, act) {
  body.append(card("", [{ text: "Bir tane seç. Kısa olsun. Bitince uygulamadan çık, kaydırma." }]));
  for (const w of WATCHES) {
    const a = document.createElement("a");
    a.className = "out";
    a.href = "https://www.youtube.com/results?search_query=" + encodeURIComponent(w.q);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = w.title;
    body.append(a);
  }
  actions(body, act);
}

function button(label, fn) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "choice";
  b.textContent = label;
  b.addEventListener("click", fn);
  return b;
}

function paintScene(sc, act) {
  const g = sc.getContext("2d");
  g.imageSmoothingEnabled = false;
  const skies = {
    kitap: "#3a2a28", kuran: "#1e3d34", tarif: "#f6d5dc", yuruyus: "#8ec8e6", ara: "#f3d2c4",
    sure: "#2a2750", hadis: "#efe0c4", spor: "#d5efe4", bulmaca: "#e6dcf4", boyama: "#f8e6c8", youtube: "#2a2033",
  };
  g.fillStyle = skies[act.id] || "#fff6ea";
  g.fillRect(0, 0, 180, 74);
  g.fillStyle = act.id === "yuruyus" ? "#7cbc6a" : (act.id === "spor" ? "#b7e0d2" : "#efe0cc");
  g.fillRect(0, 54, 180, 20);

  if (act.id === "kitap") {
    g.fillStyle = "#6b4632";
    g.fillRect(8, 10, 70, 44);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ["#c45c4a", "#e2b15a", "#6aa7c9", "#7dbe8a"][i];
      g.fillRect(12, 14 + i * 10, 62, 7);
    }
    g.fillStyle = "#f2c14e";
    g.fillRect(92, 18, 10, 10);
    g.fillStyle = "#fff3c4";
    g.fillRect(94, 20, 6, 6);
  } else if (act.id === "kuran") {
    g.fillStyle = "#2f7d62";
    g.fillRect(18, 28, 46, 8);
    g.fillStyle = "#fff6ea";
    g.fillRect(22, 18, 18, 14);
    g.fillRect(42, 18, 18, 14);
    g.fillStyle = "#1f5644";
    g.fillRect(40, 18, 2, 14);
    g.fillStyle = "#e2b15a";
    g.fillRect(86, 12, 8, 8);
    g.fillStyle = "#1e3d34";
    g.fillRect(89, 12, 6, 6);
  } else if (act.id === "tarif") {
    g.fillStyle = "#fff6ea";
    g.fillRect(10, 34, 64, 16);
    g.fillStyle = "#e07a8a";
    g.fillRect(18, 22, 12, 14);
    g.fillStyle = "#f4b8c5";
    g.fillRect(20, 18, 8, 5);
    g.fillStyle = "#f2c14e";
    g.fillRect(40, 26, 10, 10);
    g.fillStyle = "#7dbe8a";
    g.fillRect(56, 24, 8, 12);
  } else if (act.id === "yuruyus") {
    drawTree(g, 28, 58, "#3f7a48");
    drawTree(g, 58, 62, "#4c8a52");
    drawTree(g, 160, 60, "#2f6840");
    g.fillStyle = "#f2c14e";
    g.fillRect(100, 10, 10, 10);
  } else if (act.id === "ara") {
    g.fillStyle = "#d0896a";
    g.fillRect(16, 30, 36, 18);
    g.fillStyle = "#2a1c24";
    g.fillRect(58, 22, 16, 24);
    g.fillStyle = "#f4b8c5";
    g.fillRect(61, 26, 10, 8);
  } else if (act.id === "sure") {
    g.fillStyle = "#efe0c4";
    g.fillRect(16, 28, 50, 8);
    g.fillStyle = "#5c548c";
    g.fillRect(22, 16, 36, 14);
    g.fillStyle = "#e2b15a";
    g.fillRect(94, 12, 8, 8);
    g.fillStyle = "#2a2750";
    g.fillRect(97, 12, 6, 6);
  } else if (act.id === "hadis") {
    g.fillStyle = "#fff6ea";
    g.fillRect(14, 16, 40, 32);
    g.fillStyle = "#c4a574";
    g.fillRect(18, 22, 32, 2);
    g.fillRect(18, 28, 28, 2);
    g.fillRect(18, 34, 24, 2);
  } else if (act.id === "spor") {
    g.fillStyle = "#7dbe8a";
    g.fillRect(14, 40, 50, 10);
    g.fillStyle = "#3f9a84";
    g.fillRect(18, 36, 42, 4);
  } else if (act.id === "bulmaca") {
    const cols = ["#8d6bb5", "#c9b6e4", "#f2c14e"];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      g.fillStyle = cols[(x + y) % 3];
      g.fillRect(16 + x * 14, 14 + y * 14, 12, 12);
    }
  } else if (act.id === "boyama") {
    g.fillStyle = "#fff6ea";
    g.fillRect(12, 12, 36, 36);
    g.fillStyle = "#e07a8a";
    g.fillRect(56, 28, 6, 18);
    g.fillStyle = "#6aa7c9";
    g.fillRect(66, 22, 6, 24);
    g.fillStyle = "#f2c14e";
    g.fillRect(76, 32, 6, 14);
  } else if (act.id === "youtube") {
    g.fillStyle = "#1a1220";
    g.fillRect(16, 12, 70, 40);
    g.fillStyle = "#f4b8c5";
    g.fillRect(22, 18, 58, 28);
    g.fillStyle = "#2a1c24";
    g.fillRect(44, 28, 12, 8);
  }

  drawAvatar(g, 132, 64, "down", 0, state.look);
}

function setLook(look) {
  state.look = look;
  save();
  refreshHud();
  beep(480, 0.05);
}

function bind() {
  document.getElementById("startBtn").addEventListener("click", () => startPlay(false));
  document.getElementById("surpriseTitle").addEventListener("click", () => startPlay(true));
  enterBtn.addEventListener("click", () => {
    if (state.near) openRoom(state.near.id);
  });
  surpriseBtn.addEventListener("click", surprise);
  muteBtn.addEventListener("click", () => {
    state.muted = !state.muted;
    save();
    refreshHud();
    if (!state.muted) beep(520, 0.06);
  });
  lookBtn.addEventListener("click", () => setLook(state.look === "hijab" ? "niqab" : "hijab"));
  document.querySelectorAll("[data-look]").forEach((btn) => {
    btn.addEventListener("click", () => setLook(btn.dataset.look));
  });

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
    state.keys.add(e.key);
    if (e.key === "Enter" && state.near && state.mode === "play") openRoom(state.near.id);
    if (e.key === "Escape" && state.mode === "room") closeRoom();
  });
  window.addEventListener("keyup", (e) => state.keys.delete(e.key));

  const base = joy.querySelector(".base");
  const moveKnob = (clientX, clientY) => {
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = 32;
    const len = Math.hypot(dx, dy) || 1;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    knob.style.left = 26 + dx + "px";
    knob.style.top = 26 + dy + "px";
    state.stick.x = dx / max;
    state.stick.y = dy / max;
  };
  const endStick = () => {
    state.stick.active = false;
    state.stick.x = 0;
    state.stick.y = 0;
    knob.style.left = "26px";
    knob.style.top = "26px";
  };
  joy.addEventListener("pointerdown", (e) => {
    state.stick.active = true;
    joy.setPointerCapture(e.pointerId);
    moveKnob(e.clientX, e.clientY);
  });
  joy.addEventListener("pointermove", (e) => {
    if (state.stick.active) moveKnob(e.clientX, e.clientY);
  });
  joy.addEventListener("pointerup", endStick);
  joy.addEventListener("pointercancel", endStick);

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "play") return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width + state.cam.x;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height + state.cam.y;
    const hit = spots.find((s) => Math.hypot(x - s.x, y - (s.y + 4)) < 16);
    if (hit && state.near && state.near.id === hit.id) {
      openRoom(hit.id);
      return;
    }
    state.target = { x: clamp(x, 10, WORLD_W - 10), y: clamp(y, 12, WORLD_H - 10) };
  });

  window.addEventListener("resize", fit);
}

function boot() {
  load();
  const hour = new Date().getHours();
  state.night = hour >= 19 || hour < 7;
  refreshHud();
  fit();
  bind();
  requestAnimationFrame(loop);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fit());
}

boot();

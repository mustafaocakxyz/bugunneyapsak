import { activities, nextIndex } from "./content.js";
import { prepareArt, drawWorld } from "./art.js";
import { width, height, start, door, distance, blocked, clamp, houseAt, route } from "./village.js";

const byId = id => document.getElementById(id);
const canvas = byId("view");
const village = byId("village");
const room = byId("room");
const enter = byId("enterBtn");
const another = byId("another");
const joy = byId("joy");
const player = { ...start, dir: "down", step: 0 };
const keys = new Set();
const stick = { x: 0, y: 0 };
const motion = matchMedia("(prefers-reduced-motion: reduce)");
// Start each house at a random idea, then cycle through all of them.
const upcoming = new Map(activities.map(h => [h, nextIndex(h.ideas.length)]));
const saveKey = "bugun-ne-yapsak";
let look = "niqab";
let muted = false;
let audio;
let camera = 0;
let path = [];
let destination;
let nearby;
let current;
let pendingImage;
let prefetchedImage;
let lastPick;
let lastFrame;
let frame;
let artReady = false;
let zoom;

try {
  const saved = JSON.parse(localStorage.getItem(saveKey));
  if (saved?.look === "hijab") look = "hijab";
  muted = !!saved?.muted;
} catch { /* Use the defaults when browser storage is unavailable. */ }

function updateControls(save = false) {
  byId("hero").src = `art/${look}-front.webp`;
  byId("hero").alt = look === "niqab" ? "Çiçekli siyah nikaplı karakter" : "Çiçekli siyah başörtülü karakter";
  byId("lookBtn").title = look === "niqab" ? "Başörtüsüne geç" : "Nikaba geç";
  byId("lookBtn").setAttribute("aria-label", byId("lookBtn").title);
  byId("muteBtn").setAttribute("aria-pressed", !muted);
  if (save) {
    try {
      localStorage.setItem(saveKey, JSON.stringify({ look, muted }));
    } catch { /* Settings still work for this visit. */ }
  }
  repaint();
}

function chime(notes) {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  notes.forEach((frequency, i) => {
    const at = audio.currentTime + i * .09;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(.065, at + .015);
    gain.gain.exponentialRampToValueAtTime(.001, at + .38);
    tone.connect(gain).connect(audio.destination);
    tone.start(at);
    tone.stop(at + .4);
  });
}

function requestImage(house) {
  const idea = house.ideas[upcoming.get(house)];
  const src = `art/ideas/${idea.image ?? house.id}.png`;
  if (prefetchedImage?.getAttribute("src") === src) return prefetchedImage;
  const image = new Image();
  image.alt = "";
  image.src = src;
  return image;
}

async function showIdea() {
  const house = current;
  const index = upcoming.get(house);
  const idea = house.ideas[index];
  const image = requestImage(house);
  prefetchedImage = null;
  pendingImage = image;
  room.setAttribute("aria-busy", "true");
  another.setAttribute("aria-disabled", "true");
  const hint = setTimeout(() => {
    if (pendingImage === image && room.open) another.textContent = "Hazırlanıyor…";
  }, 150);
  // Don't trap the player if the asset is missing or the connection stalls.
  let timeout;
  try {
    await Promise.race([
      image.decode(),
      new Promise((_, reject) => { timeout = setTimeout(reject, 8000); }),
    ]);
  } catch {
    image.removeAttribute("src");
    image.hidden = true; // Keep the illustrated heart as a fallback.
  } finally {
    clearTimeout(hint);
    clearTimeout(timeout);
  }
  if (!room.open || pendingImage !== image) return;

  // Insert the decoded element itself, not another copy that may still be loading.
  image.id = "ideaImage";
  byId("ideaImage").replaceWith(image);
  byId("ideaHeart").toggleAttribute("hidden", !image.hidden);
  byId("recipe").hidden = !idea.title;
  byId("recipe").textContent = idea.title || "";
  byId("suggestion").textContent = idea.text;
  another.textContent = house.id === "tarif" ? "Başka bir tarif" : "Başka bir fikir";
  another.removeAttribute("aria-disabled");
  room.removeAttribute("aria-busy");
  room.scrollTop = 0;
  const next = (index + 1) % house.ideas.length;
  upcoming.set(house, next);
  if (house.ideas[next].image !== idea.image) prefetchedImage = requestImage(house);
}

function openRoom(house) {
  stop();
  nearby = house;
  current = house;
  lastPick = activities.indexOf(house);
  byId("activity").textContent = house.name;
  byId("ideaImage").hidden = true;
  byId("ideaHeart").removeAttribute("hidden");
  byId("recipe").hidden = true;
  byId("suggestion").textContent = "";
  another.textContent = "Hazırlanıyor…";
  room.style.setProperty("--tint", house.tint);
  room.showModal();
  showIdea();
  chime([659, 784, 988]);
}

function surprise() {
  // A quick pick skips the walk. Returning lands at the suggested door.
  const house = activities[nextIndex(activities.length, lastPick)];
  Object.assign(player, door(house), { dir: "down" });
  startPlay();
  openRoom(house);
}

function visit(house) {
  if (nearby === house || motion.matches) {
    Object.assign(player, door(house), { dir: "down" });
    camera = cameraFor(player.y);
    openRoom(house);
    repaint();
    return;
  }
  path = route(player, door(house));
  destination = house;
  prefetchedImage = requestImage(house); // Warm the cache during the walk.
  repaint();
}

const signs = activities.map(house => {
  const sign = document.createElement("button");
  sign.textContent = house.name;
  sign.style.left = `${100 * house.x / width}%`;
  sign.addEventListener("click", () => visit(house));
  sign.addEventListener("focus", () => {
    if (sign.matches(":focus-visible")) {
      camera = cameraFor(house.y);
      draw();
    }
  });
  sign.addEventListener("blur", e => {
    if (!e.relatedTarget?.closest("#signs")) repaint();
  });
  byId("signs").append(sign);
  return sign;
});

function cameraFor(y) {
  const visible = width * canvas.height / canvas.width;
  return clamp(y - visible * .54, 0, Math.max(0, height - visible));
}

function fit() {
  if (village.hidden) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  zoom = canvas.clientWidth / width;
  signs.forEach((sign, i) => {
    sign.style.top = `${(activities[i].y - 46) * zoom}px`;
  });
  camera = cameraFor(player.y);
  repaint();
}

function draw() {
  if (!artReady || village.hidden) return;
  drawWorld(canvas, camera, player, look, path.at(-1));
  byId("signs").style.transform = `translateY(${-camera * zoom}px)`;
  activities.forEach((house, i) => {
    const sign = signs[i];
    const selected = house === (destination || nearby);
    if (selected !== sign.hasAttribute("aria-current")) {
      if (selected) sign.setAttribute("aria-current", "true");
      else sign.removeAttribute("aria-current");
    }
  });
  enter.hidden = !nearby || !!destination;
  byId("surprise").hidden = !enter.hidden;
  if (!enter.hidden && enter.textContent !== nearby.name) enter.textContent = nearby.name;
}

function walk(dt) {
  let dx = stick.x || Number(keys.has("arrowright") || keys.has("d")) - Number(keys.has("arrowleft") || keys.has("a"));
  let dy = stick.y || Number(keys.has("arrowdown") || keys.has("s")) - Number(keys.has("arrowup") || keys.has("w"));
  const target = path[0];
  if (target) {
    dx = target.x - player.x;
    dy = target.y - player.y;
  }
  const len = Math.hypot(dx, dy);
  const stride = dt * (target ? 66 : 42);
  if (len > 0) {
    const factor = target && len <= stride ? 1 : stride / len;
    const x = player.x + dx * factor;
    const y = player.y + dy * factor;
    if (target || !blocked({ x, y: player.y })) player.x = x;
    if (target || !blocked({ x: player.x, y })) player.y = y;
    player.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
    if (!motion.matches) player.step += dt * 12;
  } else player.step = 0;
  if (target && len <= stride) path.shift();
  nearby = activities.find(h => distance(door(h), player) < 27);
  if (!path.length && destination) {
    player.dir = "down";
    openRoom(destination);
  }
}

function tick(now) {
  frame = null;
  if (village.hidden || !artReady) return;
  const dt = Math.min(.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!room.open) walk(dt);
  const delta = cameraFor(player.y) - camera;
  camera += Math.abs(delta) < .1 || motion.matches ? delta : delta * Math.min(1, dt * 7);
  draw();
  if (path.length || keys.size || stick.x || stick.y || player.step || Math.abs(delta) > .1) {
    frame = requestAnimationFrame(tick);
  }
}

function repaint() {
  if (frame || village.hidden) return;
  lastFrame = performance.now();
  frame = requestAnimationFrame(tick);
}

function startPlay() {
  byId("app").classList.add("playing");
  byId("title").hidden = true;
  byId("homeBtn").hidden = false;
  village.hidden = false;
  fit();
}

function endStick() {
  stick.x = stick.y = 0;
  byId("knob").style.transform = "";
}

function stop() {
  endStick();
  keys.clear();
  path = [];
  destination = null;
  player.step = 0;
}

function manualControl() {
  if (document.activeElement.closest("#signs")) document.activeElement.blur();
  path = [];
  destination = null;
  repaint();
}

function moveStick(e) {
  const rect = joy.getBoundingClientRect();
  const dx = e.clientX - rect.left - rect.width / 2;
  const dy = e.clientY - rect.top - rect.height / 2;
  const length = Math.hypot(dx, dy);
  if (length < 4) return endStick();
  const factor = Math.min(1, rect.width * .29 / length);
  stick.x = dx * factor;
  stick.y = dy * factor;
  byId("knob").style.transform = `translate(${stick.x}px, ${stick.y}px)`;
  manualControl();
}

joy.onpointerdown = e => {
  joy.setPointerCapture(e.pointerId);
  moveStick(e);
};
joy.onpointermove = e => { if (joy.hasPointerCapture(e.pointerId)) moveStick(e); };
joy.onlostpointercapture = endStick;
canvas.onpointerdown = e => {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * width / rect.width;
  const y = (e.clientY - rect.top) * width / rect.width + camera;
  const house = houseAt({ x, y });
  if (house) return visit(house);
  destination = null;
  path = route(player, { x: clamp(x, 10, width - 10), y: clamp(y, 50, height - 24) });
  repaint();
};
window.addEventListener("keydown", e => {
  if (village.hidden || room.open) return;
  const key = e.key.toLowerCase();
  if (key === "enter" && nearby && !e.target.closest("button")) openRoom(nearby);
  if (!["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key)) return;
  e.preventDefault();
  keys.add(key);
  manualControl();
});
window.addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", stop);
new ResizeObserver(fit).observe(canvas);

byId("startBtn").onclick = () => {
  startPlay();
  chime([523, 659, 784]);
};
byId("homeBtn").onclick = () => {
  stop();
  village.hidden = true;
  byId("app").classList.remove("playing");
  byId("homeBtn").hidden = true;
  byId("title").hidden = false;
};
byId("lookBtn").onclick = () => {
  look = look === "niqab" ? "hijab" : "niqab";
  updateControls(true);
  chime([784]);
};
byId("muteBtn").onclick = () => {
  muted = !muted;
  updateControls(true);
  chime([659]);
};
byId("surprise").onclick = byId("surpriseTitle").onclick = surprise;
enter.onclick = () => { if (nearby) openRoom(nearby); };
another.onclick = () => { if (!room.hasAttribute("aria-busy")) showIdea(); };
byId("close").onclick = byId("back").onclick = () => room.close();
room.onclose = repaint;
for (let i = 0; i < 16; i++) {
  const petal = document.createElement("i");
  petal.style.left = `${Math.random() * 100}%`;
  petal.style.animationDuration = `${9 + Math.random() * 9}s`;
  petal.style.animationDelay = `${-Math.random() * 18}s`;
  byId("petals").append(petal);
}
updateControls();
prepareArt().then(() => {
  artReady = true;
  repaint();
});

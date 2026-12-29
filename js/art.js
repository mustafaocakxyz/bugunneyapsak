const C = {
  ink: "#2a1c24",
  skin: "#f0c2a0",
  skinS: "#d9a07e",
  blush: "#e89a9a",
  eye: "#2a1c24",
  white: "#fff8f0",
  hijab: "#1a1418",
  hijabHi: "#3a3038",
  hijabLo: "#0d0a0c",
  dress: "#141014",
  dressHi: "#2c242c",
  shoe: "#4a3038",
  gold: "#e2b15a",
};

function r(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, w, h);
}

export function drawAvatar(ctx, x, y, dir, step, style) {
  const bob = step % 2;
  const fx = Math.round(x);
  const fy = Math.round(y) - bob;
  const niqab = style === "niqab";

  ctx.save();
  ctx.translate(fx, fy);

  r(ctx, -5, -1, 10, 2, "rgba(40,24,30,0.28)");

  if (dir === "up") drawBack(ctx, step, niqab);
  else if (dir === "left") drawSide(ctx, step, niqab, -1);
  else if (dir === "right") drawSide(ctx, step, niqab, 1);
  else drawFront(ctx, step, niqab);

  ctx.restore();
}

function legs(ctx, step) {
  const a = step % 2 === 0 ? 0 : 1;
  r(ctx, -4, -6, 3, 5, C.dress);
  r(ctx, 1, -6, 3, 5, C.dress);
  r(ctx, -4, -2 + a, 3, 2, C.shoe);
  r(ctx, 1, -2 + (1 - a), 3, 2, C.shoe);
}

function drawFront(ctx, step, niqab) {
  legs(ctx, step);
  r(ctx, -6, -14, 12, 9, C.dress);
  r(ctx, -5, -13, 10, 2, C.dressHi);
  r(ctx, -7, -12, 2, 6, C.dress);
  r(ctx, 5, -12, 2, 6, C.dress);
  r(ctx, -7, -7, 2, 2, C.skin);
  r(ctx, 5, -7, 2, 2, C.skin);

  r(ctx, -6, -24, 12, 12, C.hijab);
  r(ctx, -7, -22, 2, 10, C.hijab);
  r(ctx, 5, -22, 2, 10, C.hijab);
  r(ctx, -5, -25, 10, 2, C.hijab);
  r(ctx, -4, -23, 8, 1, C.hijabHi);
  r(ctx, -5, -15, 10, 3, C.hijabLo);

  if (niqab) {
    r(ctx, -4, -21, 8, 7, C.hijab);
    r(ctx, -3, -19, 2, 2, C.white);
    r(ctx, 1, -19, 2, 2, C.white);
    r(ctx, -2, -19, 1, 1, C.eye);
    r(ctx, 2, -19, 1, 1, C.eye);
  } else {
    r(ctx, -4, -21, 8, 7, C.skin);
    r(ctx, -4, -21, 8, 1, C.skinS);
    r(ctx, -3, -19, 2, 2, C.white);
    r(ctx, 1, -19, 2, 2, C.white);
    r(ctx, -2, -18, 1, 1, C.eye);
    r(ctx, 2, -18, 1, 1, C.eye);
    r(ctx, -4, -16, 1, 1, C.blush);
    r(ctx, 3, -16, 1, 1, C.blush);
    r(ctx, -1, -16, 2, 1, C.skinS);
  }
  r(ctx, -1, -14, 2, 1, C.gold);
}

function drawBack(ctx, step) {
  legs(ctx, step);
  r(ctx, -6, -14, 12, 9, C.dress);
  r(ctx, -6, -25, 12, 13, C.hijab);
  r(ctx, -7, -22, 2, 11, C.hijab);
  r(ctx, 5, -22, 2, 11, C.hijab);
  r(ctx, -4, -23, 8, 2, C.hijabHi);
  r(ctx, -2, -18, 4, 8, C.hijabLo);
  r(ctx, -1, -16, 2, 1, C.gold);
  r(ctx, -7, -12, 2, 6, C.dress);
  r(ctx, 5, -12, 2, 6, C.dress);
}

function drawSide(ctx, step, niqab, face) {
  legs(ctx, step);
  r(ctx, -5, -14, 10, 9, C.dress);
  r(ctx, face > 0 ? 4 : -6, -12, 2, 6, C.dress);
  r(ctx, face > 0 ? 5 : -7, -7, 2, 2, C.skin);

  r(ctx, -5, -24, 11, 12, C.hijab);
  r(ctx, face > 0 ? -6 : 5, -21, 2, 10, C.hijab);
  r(ctx, -3, -25, 8, 2, C.hijab);
  r(ctx, -2, -23, 5, 1, C.hijabHi);

  if (niqab) {
    r(ctx, face > 0 ? 1 : -4, -20, 4, 6, C.hijab);
    r(ctx, face > 0 ? 2 : -3, -19, 2, 2, C.white);
    r(ctx, face > 0 ? 3 : -3, -19, 1, 1, C.eye);
  } else {
    r(ctx, face > 0 ? 1 : -5, -21, 5, 7, C.skin);
    r(ctx, face > 0 ? 3 : -3, -19, 2, 2, C.white);
    r(ctx, face > 0 ? 4 : -3, -18, 1, 1, C.eye);
    r(ctx, face > 0 ? 2 : -4, -16, 1, 1, C.blush);
  }
}

export function drawTree(ctx, x, y, tone) {
  r(ctx, x - 1, y - 8, 3, 8, "#6b4632");
  r(ctx, x - 6, y - 16, 13, 9, tone);
  r(ctx, x - 4, y - 19, 9, 5, tone);
  r(ctx, x - 3, y - 15, 3, 2, "#d7f0c8");
}

export function drawFlower(ctx, x, y, color) {
  r(ctx, x, y, 1, 3, "#3f7a48");
  r(ctx, x - 1, y - 1, 3, 2, color);
  r(ctx, x, y - 2, 1, 1, "#f2c14e");
}

export function drawLantern(ctx, x, y, on) {
  r(ctx, x, y - 10, 1, 10, "#5a4034");
  r(ctx, x - 2, y - 14, 5, 5, on ? "#f2c14e" : "#c4a574");
  r(ctx, x - 1, y - 13, 3, 3, on ? "#fff3c4" : "#efe0c4");
}

function roof(ctx, x, y, w, color, dark) {
  r(ctx, x - 2, y, w + 4, 3, dark);
  r(ctx, x, y - 4, w, 4, color);
  r(ctx, x + 2, y - 7, w - 4, 3, color);
  r(ctx, x + 4, y - 9, w - 8, 2, color);
}

export function drawBuilding(ctx, b, night) {
  const { x, y, w, h, wall, wallD, roof: roofC, roofD, door, accent } = b;
  r(ctx, x + 2, y + h - 1, w, 3, "rgba(40,24,30,0.22)");
  r(ctx, x, y, w, h, wall);
  r(ctx, x, y, 2, h, wallD);
  r(ctx, x + w - 2, y, 2, h, wallD);
  roof(ctx, x, y, w, roofC, roofD);

  const win = night ? "#ffe7a3" : "#d7eef8";
  r(ctx, x + 4, y + 6, 5, 5, C.ink);
  r(ctx, x + 5, y + 7, 3, 3, win);
  r(ctx, x + w - 9, y + 6, 5, 5, C.ink);
  r(ctx, x + w - 8, y + 7, 3, 3, win);

  const dx = x + Math.floor(w / 2) - 3;
  r(ctx, dx, y + h - 10, 7, 10, door);
  r(ctx, dx + 5, y + h - 6, 1, 1, C.gold);

  if (accent === "dome") {
    r(ctx, x + Math.floor(w / 2) - 4, y - 14, 8, 5, roofC);
    r(ctx, x + Math.floor(w / 2) - 2, y - 16, 4, 2, roofC);
    r(ctx, x + Math.floor(w / 2), y - 18, 1, 2, C.gold);
  }
  if (accent === "cup") {
    r(ctx, x + w - 8, y - 12, 5, 4, "#f4b8c5");
    r(ctx, x + w - 7, y - 13, 3, 1, "#fff8f0");
    r(ctx, x + w - 3, y - 11, 2, 2, "#f4b8c5");
  }
  if (accent === "book") {
    r(ctx, x + 3, y - 12, 6, 4, "#f4e1c1");
    r(ctx, x + 5, y - 12, 1, 4, "#c45c4a");
  }
  if (accent === "star") {
    r(ctx, x + Math.floor(w / 2), y - 13, 1, 3, C.gold);
    r(ctx, x + Math.floor(w / 2) - 1, y - 12, 3, 1, C.gold);
  }
  if (accent === "leaf") {
    r(ctx, x + 4, y - 12, 3, 4, "#7dbe8a");
    r(ctx, x + 5, y - 14, 1, 2, "#3f7a48");
  }
  if (accent === "heart") {
    r(ctx, x + w - 8, y - 12, 2, 2, "#e07a8a");
    r(ctx, x + w - 5, y - 12, 2, 2, "#e07a8a");
    r(ctx, x + w - 8, y - 10, 5, 2, "#e07a8a");
    r(ctx, x + w - 7, y - 8, 3, 1, "#e07a8a");
  }
  if (accent === "mat") {
    r(ctx, x + 3, y + h + 1, 8, 2, "#7dbe8a");
  }
  if (accent === "puzzle") {
    r(ctx, x + 4, y - 12, 3, 3, "#c9b6e4");
    r(ctx, x + 7, y - 12, 3, 3, "#8d6bb5");
    r(ctx, x + 4, y - 9, 3, 3, "#8d6bb5");
  }
  if (accent === "brush") {
    r(ctx, x + w - 7, y - 13, 1, 6, "#f2c14e");
    r(ctx, x + w - 8, y - 14, 3, 2, "#e07a8a");
  }
  if (accent === "screen") {
    r(ctx, x + 4, y - 12, 8, 5, "#2a1c24");
    r(ctx, x + 5, y - 11, 6, 3, night ? "#f4b8c5" : "#8d6bb5");
  }
}

export const BUILDINGS = {
  kitap: { w: 28, h: 22, wall: "#e7c9a4", wallD: "#c9a57c", roof: "#c45c4a", roofD: "#8d3d34", door: "#6b4632", accent: "book" },
  kuran: { w: 30, h: 22, wall: "#d7ead8", wallD: "#b7d0b8", roof: "#2f7d62", roofD: "#1f5644", door: "#1f5644", accent: "dome" },
  tarif: { w: 32, h: 22, wall: "#f6d5dc", wallD: "#e4b7c2", roof: "#e07a8a", roofD: "#b85d6c", door: "#8d4a58", accent: "cup" },
  yuruyus: { w: 26, h: 18, wall: "#d5e7c8", wallD: "#b7cfa8", roof: "#5d9a62", roofD: "#3f7a48", door: "#3f6a40", accent: "leaf" },
  ara: { w: 28, h: 22, wall: "#f3d2c4", wallD: "#ddb3a4", roof: "#d0896a", roofD: "#a86a50", door: "#7a4a3c", accent: "heart" },
  sure: { w: 26, h: 24, wall: "#d9d4f0", wallD: "#b8b2d6", roof: "#5c548c", roofD: "#3e3868", door: "#3e3868", accent: "star" },
  hadis: { w: 28, h: 22, wall: "#efe0c4", wallD: "#d4c2a4", roof: "#c4a574", roofD: "#8d7350", door: "#6b5340", accent: "book" },
  spor: { w: 28, h: 20, wall: "#d5efe4", wallD: "#b5d8c8", roof: "#3f9a84", roofD: "#2c6e5e", door: "#2c6e5e", accent: "mat" },
  bulmaca: { w: 28, h: 22, wall: "#e6dcf4", wallD: "#cbbde0", roof: "#8d6bb5", roofD: "#654a86", door: "#654a86", accent: "puzzle" },
  boyama: { w: 28, h: 22, wall: "#f8e6c8", wallD: "#e4cba4", roof: "#e2b15a", roofD: "#b88a3c", door: "#8d6230", accent: "brush" },
  youtube: { w: 30, h: 22, wall: "#e4d4ea", wallD: "#c8b4d2", roof: "#6d4c7d", roofD: "#4c3458", door: "#4c3458", accent: "screen" },
};

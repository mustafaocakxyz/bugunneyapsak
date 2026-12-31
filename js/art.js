import { activities } from "./content.js";
import { jar, width, height } from "./village.js";

const images = new Map();
const scale = 4;
const garden = document.createElement("canvas");
garden.width = width * scale;
garden.height = height * scale;

export async function prepareArt() {
  const names = [
    "apple", "cherry", "pine", "lamp", "fence", "bush", "flowers", "cat",
    "niqab-front", "niqab-side", "hijab-front", "hijab-side", "back",
    "houses/fountain", ...activities.map(h => `houses/${h.id}`), "fanus",
  ];
  await Promise.all(names.map(async name => {
    const img = new Image();
    img.src = `art/${name}.${name === "fanus" ? "svg" : name.startsWith("houses/") ? "png" : "webp"}`;
    await img.decode();
    images.set(name, img);
  }));
  paintGarden(garden.getContext("2d"));
}

function shadow(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(67, 63, 36, .24)";
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Sprites share a ground anchor at the center of their bottom edge.
function sprite(ctx, name, x, y, h, maxWidth = Infinity) {
  const img = images.get(name);
  const w = Math.min(h * img.width / img.height, maxWidth);
  ctx.drawImage(img, x - w / 2, y - h, w, h);
}

function paintGarden(ctx) {
  ctx.scale(scale, scale);
  let seed = 115;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const color = palette => palette[Math.floor(rand() * palette.length)];
  function rect(x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  const pathRows = [...new Set(activities.slice(1).map(h => h.y + 10))];
  const grass = ["#99cc5d", "#9acc5a", "#9ecf5c", "#a1d262", "#a2d25b"];
  const dirt = ["#f8cb88", "#fad291", "#fbd698", "#f8ce8d"];
  const flowers = ["#fffbd1", "#ff98a5", "#ffefa1", "#fffdea"];
  for (let y = 0; y < height; y += 2) {
    const lane = pathRows.some(c => Math.abs(c - y) < 8);
    for (let x = 0; x < width; x += 2) {
      const path = (y > 82 && y < 530 && Math.abs(x - 89) < 12 + rand() * 2) ||
        (lane && x > 32 && x < 146) || (Math.hypot(x - 89, y - 284) < 23 + rand() * 2);
      rect(x, y, 2, 2, path ? color(dirt) : color(grass));
      if (rand() > .12) continue;
      if (path) {
        rect(x, y, 1.5, .5, color(["#ffe6ae", "#edb778"]));
      } else {
        rect(x, y, .5, 1, "#7db34d");
        rect(x + .5, y + .5, 1, .5, "#7db34d");
        rect(x + 1.5, y, .5, .5, "#c7e974");
        if (rand() < .19) {
          rect(x, y - 1, 2, 1, color(flowers));
          rect(x + .5, y - 1, 1, .5, "#ffab33");
        }
      }
    }
  }
  for (let y = 105; y < 529; y += 7) {
    const x = Math.round(85 + rand() * 6);
    rect(x, y, 6, 3, "#e9ae71");
    rect(x, y, 6, 2.5, "#ffe0a6");
    rect(x + 1, y - .5, 4, .5, "#fff0be");
  }
  for (let x = 0; x < width + 20; x += 20) {
    sprite(ctx, color(["pine", "apple", "cherry"]), x, 37 + rand() * 20, 54);
    sprite(ctx, "pine", x, height + rand() * 15, 47);
  }
  for (const side of [1, -1]) {
    const edge = side === 1 ? 0 : width;
    for (let y = 60; y < height; y += 16) {
      sprite(ctx, color(["flowers", "bush"]), edge + side * 4, y, 14 + rand() * 7);
    }
    for (const y of [93, 183, 256, 371, 443, 530]) {
      sprite(ctx, color(["pine", "apple", "cherry"]), edge - side * 7, y, 37);
    }
    for (const y of [94, 293, 540]) {
      sprite(ctx, "fence", edge + side * 50, y, 14);
      sprite(ctx, "flowers", edge + side * 59, y + 3, 10);
    }
    for (const y of [172, 248, 357, 434, 510]) {
      sprite(ctx, "lamp", edge + side * 69, y - 11, 18);
      sprite(ctx, "flowers", edge + side * 66, y - 9, 7);
      sprite(ctx, "bush", edge + side * 67, y + 26, 11);
    }
    sprite(ctx, "cherry", edge + side * 26, 90, 47);
  }
  sprite(ctx, "apple", 21, 293, 34);
  sprite(ctx, "flowers", 26, 295, 10);
  sprite(ctx, "cat", 62, 302, 14);
  shadow(ctx, jar.x, jar.y, 37, 7);
  sprite(ctx, "fanus", jar.x, jar.y + 2, 32);
  sprite(ctx, "cherry", 164, 286, 37);
  shadow(ctx, 141, 288, 44, 9);
  sprite(ctx, "houses/fountain", 141, 293, 37);
  for (const h of activities) {
    shadow(ctx, h.x, h.y, 50, 7);
    sprite(ctx, `houses/${h.id}`, h.x, h.y + 2, 47, 49);
    sprite(ctx, "flowers", h.x - 21, h.y + 3, 8);
    sprite(ctx, "bush", h.x + 22, h.y + 2, 9);
  }
}

export function drawWorld(canvas, camera, player, look, target) {
  const ctx = canvas.getContext("2d");
  const zoom = canvas.width / width;
  ctx.setTransform(zoom, 0, 0, zoom, 0, -Math.round(camera * zoom));
  ctx.drawImage(garden, 0, 0, width, height);
  if (target) {
    ctx.beginPath();
    ctx.ellipse(target.x, target.y, 5, 2.8, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "#fff8de";
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  const { x, y, dir, step } = player;
  shadow(ctx, x, y, 19, 5);
  const side = dir === "left" || dir === "right";
  const name = dir === "up" ? "back" : `${look}-${side ? "side" : "front"}`;
  ctx.save();
  ctx.translate(x, y - Math.abs(Math.sin(step)) * 1.2);
  if (dir === "left") ctx.scale(-1, 1);
  ctx.rotate(Math.sin(step) * .045);
  sprite(ctx, name, 0, 0, 34 - Math.abs(Math.sin(step)) * .45);
  ctx.restore();
}

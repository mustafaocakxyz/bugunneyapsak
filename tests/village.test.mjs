import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { activities, nextIndex } from "../js/content.js";
import { blocked, door, houseAt, route, start } from "../js/village.js";

test("each house has its own art, tappable door and distinct suggestions", () => {
  assert.equal(new Set(activities.map(h => h.id)).size, 11);
  for (const house of activities) {
    assert.equal(houseAt(house), house);
    assert.ok(!blocked(door(house)), house.name);
    const images = house.ideas.map(idea => `ideas/${idea.image ?? house.id}`);
    for (const path of [`houses/${house.id}`, ...images]) {
      const file = new URL(`../art/${path}.png`, import.meta.url);
      assert.ok(existsSync(file), file.href);
    }
    const texts = house.ideas.map(idea => idea.text.trim());
    assert.ok(texts.length >= 2 && texts.every(Boolean), house.name);
    assert.equal(new Set(texts).size, texts.length);
    if (house.id === "tarif") {
      assert.ok(house.ideas.every(idea => idea.title?.trim()));
      assert.equal(new Set(images).size, house.ideas.length);
    }
  }
});

test("walking from the square or any door can reach every other door", () => {
  const doors = activities.map(door);
  for (const from of [start, ...doors]) {
    for (const to of doors) {
      const path = route(from, to);
      assert.deepEqual(path.at(-1), to);
      assert.ok(!path.some(blocked));
    }
  }
});

test("surprise never sends the player straight back to the same house", () => {
  for (const previous of activities.keys()) {
    const next = nextIndex(activities.length, previous);
    assert.ok(activities[next]);
    assert.notEqual(next, previous);
  }
});

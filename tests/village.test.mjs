import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { activities, nextIndex } from "../js/content.js";
import { blocked, door, houseAt, route, start } from "../js/village.js";

test("every suggestion has a distinct illustration and every house has a tappable door", () => {
  assert.equal(new Set(activities.map(h => h.id)).size, 11);
  const illustrations = new Set();
  for (const house of activities) {
    assert.equal(houseAt(house), house);
    assert.ok(!blocked(door(house)), house.name);
    assert.ok(existsSync(new URL(`../art/houses/${house.id}.png`, import.meta.url)), house.name);
    for (const idea of house.ideas) {
      assert.ok(idea.image, idea.text);
      assert.ok(!illustrations.has(idea.image), `Repeated illustration: ${idea.image}`);
      illustrations.add(idea.image);
      const file = new URL(`../art/ideas/${idea.image}.png`, import.meta.url);
      assert.ok(existsSync(file), file.href);
    }
    const texts = house.ideas.map(idea => idea.text.trim());
    assert.ok(texts.length >= 2 && texts.every(Boolean), house.name);
    assert.equal(new Set(texts).size, texts.length);
    if (house.id === "tarif") {
      assert.ok(house.ideas.every(idea => idea.title?.trim()));
    }
  }
});

test("YouTube picks have unique video IDs and titles; other cottages keep their existing cards", () => {
  const youtube = activities.find(house => house.id === "youtube");
  const videos = youtube.ideas.filter(idea => idea.videoId);
  assert.ok(videos.length > 3);
  assert.equal(new Set(videos.map(idea => idea.videoId)).size, videos.length);
  for (const { title, videoId } of videos) {
    assert.ok(title?.trim());
    assert.match(videoId, /^[A-Za-z0-9_-]{11}$/);
  }
  for (const house of activities.filter(house => house !== youtube)) {
    assert.ok(house.ideas.every(idea => !idea.videoId), house.name);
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

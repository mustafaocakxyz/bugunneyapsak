import { test } from "node:test";
import assert from "node:assert/strict";
import { complete, dayKey, deeds, drawDeed, today } from "../js/daily.js";
import { activities } from "../js/content.js";
import { blocked, distance, door, jar, jarAt, route, start } from "../js/village.js";

test("the fanus can be visited from the square and every cottage without crossing an obstacle", () => {
  const entrance = door(jar);
  assert.ok(jarAt(jar));
  assert.ok(blocked(jar));
  assert.ok(!blocked(entrance));
  for (const from of [start, ...activities.map(door)]) {
    const path = route(from, entrance);
    assert.deepEqual(path.at(-1), entrance);
    for (const [i, to] of path.entries()) {
      const step = path[i - 1] ?? from;
      const length = Math.ceil(distance(step, to));
      for (let j = 0; j < length; j++) {
        assert.ok(!blocked({ x: step.x + (to.x - step.x) * j / length, y: step.y + (to.y - step.y) * j / length }));
      }
    }
  }
});

test("one paper persists all day, and the two recitations are independently reversible", () => {
  const day = "2026-12-31";
  const drawn = drawDeed(today(null, day), () => 0);
  assert.equal(drawn.deedId, deeds[0].id);
  assert.equal(drawDeed(drawn, () => .99), drawn);
  const done = complete(complete(drawn, "deed", true), "mulk", true);
  const resumed = today(JSON.parse(JSON.stringify(done)), day);
  assert.ok(resumed.deedDone);
  assert.deepEqual(resumed.read, { amenerrasulu: false, mulk: true });
  assert.deepEqual(complete(resumed, "mulk", false).read, { amenerrasulu: false, mulk: false });
  assert.deepEqual(complete(resumed, "amenerrasulu", true).read, { amenerrasulu: true, mulk: true });
});

test("Istanbul midnight starts a fresh list and avoids yesterday's paper on the next draw", () => {
  const before = dayKey(new Date("2026-12-31T20:59:59Z"));
  const after = dayKey(new Date("2026-12-31T21:00:00Z"));
  assert.equal(before, "2026-12-31");
  assert.equal(after, "2027-01-01");
  const drawn = drawDeed(today(null, before), () => 0);
  const done = ["deed", "amenerrasulu", "mulk"].reduce((progress, id) => complete(progress, id, true), drawn);
  const newDay = today(done, after);
  assert.equal(newDay.deedId, null);
  assert.equal(newDay.deedDone, false);
  assert.deepEqual(newDay.read, { amenerrasulu: false, mulk: false });
  assert.equal(drawDeed(newDay, () => 0).deedId, deeds[1].id);
});

import test from "node:test";
import assert from "node:assert/strict";
import { projectStar, horizonY, compass } from "../src/projection.js";

const view = { azimuth: 0, altitude: 0, horizontalFov: 90, verticalFov: 60 };
const star = (azimuth, altitude) => ({ catalog_id: 1, azimuth, altitude, magnitude: 1 });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("center star stays centered even with an elevated view", () => {
  const p = projectStar(star(270, 40), { ...view, azimuth: 270, altitude: 40 });
  close(p.x, 0.5); close(p.y, 0.5);
});
test("right and left edges and north wraparound", () => {
  close(projectStar(star(45, 0), view).x, 1);
  close(projectStar(star(315, 0), view).x, 0);
  assert.ok(projectStar(star(359, 5), view).x < 0.5);
  assert.ok(projectStar(star(1, 5), view).x > 0.5);
});
test("higher stars are above center and vertical field clips", () => {
  close(projectStar(star(0, 30), view).y, 0);
  assert.equal(projectStar(star(0, 31), view), null);
});
test("outside and behind window, and below horizon, are excluded", () => {
  for (const s of [star(46, 0), star(180, 0), star(0, -1)]) {
    assert.equal(projectStar(s, view), null);
  }
});
test("horizon moves down as window points upward", () => {
  close(horizonY(view), 0.5);
  close(horizonY({ ...view, altitude: 30 }), 1);
  assert.ok(horizonY({ ...view, altitude: 45 }) > 1);
});
test("compass labels wrap to north", () => {
  assert.equal(compass(359), "N");
  assert.equal(compass(270), "W");
});

test("solar-system objects use the same clipping and distinct keys", async () => {
  const { projectObjects } = await import("../src/projection.js");
  const data = {
    stars: [{ ...star(0, 0), name: "Example" }],
    solar_system: [
      { id: "moon", name: "Moon", type: "moon", azimuth: 0, altitude: 5 },
      { id: "mars", name: "Mars", type: "planet", azimuth: 180, altitude: 5 },
    ],
  };
  const result = projectObjects(data, view);
  assert.deepEqual(result.map(o => o.key), ["star:1", "body:moon"]);
  assert.ok(result[1].y < 0.5);
});

test("labels favor solar-system objects and suppress crowded stars", async () => {
  const { prominentLabels } = await import("../src/projection.js");
  const objects = [
    { key: "star:1", name: "Bright", type: "star", magnitude: 1, x: 0.5, y: 0.5 },
    { key: "body:moon", name: "Moon", type: "moon", x: 0.51, y: 0.51 },
    { key: "star:2", name: "Faint", type: "star", magnitude: 4, x: 0.1, y: 0 },
    { key: "star:3", name: "Prominent", type: "star", magnitude: 2, x: 0.1, y: 0.9 },
  ];
  assert.deepEqual([...prominentLabels(objects)], ["body:moon", "star:3"]);
});

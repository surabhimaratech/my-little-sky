import test from "node:test";
import assert from "node:assert/strict";
import { projectSegment, projectConstellations, projectStar } from "../src/projection.js";

const view = { azimuth: 0, altitude: 0, horizontalFov: 90, verticalFov: 60 };
const star = (azimuth, altitude, id = 1) => ({ catalog_id: id, azimuth, altitude });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const inside = line => [line.start, line.end].every(p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1);

test("visible endpoints match the star projection", () => {
  const a = star(350, 5), b = star(20, 15);
  const line = projectSegment(a, b, view);
  assert.ok(inside(line));
  const p = projectStar(a, view), q = projectStar(b, view);
  close(line.start.x, p.x); close(line.start.y, p.y);
  close(line.end.x, q.x); close(line.end.y, q.y);
});
test("an edge crossing the view survives even when both anchors are outside", () => {
  const line = projectSegment(star(300, 10), star(60, 10), view);
  assert.ok(inside(line));
  close(line.start.x, 0); close(line.end.x, 1);
});
test("horizon clipping removes the below-ground part of an arc", () => {
  const line = projectSegment(star(0, -15), star(0, 15), view);
  assert.ok(inside(line));
  close(line.start.x, 0.5); close(line.start.y, 0.5);
  assert.ok(line.end.y < 0.5);
  assert.equal(projectSegment(star(20, -1), star(340, -10), view), null);
});
test("edges behind the camera are rejected; partially visible edges clip", () => {
  assert.equal(projectSegment(star(150, 10), star(210, 10), view), null);
  const line = projectSegment(star(0, 5), star(100, 5), view);
  assert.ok(inside(line)); close(line.end.x, 1);
});
test("vertical field of view clips a great circle at the top", () => {
  const line = projectSegment(star(0, 10), star(0, 70), view);
  assert.ok(inside(line)); close(line.end.y, 0);
});
test("constellation membership and line visibility do not depend on the star list", () => {
  const a = star(350, 10, 1), b = star(0, 20, 2), c = star(70, 10, 3);
  const sky = {
    stars: [],
    constellation_anchors: [a, b, c],
    constellations: [{ id: "sample", name: "Sample", edges: [[1, 2], [2, 3]] }],
  };
  const [result] = projectConstellations(sky, view);
  assert.equal(result.visibleCount, 2);
  assert.equal(result.members.length, 3);
  assert.equal(result.segments.length, 2);
  assert.ok(result.label);
});

import test from "node:test";
import assert from "node:assert/strict";
import { shiftView, displayedAzimuth, panAngles, wheelPixels } from "../src/exploration.js";
import { projectStar } from "../src/projection.js";

const home = Object.freeze({ azimuth: 270, altitude: 25, horizontalFov: 90, verticalFov: 55 });

test("exploration preserves calibrated field of view and never mutates the home window", () => {
  const moved = shiftView(home, 100, 20);
  assert.deepEqual(moved, { ...home, azimuth: 10, altitude: 45 });
  assert.deepEqual(home, { azimuth: 270, altitude: 25, horizontalFov: 90, verticalFov: 55 });
});

test("azimuth wraps in either direction and altitude stops at the horizon and zenith", () => {
  assert.equal(shiftView(home, -300, -100).azimuth, 330);
  assert.equal(shiftView(home, -300, -100).altitude, 0);
  assert.equal(shiftView(home, 810, 100).azimuth, 0);
  assert.equal(shiftView(home, 810, 100).altitude, 90);
  assert.equal(displayedAzimuth(359.8), 0);
});

test("pan sensitivity follows the current field of view and actual chart size", () => {
  assert.deepEqual(panAngles(home, 500, -250, 1000, 500), [45, 27.5]);
  assert.deepEqual(panAngles(home, -500, 250, 1000, 500), [-45, -27.5]);
  assert.deepEqual(panAngles(home, 100, 100, 0, 500), [0, 0]);
});

test("wheel delta modes normalize pixel, line and page motion", () => {
  assert.deepEqual(wheelPixels(20, -10, 0, 500, 300), [20, -10]);
  assert.deepEqual(wheelPixels(2, -1, 1, 500, 300), [32, -16]);
  assert.deepEqual(wheelPixels(1, -1, 2, 500, 300), [500, -300]);
});

test("panning reprojects sky coordinates while returning restores the exact window", () => {
  const homeStar = { azimuth: home.azimuth, altitude: home.altitude };
  const homePosition = projectStar(homeStar, home);
  const explored = shiftView(home, 90, 15);
  assert.equal(projectStar(homeStar, explored), null);
  const exploredStar = projectStar({ azimuth: explored.azimuth, altitude: explored.altitude }, explored);
  assert.ok(Math.abs(exploredStar.x - 0.5) < 1e-10);
  assert.ok(Math.abs(exploredStar.y - 0.5) < 1e-10);
  // Returning uses the unchanged home configuration, not inverse deltas.
  assert.deepEqual(projectStar(homeStar, home), homePosition);
});

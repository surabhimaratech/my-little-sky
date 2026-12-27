import test from "node:test";
import assert from "node:assert/strict";
import { objectName, objectNote, anchorFigures, anchorStatus } from "../src/profiles.js";

test("profiles use the name or HIP identifier and a safe generic note for uncataloged facts", () => {
  assert.equal(objectName({ name: "Vega", catalog_id: 91262 }), "Vega");
  assert.equal(objectName({ name: null, catalog_id: 1 }), "HIP 1");
  assert.match(objectNote({ type: "star", catalog_id: 91262 }), /Summer Triangle/);
  assert.match(objectNote({ type: "star", catalog_id: 1 }), /Hipparcos/);
  assert.match(objectNote({ type: "planet", id: "saturn" }), /ring system/);
  assert.match(objectNote({ type: "moon", id: "moon" }), /not its current phase/);
});

test("only actual anchors of a curated figure are associated, regardless of geometry", () => {
  const patterns = [
    { id: "lyra", members: [{ catalog_id: 91262, inView: false }] },
    { id: "cygnus", members: [{ catalog_id: 102098, inView: true }] },
  ];
  assert.deepEqual(anchorFigures({ type: "star", catalog_id: 91262 }, patterns), [patterns[0]]);
  assert.deepEqual(anchorFigures({ type: "star", catalog_id: 1 }, patterns), []);
  assert.deepEqual(anchorFigures({ type: "planet", catalog_id: 91262 }, patterns), []);
});

test("anchor visibility distinguishes plotting from geometric visibility", () => {
  assert.equal(anchorStatus({ altitude: -1, inView: false, magnitude: 2 }, false, 4.5), "Below horizon");
  assert.equal(anchorStatus({ altitude: 1, inView: false, magnitude: 2 }, false, 4.5), "Outside window");
  assert.equal(anchorStatus({ altitude: 1, inView: true, magnitude: 4.5 }, true, 4.5), "Plotted");
  assert.equal(anchorStatus({ altitude: 1, inView: true, magnitude: 5 }, false, 4.5), "In window · fainter than limit");
  assert.equal(anchorStatus({ altitude: 1, inView: true, magnitude: 4.5 }, false, 4.5), "In window · not plotted");
});

import assert from "node:assert/strict";
import test from "node:test";
import { importMain } from "./support/source.js";

const { defaultSpot, fitCardLayout, followResize, groupOf, resizeRect, snapMove } = await importMain("snap.js");
const primary = { x: 0, y: 0, width: 1920, height: 1080 };
const size = { width: 320, height: 380 };

test("a card on the lower monitor does not occupy a column on the primary monitor", () => {
  const lowerMonitorCard = { x: 1580, y: 1100, width: 320, height: 380 };
  assert.deepEqual(defaultSpot(size, [lowerMonitorCard], primary), { x: 1580, y: 20, ...size });
});

test("a card on the upper monitor cannot pull a new card above its target work area", () => {
  const upperMonitorCard = { x: 1580, y: -400, width: 320, height: 380 };
  assert.deepEqual(defaultSpot(size, [upperMonitorCard], primary), { x: 1580, y: 20, ...size });
});

test("display-local placement also works when the target work area has negative coordinates", () => {
  const target = { x: -1920, y: -1080, width: 1920, height: 1080 };
  const cardOnAnotherMonitor = { x: -340, y: 20, width: 320, height: 380 };
  assert.deepEqual(defaultSpot(size, [cardOnAnotherMonitor], target), { x: -340, y: -1060, ...size });
});

test("cards in the target work area still stack with the existing gap", () => {
  const first = { x: 1580, y: 20, ...size };
  const next = { width: 320, height: 132 };
  assert.deepEqual(defaultSpot(next, [first], primary), { x: 1580, y: 406, ...next });
});

test("a full column in the target work area still moves the new card into the next column", () => {
  const tall = { x: 1580, y: 20, width: 320, height: 1020 };
  assert.deepEqual(defaultSpot(size, [tall], primary), { x: 1254, y: 20, ...size });
});

test("a card spanning into the target display still occupies its visible part of the column", () => {
  const spanning = { x: 1580, y: -200, width: 320, height: 400 };
  assert.deepEqual(defaultSpot(size, [spanning], primary), { x: 1580, y: 206, ...size });
});

test("display recovery searches beyond a blocked right column before allowing overlap", () => {
  const area = { x: 0, y: 0, width: 1000, height: 400 };
  const occupied = { x: 600, y: 100, width: 400, height: 100 };
  const clipped = { x: 950, y: 0, width: 400, height: 400 };
  const fitted = fitCardLayout(new Map([["occupied", occupied], ["clipped", clipped]]), [area], area);
  assert.deepEqual(fitted.get("occupied"), occupied);
  assert.deepEqual(fitted.get("clipped"), { ...clipped, x: 200 });
});

test("display recovery searches for clear space for an entire stack", () => {
  const area = { x: 0, y: 0, width: 1000, height: 500 };
  const occupied = { x: 650, y: 0, width: 350, height: 500 };
  const focus = { x: 900, y: 15, width: 200, height: 150 };
  const today = { x: 900, y: 171, width: 200, height: 180 };
  const fitted = fitCardLayout(new Map([["occupied", occupied], ["focus", focus], ["today", today]]), [area], area);
  assert.deepEqual(fitted.get("occupied"), occupied);
  assert.deepEqual(fitted.get("focus"), { ...focus, x: 450 });
  assert.deepEqual(fitted.get("today"), { ...today, x: 450 });
});

test("display recovery keeps a card fully visible across two adjacent work areas", () => {
  const left = { x: -1920, y: 0, width: 1920, height: 1080 };
  const spanning = { x: -120, y: 60, width: 290, height: 160 };
  const fitted = fitCardLayout(new Map([["spanning", spanning]]), [left, primary], primary);
  assert.deepEqual(fitted.get("spanning"), spanning);
});

test("display recovery preserves the dimensions and reachable header of an oversized card", () => {
  const area = { x: -1000, y: 60, width: 1000, height: 500 };
  const oversized = { x: 1980, y: 200, width: 1100, height: 800 };
  const fitted = fitCardLayout(new Map([["oversized", oversized]]), [area], area);
  assert.deepEqual(fitted.get("oversized"), { ...oversized, x: area.x, y: area.y });
});

test("display recovery moves a scaled stack together when only its first card has a blocked position", () => {
  const area = { x: 0, y: 0, width: 1000, height: 380 };
  const occupied = { x: 650, y: 0, width: 350, height: 140 };
  const focus = { x: 900, y: 15, width: 200, height: 150 };
  const today = { x: 900, y: 177, width: 200, height: 180 };
  const fitted = fitCardLayout(new Map([["occupied", occupied], ["focus", focus], ["today", today]]), [area], area, 2);
  assert.deepEqual(fitted.get("occupied"), occupied);
  assert.deepEqual(fitted.get("focus"), { ...focus, x: 450 });
  assert.deepEqual(fitted.get("today"), { ...today, x: 450 });
});

test("projected rounding keeps linked card drag and resize geometries connected", () => {
  // A 9 DIP gap becomes 4.5 DIP at half scale, then 5 DIP after rounding the two positions.
  const focus = { x: 60, y: 2, width: 160, height: 60 };
  const today = { x: 60, y: 67, width: 160, height: 160 };
  const rects = new Map([["focus", focus], ["today", today]]);
  assert.deepEqual([...groupOf(rects, "focus", 0.5)], ["focus", "today"]);
  assert.deepEqual(
    [...followResize(rects, "focus", focus, { ...focus, height: 80 }, 0.5)],
    [["today", { dx: 0, dy: 20 }]],
  );
});

test("moving and resizing use the projected snap distance and gap", () => {
  const left = { x: 0, y: 0, width: 100, height: 100 };
  const right = { x: 135, y: 0, width: 90, height: 80 };
  assert.deepEqual(snapMove(right, [left], [], 2), { dx: -23, dy: 0 });
  const others = [{ ...right, x: 150 }];
  const min = { width: 50, height: 50 };
  assert.deepEqual(resizeRect(left, "e", 20, 0, min, { others, zoom: 2 }), { ...left, width: 138 });
});

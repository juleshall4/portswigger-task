import assert from "node:assert/strict";
import { getNextZoom } from "./zoom";

assert.ok(getNextZoom(1, -10) > 1);
assert.ok(getNextZoom(1, 10) < 1);
assert.equal(getNextZoom(2.5, -100), 2.5);
assert.equal(getNextZoom(0.6, 100), 0.6);

import { test } from "bun:test";
import assert from "node:assert/strict";
import { getSidebarWidth, MIN_SIDEBAR_WIDTH } from "./sidebar-width";

test("sidebar width", () => {
	assert.equal(getSidebarWidth(100, 1200), MIN_SIDEBAR_WIDTH);
	assert.equal(getSidebarWidth(400, 1200), 400);
	assert.equal(getSidebarWidth(900, 1200), 512);
});

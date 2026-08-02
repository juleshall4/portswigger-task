import { test } from "bun:test";
import assert from "node:assert/strict";
import { createTextSegments } from "./text-segments";

test("text segment extraction", () => {
	const segments = createTextSegments(
		1,
		[
			{
				height: 10,
				str: "Confidential",
				transform: [1, 0, 0, 10, 20, 30],
				width: 50,
			},
			{ str: "   ", transform: [1, 0, 0, 10, 20, 30], width: 50 },
		],
		{
			height: 100,
			transform: [1, 0, 0, -1, 0, 100],
			width: 100,
		}
	);

	assert.deepEqual(segments, [
		{
			id: "p1-s0",
			page: 1,
			rect: { height: 0.1, left: 0.2, top: 0.6, width: 0.5 },
			text: "Confidential",
		},
	]);
});

import assert from "node:assert/strict";
import {
	createAnalysisChunks,
	normalizeFinalAnalysis,
	validateChunkClassifications,
} from "./analyze-contract";

const input = {
	documentName: "sample.pdf",
	pages: [
		{
			pageNumber: 1,
			segments: [
				{ id: "p1-s1", text: "boilerplate".repeat(700) },
				{ id: "p1-s2", text: "review this term" },
			],
		},
		{
			pageNumber: 2,
			segments: [{ id: "p2-s1", text: "another clause".repeat(700) }],
		},
	],
};

const chunks = createAnalysisChunks(input);
const chunkIds = chunks.flatMap((chunk) => chunk.segments.map(({ id }) => id));
assert.equal(chunks.length, 2);
assert.deepEqual(
	chunks.map(({ index, total }) => [index, total]),
	[
		[1, 2],
		[2, 2],
	]
);
assert.deepEqual(chunkIds, ["p1-s1", "p1-s2", "p2-s1"]);
assert.equal(new Set(chunkIds).size, 3);

const classification = validateChunkClassifications(
	{
		classifications: [
			{ category: "ignore", reason: "", segmentIds: ["p1-s1"] },
			{ category: "look", reason: "specific term", segmentIds: ["p1-s2"] },
		],
	},
	chunks[0]
);
assert.deepEqual(
	classification.flatMap(({ segmentIds }) => segmentIds),
	["p1-s1", "p1-s2"]
);
assert.deepEqual(
	validateChunkClassifications(
		{
			classifications: [
				{ category: "ignore", reason: "", segmentIds: ["p2-s1"] },
			],
		},
		chunks[1]
	).flatMap(({ segmentIds }) => segmentIds),
	["p2-s1"]
);
assert.throws(() =>
	validateChunkClassifications(
		{
			classifications: [
				{ category: "ignore", reason: "", segmentIds: ["p1-s1"] },
			],
		},
		chunks[0]
	)
);

const analysis = normalizeFinalAnalysis(
	{
		decisions: [
			{
				candidateIds: ["candidate-1"],
				decision: "retain",
				reason: "The segment states a specific contractual term.",
			},
			{
				candidateIds: ["candidate-2"],
				decision: "discard",
				reason: "The segment is ordinary boilerplate.",
			},
		],
		findings: [
			{
				candidateIds: ["candidate-1"],
				category: "look",
				segmentIds: ["p1-s2"],
				summary: "The term applies to this agreement.",
				title: "Specific term",
			},
		],
	},
	input,
	new Map([
		["candidate-1", ["p1-s2"]],
		["candidate-2", ["p1-s1", "p2-s1"]],
	])
);
assert.deepEqual(analysis.findings[0]?.segmentIds, ["p1-s2"]);
assert.deepEqual(analysis.findings[1]?.segmentIds, ["p1-s1", "p2-s1"]);
assert.deepEqual(
	analysis.findings.flatMap(({ segmentIds }) => segmentIds).sort(),
	["p1-s1", "p1-s2", "p2-s1"]
);

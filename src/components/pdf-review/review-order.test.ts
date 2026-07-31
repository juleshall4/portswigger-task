import assert from "node:assert/strict";
import type { ContractFinding } from "./types";
import { sortFindings } from "./use-review-progress";

const finding = (
	id: string,
	category: ContractFinding["category"],
	segmentIds: string[]
): ContractFinding => ({ category, id, quote: "", segmentIds, title: id });

assert.deepEqual(
	sortFindings([
		finding("missing", "look", []),
		finding("later", "look", ["p2-s1"]),
		finding("boilerplate", "ignore", ["p1-s1"]),
		finding("earlier", "look", ["p1-s8"]),
	]).map(({ id }) => id),
	["earlier", "later", "missing"]
);

import assert from "node:assert/strict";
import { movePdf } from "./types";

const pdfs = [
	{
		addedOn: "31 Jul",
		id: "one",
		name: "One.pdf",
		status: "active" as const,
		unread: true,
		url: "one",
	},
	{
		addedOn: "31 Jul",
		id: "two",
		name: "Two.pdf",
		status: "active" as const,
		unread: true,
		url: "two",
	},
];

assert.deepEqual(
	movePdf(pdfs, "one", "completed").map((pdf) => pdf.status),
	["completed", "active"]
);

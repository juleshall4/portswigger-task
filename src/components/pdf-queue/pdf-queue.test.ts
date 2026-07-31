import assert from "node:assert/strict";
import { movePdf, renamePdf } from "./types";

const pdfs = [
	{
		addedOn: "31 Jul",
		contentHash: "one",
		file: new Blob(),
		id: "one",
		name: "One.pdf",
		status: "active" as const,
		unread: true,
		url: "one",
	},
	{
		addedOn: "31 Jul",
		contentHash: "two",
		file: new Blob(),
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
assert.equal(renamePdf(pdfs, "one", " Renamed.pdf ")[0]?.name, "Renamed.pdf");
assert.equal(renamePdf(pdfs, "one", "   "), pdfs);

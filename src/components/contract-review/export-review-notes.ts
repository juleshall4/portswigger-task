import { createMarkdownPdf } from "./markdown-pdf";
import type { ContractFinding, ContractPage } from "./types";
import { sortFindings } from "./use-review-progress";

const fileExtensionPattern = /\.[^.]+$/;

export interface ReviewNotesExportInput {
	documentName: string;
	findings: ContractFinding[];
	notes?: Readonly<Record<string, string>>;
	pages: ContractPage[];
}

interface ReviewNoteEntry {
	note: string;
	number: number;
	pageLabel: string;
	quote: string;
	summary: string;
	title: string;
}

function compactText(value: string) {
	return value.replace(/\s+/g, " ").trim();
}

function shortenText(value: string, maximum: number) {
	const text = compactText(value);
	return text.length > maximum
		? `${text.slice(0, maximum - 3).trim()}...`
		: text;
}

function getPageLabel(
	finding: ContractFinding,
	pageBySegmentId: ReadonlyMap<string, number>
) {
	const pageNumbers = [
		...new Set(
			finding.segmentIds
				.map((id) => pageBySegmentId.get(id))
				.filter((page): page is number => page !== undefined)
		),
	].sort((left, right) => left - right);
	if (!pageNumbers.length) {
		return "Page unavailable";
	}
	return `${pageNumbers.length === 1 ? "Page" : "Pages"} ${pageNumbers.join(", ")}`;
}

export function getReviewNoteEntries(
	findings: ContractFinding[],
	pages: ContractPage[],
	notes: Readonly<Record<string, string>> = {}
) {
	const pageBySegmentId = new Map(
		pages.flatMap((page) =>
			page.segments.map((segment) => [segment.id, page.pageNumber] as const)
		)
	);

	return sortFindings([...findings]).map((finding, index) => ({
		note: compactText(notes[finding.id] ?? ""),
		number: index + 1,
		pageLabel: getPageLabel(finding, pageBySegmentId),
		quote: shortenText(finding.quote, 180),
		summary: compactText(finding.summary),
		title: compactText(finding.title),
	}));
}

function createMarkdown(documentName: string, entries: ReviewNoteEntry[]) {
	const lines = [
		"# AI Review Notes",
		"",
		`**Document:** ${compactText(documentName)}`,
		"",
		`**Findings:** ${entries.length}`,
		"",
		"These are review prompts produced by the analysis. The final legal judgement remains with the human reviewer.",
	];

	for (const entry of entries) {
		lines.push(
			"",
			`## ${entry.number}. ${entry.title || "Untitled finding"}`,
			"",
			`**${entry.pageLabel}**`,
			"",
			`**Summary:** ${entry.summary || "No summary recorded."}`,
			"",
			"**Source quote:**",
			`> ${entry.quote || "Unavailable"}`
		);
		if (entry.note) {
			lines.push("", "**Human note:**", `> ${entry.note}`);
		}
	}

	return `${lines.join("\n")}\n`;
}

function getSafeFileName(documentName: string) {
	const baseName = documentName.replace(fileExtensionPattern, "");
	const safeName = baseName
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return `${safeName || "contract"}-ai-review-notes.pdf`;
}

export async function createReviewNotesPdf({
	documentName,
	findings,
	notes,
	pages,
}: ReviewNotesExportInput) {
	const entries = getReviewNoteEntries(findings, pages, notes);
	if (!entries.length) {
		throw new Error("There are no review findings to export.");
	}

	return {
		bytes: await createMarkdownPdf(createMarkdown(documentName, entries)),
		fileName: getSafeFileName(documentName),
	};
}

export async function exportReviewNotes(input: ReviewNotesExportInput) {
	const { bytes, fileName } = await createReviewNotesPdf(input);
	const blob = new Blob([bytes.slice().buffer as ArrayBuffer], {
		type: "application/pdf",
	});
	const url = URL.createObjectURL(blob);
	const link = globalThis.document.createElement("a");
	link.href = url;
	link.download = fileName;
	globalThis.document.body.append(link);
	link.click();
	link.remove();
	globalThis.setTimeout(() => URL.revokeObjectURL(url), 0);
}

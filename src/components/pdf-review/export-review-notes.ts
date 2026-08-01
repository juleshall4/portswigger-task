import type { Color, PDFFont, PDFPage } from "pdf-lib";
import type { ContractFinding, ContractPage } from "./types";
import { sortFindings } from "./use-review-progress";

const pageWidth = 842;
const pageHeight = 595;
const margin = 36;
const columnGap = 18;
const headerHeight = 58;
const footerHeight = 20;
const bodyTop = pageHeight - margin - headerHeight;
const bodyBottom = margin + footerHeight;
const columnWidth = (pageWidth - margin * 2 - columnGap) / 2;
const fileExtensionPattern = /\.[^.]+$/;
type PdfRgb = (red: number, green: number, blue: number) => Color;

export interface ReviewNotesExportInput {
	documentName: string;
	findings: ContractFinding[];
	pages: ContractPage[];
}

interface ReviewNoteEntry {
	number: number;
	pageLabel: string;
	quote: string;
	summary: string;
	title: string;
}

function toPdfText(value: string) {
	return value
		.replace(/[“”]/g, '"')
		.replace(/[‘’]/g, "'")
		.replace(/[–—]/g, "-")
		.replace(/…/g, "...")
		.replace(/[^\x20-\x7E]/g, "?");
}

function compactText(value: string) {
	return toPdfText(value).replace(/\s+/g, " ").trim();
}

function shortenText(value: string, maximum: number) {
	const text = compactText(value);
	return text.length > maximum
		? `${text.slice(0, maximum - 3).trim()}...`
		: text;
}

function fitSingleLine(
	value: string,
	font: PDFFont,
	fontSize: number,
	maximumWidth: number
) {
	let text = compactText(value);
	while (
		text.length > 12 &&
		font.widthOfTextAtSize(text, fontSize) > maximumWidth
	) {
		text = `${text.slice(0, -4).trim()}...`;
	}
	return text;
}

function wrapText(
	text: string,
	font: PDFFont,
	fontSize: number,
	maximumWidth: number
) {
	const words = compactText(text).split(" ").filter(Boolean);
	const lines: string[] = [];
	let line = "";

	for (const word of words) {
		const next = line ? `${line} ${word}` : word;
		if (font.widthOfTextAtSize(next, fontSize) <= maximumWidth) {
			line = next;
			continue;
		}
		if (line) {
			lines.push(line);
		}
		line = word;
	}
	if (line) {
		lines.push(line);
	}
	return lines.length ? lines : [""];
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
	pages: ContractPage[]
): ReviewNoteEntry[] {
	const pageBySegmentId = new Map(
		pages.flatMap((page) =>
			page.segments.map((segment) => [segment.id, page.pageNumber] as const)
		)
	);

	return sortFindings([...findings]).map((finding, index) => ({
		number: index + 1,
		pageLabel: getPageLabel(finding, pageBySegmentId),
		quote: shortenText(finding.quote, 180),
		summary: compactText(finding.summary),
		title: compactText(finding.title),
	}));
}

function drawHeader(
	page: PDFPage,
	boldFont: PDFFont,
	regularFont: PDFFont,
	documentName: string,
	continued: boolean,
	rgb: PdfRgb
) {
	page.drawText(continued ? "AI review notes - continued" : "AI review notes", {
		color: rgb(0.12, 0.15, 0.2),
		font: boldFont,
		size: 18,
		x: margin,
		y: pageHeight - margin - 18,
	});
	page.drawText(
		fitSingleLine(documentName, regularFont, 8.5, pageWidth - margin * 2),
		{
			color: rgb(0.35, 0.39, 0.46),
			font: regularFont,
			size: 8.5,
			x: margin,
			y: pageHeight - margin - 34,
		}
	);
	page.drawLine({
		color: rgb(0.82, 0.84, 0.88),
		end: { x: pageWidth - margin, y: pageHeight - margin - 44 },
		start: { x: margin, y: pageHeight - margin - 44 },
		thickness: 0.8,
	});
}

interface EntryLayout {
	height: number;
	quoteLines: string[];
	summaryLines: string[];
}

function getEntryLayout(
	entry: ReviewNoteEntry,
	regularFont: PDFFont,
	italicFont: PDFFont
): EntryLayout {
	const contentWidth = columnWidth - 22;
	const summaryLines = wrapText(entry.summary, regularFont, 8.5, contentWidth);
	const quoteLines = wrapText(
		`Source: ${entry.quote || "Unavailable"}`,
		italicFont,
		7.5,
		contentWidth
	);
	const lineGap = 10;
	return {
		height: lineGap + summaryLines.length * lineGap + quoteLines.length * 9 + 8,
		quoteLines,
		summaryLines,
	};
}

function drawEntry(
	page: PDFPage,
	entry: ReviewNoteEntry,
	x: number,
	y: number,
	regularFont: PDFFont,
	boldFont: PDFFont,
	italicFont: PDFFont,
	layout: EntryLayout,
	rgb: PdfRgb
) {
	const contentX = x + 22;
	const contentWidth = columnWidth - 22;
	const titleSize = 9;
	const summarySize = 8.5;
	const quoteSize = 7.5;
	const lineGap = 10;
	const title = fitSingleLine(
		entry.title || "Untitled finding",
		boldFont,
		titleSize,
		contentWidth - 65
	);

	page.drawCircle({
		color: rgb(0.04, 0.55, 0.9),
		size: 8,
		x: x + 8,
		y: y - 6,
	});
	page.drawText(String(entry.number), {
		color: rgb(1, 1, 1),
		font: boldFont,
		size: 7,
		x: x + (entry.number > 9 ? 3.5 : 5.5),
		y: y - 8.5,
	});
	page.drawText(title, {
		color: rgb(0.12, 0.15, 0.2),
		font: boldFont,
		size: titleSize,
		x: contentX,
		y: y - 9,
	});
	page.drawText(entry.pageLabel, {
		color: rgb(0.4, 0.44, 0.5),
		font: regularFont,
		size: 7.5,
		x: x + columnWidth - regularFont.widthOfTextAtSize(entry.pageLabel, 7.5),
		y: y - 9,
	});

	let nextY = y - 20;
	for (const line of layout.summaryLines) {
		page.drawText(line, {
			color: rgb(0.22, 0.25, 0.3),
			font: regularFont,
			size: summarySize,
			x: contentX,
			y: nextY,
		});
		nextY -= lineGap;
	}
	for (const line of layout.quoteLines) {
		page.drawText(line, {
			color: rgb(0.45, 0.48, 0.54),
			font: italicFont,
			size: quoteSize,
			x: contentX,
			y: nextY - 1,
		});
		nextY -= 9;
	}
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
	pages,
}: ReviewNotesExportInput) {
	const entries = getReviewNoteEntries(findings, pages);
	if (!entries.length) {
		throw new Error("There are no review findings to export.");
	}

	const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
	const document = await PDFDocument.create();
	const regularFont = await document.embedFont(StandardFonts.Helvetica);
	const boldFont = await document.embedFont(StandardFonts.HelveticaBold);
	const italicFont = await document.embedFont(StandardFonts.HelveticaOblique);
	const outputPages: PDFPage[] = [];
	const addPage = () => {
		const page = document.addPage([pageWidth, pageHeight]);
		drawHeader(
			page,
			boldFont,
			regularFont,
			documentName,
			outputPages.length > 0,
			rgb
		);
		outputPages.push(page);
		return page;
	};

	let page = addPage();
	let column = 0;
	let cursorY = bodyTop;
	for (const entry of entries) {
		const layout = getEntryLayout(entry, regularFont, italicFont);
		if (cursorY - layout.height < bodyBottom) {
			if (column === 0) {
				column = 1;
				cursorY = bodyTop;
			} else {
				page = addPage();
				column = 0;
				cursorY = bodyTop;
			}
		}
		drawEntry(
			page,
			entry,
			margin + column * (columnWidth + columnGap),
			cursorY,
			regularFont,
			boldFont,
			italicFont,
			layout,
			rgb
		);
		cursorY -= layout.height;
	}

	outputPages.forEach((outputPage, index) => {
		const footer = `${entries.length} finding${entries.length === 1 ? "" : "s"} - ${index + 1} / ${outputPages.length}`;
		outputPage.drawText(footer, {
			color: rgb(0.45, 0.48, 0.54),
			font: regularFont,
			size: 7.5,
			x: margin,
			y: margin,
		});
	});

	return {
		bytes: await document.save(),
		fileName: getSafeFileName(documentName),
	};
}

export async function exportReviewNotes(input: ReviewNotesExportInput) {
	const { bytes, fileName } = await createReviewNotesPdf(input);
	const blob = new Blob([bytes], { type: "application/pdf" });
	const url = URL.createObjectURL(blob);
	const link = globalThis.document.createElement("a");
	link.href = url;
	link.download = fileName;
	globalThis.document.body.append(link);
	link.click();
	link.remove();
	globalThis.setTimeout(() => URL.revokeObjectURL(url), 0);
}

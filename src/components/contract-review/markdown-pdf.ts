import type { Color, PDFFont, PDFPage } from "pdf-lib";

const pageWidth = 595;
const pageHeight = 842;
const margin = 44;
const footerHeight = 24;
const bodyBottom = margin + footerHeight;
const contentWidth = pageWidth - margin * 2;
const bulletPattern = /^[-*]\s+(.+)$/;
const headingPattern = /^(#{1,3})\s+(.+)$/;
const inlinePattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
const quotePattern = /^>\s?(.*)$/;
const whitespacePattern = /\s+/;

type RunKind = "bold" | "code" | "regular";

interface InlineRun {
	kind: RunKind;
	text: string;
}

interface MarkdownBlock {
	level?: number;
	text: string;
	type: "bullet" | "heading" | "paragraph" | "quote";
}

interface PdfFonts {
	bold: PDFFont;
	code: PDFFont;
	regular: PDFFont;
}

interface PdfColors {
	accent: Color;
	code: Color;
	heading: Color;
	muted: Color;
	quoteBackground: Color;
	text: Color;
}

interface PdfState {
	colors: PdfColors;
	cursorY: number;
	fonts: PdfFonts;
	page: PDFPage;
	pages: PDFPage[];
}

function toPdfText(value: string) {
	return value
		.replace(/[“”]/g, '"')
		.replace(/[‘’]/g, "'")
		.replace(/[–—]/g, "-")
		.replace(/…/g, "...")
		.replace(/[^\x20-\x7E]/g, "?");
}

function parseMarkdown(markdown: string) {
	const blocks: MarkdownBlock[] = [];
	const paragraphLines: string[] = [];
	const quoteLines: string[] = [];
	const flushParagraph = () => {
		if (paragraphLines.length) {
			blocks.push({ text: paragraphLines.join(" "), type: "paragraph" });
			paragraphLines.length = 0;
		}
	};
	const flushQuote = () => {
		if (quoteLines.length) {
			blocks.push({ text: quoteLines.join(" "), type: "quote" });
			quoteLines.length = 0;
		}
	};

	for (const rawLine of markdown.replace(/\r/g, "").split("\n")) {
		const line = rawLine.trim();
		if (!line) {
			flushParagraph();
			flushQuote();
			continue;
		}

		const heading = headingPattern.exec(line);
		if (heading) {
			flushParagraph();
			flushQuote();
			blocks.push({
				level: heading[1].length,
				text: heading[2],
				type: "heading",
			});
			continue;
		}

		const quote = quotePattern.exec(line);
		if (quote) {
			flushParagraph();
			quoteLines.push(quote[1]);
			continue;
		}

		const bullet = bulletPattern.exec(line);
		if (bullet) {
			flushParagraph();
			flushQuote();
			blocks.push({ text: bullet[1], type: "bullet" });
			continue;
		}

		flushQuote();
		paragraphLines.push(line);
	}

	flushParagraph();
	flushQuote();
	return blocks;
}

function parseInline(value: string) {
	const runs: InlineRun[] = [];
	const text = toPdfText(value);
	let cursor = 0;
	for (const match of text.matchAll(inlinePattern)) {
		const index = match.index ?? 0;
		if (index > cursor) {
			runs.push({ kind: "regular", text: text.slice(cursor, index) });
		}
		const [token] = match;
		runs.push({
			kind: token.startsWith("**") ? "bold" : "code",
			text: token.slice(
				token.startsWith("**") ? 2 : 1,
				token.startsWith("**") ? -2 : -1
			),
		});
		cursor = index + token.length;
	}
	if (cursor < text.length) {
		runs.push({ kind: "regular", text: text.slice(cursor) });
	}
	return runs;
}

function getFont(fonts: PdfFonts, kind: RunKind) {
	if (kind === "bold") {
		return fonts.bold;
	}
	if (kind === "code") {
		return fonts.code;
	}
	return fonts.regular;
}

interface LineState {
	line: InlineRun[];
	lineWidth: number;
}

function startNextLine(lines: InlineRun[][], state: LineState) {
	lines.push(state.line);
	state.line = [];
	state.lineWidth = 0;
}

function getFittingChunk(
	text: string,
	font: PDFFont,
	fontSize: number,
	maximumWidth: number
) {
	let splitAt = text.length;
	while (
		splitAt > 1 &&
		font.widthOfTextAtSize(text.slice(0, splitAt), fontSize) > maximumWidth
	) {
		splitAt -= 1;
	}
	return text.slice(0, splitAt);
}

function appendWord(
	lines: InlineRun[][],
	state: LineState,
	word: InlineRun,
	font: PDFFont,
	fontSize: number,
	maximumWidth: number,
	spaceWidth: number
) {
	let remaining = word.text;
	while (remaining) {
		const availableWidth =
			maximumWidth - (state.line.length ? state.lineWidth + spaceWidth : 0);
		if (font.widthOfTextAtSize(remaining, fontSize) <= availableWidth) {
			state.line.push({ kind: word.kind, text: remaining });
			state.lineWidth +=
				(state.line.length > 1 ? spaceWidth : 0) +
				font.widthOfTextAtSize(remaining, fontSize);
			return;
		}

		if (state.line.length) {
			startNextLine(lines, state);
			continue;
		}

		const chunk = getFittingChunk(remaining, font, fontSize, maximumWidth);
		state.line.push({ kind: word.kind, text: chunk });
		state.lineWidth = font.widthOfTextAtSize(chunk, fontSize);
		remaining = remaining.slice(chunk.length);
		if (remaining) {
			startNextLine(lines, state);
		}
	}
}

function wrapInline(
	value: string,
	fonts: PdfFonts,
	fontSize: number,
	maximumWidth: number
) {
	const words = parseInline(value).flatMap((run) =>
		run.text
			.split(whitespacePattern)
			.filter(Boolean)
			.map((text) => ({ kind: run.kind, text }))
	);
	const lines: InlineRun[][] = [];
	const state: LineState = { line: [], lineWidth: 0 };
	const spaceWidth = fonts.regular.widthOfTextAtSize(" ", fontSize);
	for (const word of words) {
		appendWord(
			lines,
			state,
			word,
			getFont(fonts, word.kind),
			fontSize,
			maximumWidth,
			spaceWidth
		);
	}
	if (state.line.length) {
		lines.push(state.line);
	}
	return lines.length ? lines : [[]];
}

function drawInlineLine(
	page: PDFPage,
	line: InlineRun[],
	x: number,
	y: number,
	fontSize: number,
	fonts: PdfFonts,
	colors: PdfColors
) {
	let cursorX = x;
	const spaceWidth = fonts.regular.widthOfTextAtSize(" ", fontSize);
	for (const [index, run] of line.entries()) {
		const font = getFont(fonts, run.kind);
		page.drawText(run.text, {
			color: run.kind === "code" ? colors.code : colors.text,
			font,
			size: fontSize,
			x: cursorX,
			y,
		});
		cursorX += font.widthOfTextAtSize(run.text, fontSize);
		if (index < line.length - 1) {
			cursorX += spaceWidth;
		}
	}
}

function addPage(
	document: { addPage: (size: [number, number]) => PDFPage },
	fonts: PdfFonts,
	colors: PdfColors,
	pages: PDFPage[]
) {
	const page = document.addPage([pageWidth, pageHeight]);
	pages.push(page);
	return { colors, cursorY: pageHeight - margin, fonts, page, pages };
}

function ensureSpace(
	state: PdfState,
	height: number,
	document: { addPage: (size: [number, number]) => PDFPage },
	minimumAfter = 0
) {
	if (
		state.cursorY - height - minimumAfter >= bodyBottom ||
		state.cursorY === pageHeight - margin
	) {
		return state;
	}
	return addPage(document, state.fonts, state.colors, state.pages);
}

interface HeadingStyle {
	fontSize: number;
	lineHeight: number;
	spacing: number;
	textColor: Color;
}

function getHeadingStyle(level: number, colors: PdfColors): HeadingStyle {
	if (level === 1) {
		return {
			fontSize: 22,
			lineHeight: 27,
			spacing: 16,
			textColor: colors.text,
		};
	}
	if (level === 2) {
		return {
			fontSize: 14,
			lineHeight: 19,
			spacing: 12,
			textColor: colors.text,
		};
	}
	return {
		fontSize: 11,
		lineHeight: 16,
		spacing: 12,
		textColor: colors.heading,
	};
}

function drawHeadingBlock(
	state: PdfState,
	block: MarkdownBlock,
	document: { addPage: (size: [number, number]) => PDFPage }
) {
	const { colors, fonts } = state;
	const level = block.level ?? 2;
	const style = getHeadingStyle(level, colors);
	const lines = wrapInline(
		block.text,
		fonts,
		style.fontSize,
		contentWidth - 12
	);
	const blockHeight = lines.length * style.lineHeight + style.spacing;
	let minimumAfter = 45;
	if (level === 1) {
		minimumAfter = 0;
	} else if (level === 2) {
		minimumAfter = 100;
	}
	const nextState = ensureSpace(state, blockHeight, document, minimumAfter);
	const headingPage = nextState.page;
	const headingY = nextState.cursorY;
	if (level === 1) {
		headingPage.drawRectangle({
			color: colors.accent,
			height: blockHeight - 8,
			width: 4,
			x: margin - 12,
			y: headingY - blockHeight + 8,
		});
	}
	for (const [index, line] of lines.entries()) {
		drawInlineLine(
			headingPage,
			line,
			margin,
			headingY - style.fontSize - index * style.lineHeight,
			style.fontSize,
			fonts,
			{ ...colors, text: style.textColor }
		);
	}
	nextState.cursorY -= blockHeight;
	if (level === 2) {
		headingPage.drawLine({
			color: colors.muted,
			end: { x: pageWidth - margin, y: nextState.cursorY + 5 },
			start: { x: margin, y: nextState.cursorY + 5 },
			thickness: 0.5,
		});
	}
	return nextState;
}

function drawTextBlock(
	state: PdfState,
	block: MarkdownBlock,
	document: { addPage: (size: [number, number]) => PDFPage }
) {
	const { colors, fonts } = state;
	const isBullet = block.type === "bullet";
	const isQuote = block.type === "quote";
	let fontSize = 9.5;
	let lineHeight = 14;
	let indent = 0;
	if (isQuote) {
		fontSize = 8.5;
		lineHeight = 13;
		indent = 16;
	} else if (isBullet) {
		lineHeight = 13.5;
		indent = 16;
	}
	const lines = wrapInline(
		block.text,
		fonts,
		fontSize,
		contentWidth - indent - (isQuote ? 8 : 0)
	);
	const blockHeight = lines.length * lineHeight + (isQuote ? 10 : 8);
	const nextState = ensureSpace(state, blockHeight, document);
	const blockPage = nextState.page;
	const blockY = nextState.cursorY;

	if (isQuote) {
		blockPage.drawRectangle({
			color: colors.quoteBackground,
			height: blockHeight - 4,
			width: contentWidth,
			x: margin,
			y: blockY - blockHeight + 4,
		});
		blockPage.drawRectangle({
			color: colors.accent,
			height: blockHeight - 4,
			width: 3,
			x: margin,
			y: blockY - blockHeight + 4,
		});
	}

	lines.forEach((line, index) => {
		const textX = margin + indent;
		const textY = blockY - fontSize - index * lineHeight;
		if (isBullet && index === 0) {
			blockPage.drawCircle({
				color: colors.accent,
				size: 2,
				x: margin + 4,
				y: textY + 3,
			});
		}
		drawInlineLine(blockPage, line, textX, textY, fontSize, fonts, {
			...colors,
			text: isQuote ? colors.muted : colors.text,
		});
	});
	nextState.cursorY -= blockHeight;
	return nextState;
}

function drawBlock(
	state: PdfState,
	block: MarkdownBlock,
	document: { addPage: (size: [number, number]) => PDFPage }
) {
	return block.type === "heading"
		? drawHeadingBlock(state, block, document)
		: drawTextBlock(state, block, document);
}

export async function createMarkdownPdf(markdown: string) {
	const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
	const document = await PDFDocument.create();
	const fonts = {
		bold: await document.embedFont(StandardFonts.HelveticaBold),
		code: await document.embedFont(StandardFonts.Courier),
		regular: await document.embedFont(StandardFonts.Helvetica),
	};
	const colors = {
		accent: rgb(0.04, 0.55, 0.9),
		code: rgb(0.2, 0.35, 0.5),
		heading: rgb(0.04, 0.38, 0.65),
		muted: rgb(0.35, 0.39, 0.46),
		quoteBackground: rgb(0.95, 0.97, 0.99),
		text: rgb(0.12, 0.15, 0.2),
	} satisfies PdfColors;
	const pages: PDFPage[] = [];
	let state = addPage(document, fonts, colors, pages);

	for (const block of parseMarkdown(markdown)) {
		state = drawBlock(state, block, document);
	}

	pages.forEach((page, index) => {
		page.drawLine({
			color: colors.muted,
			end: { x: pageWidth - margin, y: margin + 14 },
			start: { x: margin, y: margin + 14 },
			thickness: 0.5,
		});
		page.drawText("PortSwigger contract review", {
			color: colors.muted,
			font: fonts.regular,
			size: 7.5,
			x: margin,
			y: margin,
		});
		const pageLabel = `Page ${index + 1} of ${pages.length}`;
		page.drawText(pageLabel, {
			color: colors.muted,
			font: fonts.regular,
			size: 7.5,
			x: pageWidth - margin - fonts.regular.widthOfTextAtSize(pageLabel, 7.5),
			y: margin,
		});
	});

	return document.save();
}

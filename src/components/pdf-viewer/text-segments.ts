import type { TextSegment } from "../contract-review/types";

interface PdfTextItem {
	height?: number;
	str?: string;
	transform?: number[];
	width?: number;
}

interface PdfViewport {
	height: number;
	transform: number[];
	width: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

function transformPoint(x: number, y: number, transform: number[]) {
	return [
		x * (transform[0] ?? 1) + y * (transform[2] ?? 0) + (transform[4] ?? 0),
		x * (transform[1] ?? 0) + y * (transform[3] ?? 1) + (transform[5] ?? 0),
	];
}

export function createTextSegments(
	page: number,
	items: PdfTextItem[],
	viewport: PdfViewport
): TextSegment[] {
	return items.flatMap((item, index) => {
		const { transform } = item;
		const text = item.str?.trim();

		if (!(text && transform?.length === 6)) {
			return [];
		}

		const x = transform[4] ?? 0;
		const y = transform[5] ?? 0;
		const width = Math.max(item.width ?? 0, 1);
		const height = Math.max(
			item.height ?? Math.hypot(transform[2] ?? 0, transform[3] ?? 0),
			1
		);
		const corners = [
			transformPoint(x, y, viewport.transform),
			transformPoint(x + width, y, viewport.transform),
			transformPoint(x, y + height, viewport.transform),
			transformPoint(x + width, y + height, viewport.transform),
		];
		const xs = corners.map(([cornerX = 0]) => cornerX);
		const ys = corners.map(([, cornerY = 0]) => cornerY);
		const left = clamp(Math.min(...xs) / viewport.width);
		const top = clamp(Math.min(...ys) / viewport.height);

		return [
			{
				id: `p${page}-s${index}`,
				page,
				rect: {
					height: clamp((Math.max(...ys) - Math.min(...ys)) / viewport.height),
					left,
					top,
					width: clamp((Math.max(...xs) - Math.min(...xs)) / viewport.width),
				},
				text,
			},
		];
	});
}

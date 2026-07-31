import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import type { ContractFinding, TextSegment } from "../pdf-review/types";

interface PdfPageProps {
	document: PDFDocumentProxy;
	findings: ContractFinding[];
	pageNumber: number;
	segments: TextSegment[];
}

const highlightClass = {
	attention: "bg-amber-300/35 ring-amber-400/40",
	boilerplate: "bg-slate-300/70 ring-slate-400/15",
	commercial: "bg-violet-300/30 ring-violet-400/35",
	common_variation: "bg-sky-300/30 ring-sky-400/35",
} as const;

export function PdfPage({
	document,
	findings,
	pageNumber,
	segments,
}: PdfPageProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [failed, setFailed] = useState(false);
	const segmentsById = new Map(
		segments.map((segment) => [segment.id, segment])
	);
	const highlights = findings
		.map((finding) => ({
			finding,
			segments: finding.segmentIds
				.map((id) => segmentsById.get(id))
				.filter((segment): segment is TextSegment => Boolean(segment)),
		}))
		.filter((highlight) => highlight.segments.length);

	useEffect(() => {
		let cancelled = false;
		let renderTask: RenderTask | null = null;

		const renderPage = async () => {
			const canvas = canvasRef.current;

			if (!canvas) {
				return;
			}

			const page = await document.getPage(pageNumber);
			const viewport = page.getViewport({ scale: 2 });

			if (cancelled) {
				return;
			}

			canvas.width = Math.floor(viewport.width);
			canvas.height = Math.floor(viewport.height);
			renderTask = page.render({ canvas, viewport });
			await renderTask.promise;
		};

		setFailed(false);
		renderPage().catch((error: unknown) => {
			if (
				!(
					cancelled ||
					(error instanceof Error &&
						error.name === "RenderingCancelledException")
				)
			) {
				setFailed(true);
			}
		});

		return () => {
			cancelled = true;
			renderTask?.cancel();
		};
	}, [document, pageNumber]);

	if (failed) {
		return (
			<div className="flex aspect-[3/4] w-full max-w-4xl items-center justify-center bg-white/5 text-sm text-white/45">
				Page {pageNumber} could not be rendered.
			</div>
		);
	}

	return (
		<div className="relative w-full max-w-4xl bg-white shadow-xl">
			<canvas
				aria-label={`PDF page ${pageNumber}`}
				className="h-auto w-full"
				ref={canvasRef}
				role="img"
			/>
			<div aria-hidden="true" className="pointer-events-none absolute inset-0">
				{highlights.map(({ finding, segments: findingSegments }) => (
					<span className="group/highlight contents" key={finding.id}>
						{findingSegments.map((segment) => (
							<span
								className={`pointer-events-auto absolute rounded-sm opacity-100 ring-1 transition-opacity duration-150 group-hover/highlight:opacity-0 ${highlightClass[finding.category]}`}
								key={segment.id}
								style={{
									height: `${segment.rect.height * 100}%`,
									left: `${segment.rect.left * 100}%`,
									top: `${segment.rect.top * 100}%`,
									width: `${segment.rect.width * 100}%`,
								}}
							/>
						))}
					</span>
				))}
			</div>
		</div>
	);
}

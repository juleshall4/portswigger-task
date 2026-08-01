import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
	type MouseEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import type { ContractFinding, TextSegment } from "../pdf-review/types";

const highlightClass = {
	ignore: "bg-slate-300/70 ring-slate-400/15",
	look: "bg-amber-200/25 ring-amber-300/30",
	selectedLook: "bg-amber-400/35 ring-amber-500/50",
} as const;

interface PdfPageProps {
	activeFindingId: string | null;
	document: PDFDocumentProxy;
	findings: ContractFinding[];
	ignoreHighlightsHidden: boolean;
	onIgnoreHoverChange: (hidden: boolean) => void;
	onSelectFinding: (findingId: string, target?: HTMLElement) => void;
	pageNumber: number;
	segments: TextSegment[];
	showHighlights: boolean;
}

export function PdfPage({
	activeFindingId,
	document,
	findings,
	ignoreHighlightsHidden,
	onIgnoreHoverChange,
	onSelectFinding,
	pageNumber,
	segments,
	showHighlights,
}: PdfPageProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const pageRef = useRef<HTMLDivElement>(null);
	const [failed, setFailed] = useState(false);
	const [pageVisible, setPageVisible] = useState(false);
	const [pageAspectRatio, setPageAspectRatio] = useState("3 / 4");
	useEffect(() => {
		const page = pageRef.current;
		if (!page) {
			return;
		}
		if (!("IntersectionObserver" in globalThis)) {
			setPageVisible(true);
			return;
		}

		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry?.isIntersecting) {
					setPageVisible(true);
				}
			},
			{ rootMargin: "800px 0px" }
		);
		observer.observe(page);
		return () => observer.disconnect();
	}, []);
	const segmentsById = new Map(
		segments.map((segment) => [segment.id, segment])
	);
	const highlights =
		pageVisible && showHighlights
			? findings
					.map((finding) => ({
						finding,
						segments: finding.segmentIds
							.map((id) => segmentsById.get(id))
							.filter((segment): segment is TextSegment => Boolean(segment)),
					}))
					.filter((highlight) => highlight.segments.length)
			: [];
	const enterIgnore = useCallback(
		() => onIgnoreHoverChange(true),
		[onIgnoreHoverChange]
	);
	const leaveIgnore = useCallback(
		() => onIgnoreHoverChange(false),
		[onIgnoreHoverChange]
	);
	const preventSelection = useCallback(
		(event: MouseEvent<HTMLSpanElement>) => event.preventDefault(),
		[]
	);
	const selectFinding = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const { currentTarget } = event;
			const { findingId } = currentTarget.dataset;
			if (findingId) {
				onSelectFinding(findingId, currentTarget);
			}
		},
		[onSelectFinding]
	);

	useEffect(() => {
		setFailed(false);
		setPageAspectRatio("3 / 4");
		const resetCanvas = canvasRef.current;
		if (resetCanvas) {
			resetCanvas.width = 0;
			resetCanvas.height = 0;
		}
		if (!pageVisible) {
			return;
		}

		let cancelled = false;
		let renderTask: RenderTask | null = null;

		const renderPage = async () => {
			const canvas = canvasRef.current;

			if (!canvas) {
				return;
			}

			const page = await document.getPage(pageNumber);
			const viewport = page.getViewport({ scale: 2 });
			setPageAspectRatio(`${viewport.width} / ${viewport.height}`);

			if (cancelled) {
				return;
			}
			canvas.width = Math.floor(viewport.width);
			canvas.height = Math.floor(viewport.height);
			renderTask = page.render({ canvas, viewport });
			await renderTask.promise;
		};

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
	}, [document, pageNumber, pageVisible]);

	let pageContent: ReactNode = null;
	if (failed) {
		pageContent = <>Page {pageNumber} could not be rendered.</>;
	} else if (pageVisible) {
		pageContent = (
			<>
				<canvas
					aria-label={`PDF page ${pageNumber}`}
					className="size-full"
					ref={canvasRef}
					role="img"
				/>
				{showHighlights ? (
					<div className="pointer-events-none absolute inset-0 z-10">
						{highlights.map(({ finding, segments: findingSegments }) => {
							const selected = activeFindingId === finding.id;
							let lookClass = highlightClass.look;
							if (selected) {
								lookClass = highlightClass.selectedLook;
							}
							return (
								<span className="group/highlight contents" key={finding.id}>
									{findingSegments.map((segment) => {
										const style = {
											height: `${segment.rect.height * 100}%`,
											left: `${segment.rect.left * 100}%`,
											top: `${segment.rect.top * 100}%`,
											width: `${segment.rect.width * 100}%`,
										};
										if (finding.category === "ignore") {
											return (
												<span
													aria-hidden="true"
													className={`pointer-events-auto absolute rounded-sm ring-1 transition-opacity duration-150 ${ignoreHighlightsHidden ? "opacity-0" : "opacity-100 group-hover/highlight:opacity-0"} ${highlightClass.ignore}`}
													key={segment.id}
													onMouseDown={preventSelection}
													onMouseEnter={enterIgnore}
													onMouseLeave={leaveIgnore}
													style={style}
												/>
											);
										}
										return (
											<button
												aria-label={`Show details for ${finding.title}`}
												className={`pointer-events-auto absolute cursor-pointer rounded-sm ring-1 transition-colors ${lookClass}`}
												data-finding-id={finding.id}
												data-finding-interaction
												key={segment.id}
												onClick={selectFinding}
												style={style}
												type="button"
											/>
										);
									})}
								</span>
							);
						})}
					</div>
				) : null}
			</>
		);
	}

	return (
		<div
			className={`relative shrink-0 shadow-xl ${failed ? "flex items-center justify-center bg-white/5 text-sm text-white/45" : "bg-white"}`}
			ref={pageRef}
			style={{
				aspectRatio: pageAspectRatio,
				width: "42rem",
			}}
		>
			{pageContent}
		</div>
	);
}

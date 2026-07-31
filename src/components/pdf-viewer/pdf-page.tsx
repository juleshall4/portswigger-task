import { useHighlight } from "@highlighters/react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
	type MouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import type { ContractFinding, TextSegment } from "../pdf-review/types";
import { FindingNotice } from "./finding-notice";

interface PdfHighlightProps {
	finding: ContractFinding;
	ignoreHighlightsHidden: boolean;
	onIgnoreHoverChange: (hidden: boolean) => void;
	onSelectFinding: (findingId: string, target?: HTMLElement) => void;
	pageHeight: number;
	segments: TextSegment[];
	selected: boolean;
}

function PdfHighlight({
	finding,
	ignoreHighlightsHidden,
	onIgnoreHoverChange,
	onSelectFinding,
	pageHeight,
	segments,
	selected,
}: PdfHighlightProps) {
	let baseOpacity = 0.46;
	let color = "#f4d878";
	if (finding.category === "ignore") {
		baseOpacity = 0.52;
		color = "#9fa7b1";
	}
	const targetRef = useRef<HTMLElement>(null);
	const [markHost, setMarkHost] = useState<HTMLSpanElement | null>(null);
	const setTarget = useCallback((element: HTMLElement | null) => {
		targetRef.current = element;
	}, []);
	useHighlight(
		targetRef,
		{
			animation: { draw: false },
			color,
			edge: {
				cap: "flat",
				radius: 1,
				roughness: 0.08,
				waviness: 0.35,
			},
			opacity: baseOpacity,
			paper: { absorbency: 0.15 },
			snap: "none",
			tip: { overshoot: -1, overshootJitter: 0, type: "fine" },
		},
		markHost
	);
	const enterIgnore = useCallback(
		() => onIgnoreHoverChange(true),
		[onIgnoreHoverChange]
	);
	const leaveIgnore = useCallback(
		() => onIgnoreHoverChange(false),
		[onIgnoreHoverChange]
	);
	const select = useCallback(
		(event: MouseEvent<HTMLButtonElement>) =>
			onSelectFinding(finding.id, event.currentTarget),
		[finding.id, onSelectFinding]
	);
	const targetStyle = {
		fontFamily: "Inter, sans-serif",
	};
	const targetClassName =
		"pointer-events-auto absolute select-none overflow-visible whitespace-nowrap border-0 bg-transparent p-0 text-transparent outline-none";
	const preventSelection = useCallback(
		(event: MouseEvent<HTMLSpanElement>) => event.preventDefault(),
		[]
	);
	const markHostStyle = {
		filter:
			finding.category === "look" && selected
				? "saturate(3.4) brightness(0.78) contrast(1.12)"
				: "none",
		opacity: finding.category === "ignore" && ignoreHighlightsHidden ? 0 : 1,
		transition:
			finding.category === "ignore" ? "opacity 150ms ease-out" : "none",
	};

	return (
		<>
			<span className="contents" ref={setTarget}>
				{segments.map((segment) => {
					const textSize = Math.max(1, segment.rect.height * pageHeight);
					const style = {
						...targetStyle,
						fontSize: `${textSize}px`,
						height: `${segment.rect.height * 100}%`,
						left: `${segment.rect.left * 100}%`,
						lineHeight: `${textSize}px`,
						top: `${segment.rect.top * 100}%`,
						transform: `translateY(${textSize * 0.19}px) scaleX(0.94) scaleY(0.54)`,
						transformOrigin: "top left",
						width: `${segment.rect.width * 100}%`,
					};
					if (finding.category === "ignore") {
						return (
							<span
								aria-hidden="true"
								className={`cursor-default ${targetClassName}`}
								key={segment.id}
								onMouseDown={preventSelection}
								onMouseEnter={enterIgnore}
								onMouseLeave={leaveIgnore}
								style={style}
							>
								{segment.text}
							</span>
						);
					}
					return (
						<button
							aria-label={`Show details for ${finding.title}`}
							className={`cursor-pointer ${targetClassName}`}
							data-finding-id={finding.id}
							data-finding-interaction
							key={segment.id}
							onClick={select}
							style={style}
							type="button"
						>
							{segment.text}
						</button>
					);
				})}
			</span>
			<span
				aria-hidden="true"
				className="pointer-events-none absolute inset-0"
				ref={setMarkHost}
				style={markHostStyle}
			/>
		</>
	);
}

interface PdfPageProps {
	activeFindingId: string | null;
	document: PDFDocumentProxy;
	findingNumberById: ReadonlyMap<string, number>;
	findings: ContractFinding[];
	ignoreHighlightsHidden: boolean;
	onIgnoreHoverChange: (hidden: boolean) => void;
	onSelectFinding: (findingId: string, target?: HTMLElement) => void;
	pageNumber: number;
	reviewedFindingIds: string[];
	segments: TextSegment[];
	showHighlights: boolean;
	zoom: number;
}

export function PdfPage({
	activeFindingId,
	document,
	findingNumberById,
	findings,
	ignoreHighlightsHidden,
	onIgnoreHoverChange,
	onSelectFinding,
	pageNumber,
	reviewedFindingIds,
	segments,
	showHighlights,
	zoom,
}: PdfPageProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [failed, setFailed] = useState(false);
	const [pageHeight, setPageHeight] = useState(0);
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
		const canvas = canvasRef.current;
		if (!canvas) {
			return;
		}

		const updatePageHeight = () =>
			setPageHeight(canvas.getBoundingClientRect().height);
		updatePageHeight();
		const observer = new ResizeObserver(updatePageHeight);
		observer.observe(canvas);
		return () => observer.disconnect();
	}, []);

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
			<div
				className="flex aspect-[3/4] shrink-0 items-center justify-center bg-white/5 text-sm text-white/45"
				style={{ width: `${42 * zoom}rem` }}
			>
				Page {pageNumber} could not be rendered.
			</div>
		);
	}

	return (
		<div
			className="relative shrink-0 bg-white shadow-xl"
			style={{ width: `${42 * zoom}rem` }}
		>
			<canvas
				aria-label={`PDF page ${pageNumber}`}
				className="h-auto w-full"
				ref={canvasRef}
				role="img"
			/>
			<div className="pointer-events-none absolute inset-0">
				{highlights.map(({ finding, segments: findingSegments }) => {
					const reviewed = reviewedFindingIds.includes(finding.id);
					const selected = activeFindingId === finding.id;
					const [firstSegment] = findingSegments;
					return (
						<span className="contents" key={finding.id}>
							{showHighlights ? (
								<PdfHighlight
									finding={finding}
									ignoreHighlightsHidden={ignoreHighlightsHidden}
									onIgnoreHoverChange={onIgnoreHoverChange}
									onSelectFinding={onSelectFinding}
									pageHeight={pageHeight}
									segments={findingSegments}
									selected={selected}
								/>
							) : null}
							{showHighlights &&
							finding.category === "look" &&
							firstSegment.id === finding.segmentIds[0] ? (
								<FindingNotice
									className="absolute"
									finding={finding}
									findingNumber={findingNumberById.get(finding.id) ?? 0}
									onSelect={onSelectFinding}
									reviewed={reviewed}
									selected={selected}
									style={{
										left: "calc(100% + 0.75rem)",
										top: `${firstSegment.rect.top * 100}%`,
									}}
								/>
							) : null}
						</span>
					);
				})}
			</div>
		</div>
	);
}

import { useHighlight } from "@highlighters/react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
	type CSSProperties,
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
	host: HTMLElement | null;
	ignoreHighlightsHidden: boolean;
	onIgnoreHoverChange: (hidden: boolean) => void;
	onSelectFinding: (findingId: string, target?: HTMLElement) => void;
	segment: TextSegment;
	selected: boolean;
	style: CSSProperties;
	textSize: number;
}

function PdfHighlight({
	finding,
	host,
	ignoreHighlightsHidden,
	onIgnoreHoverChange,
	onSelectFinding,
	segment,
	selected,
	style,
	textSize,
}: PdfHighlightProps) {
	let baseOpacity = 0.46;
	let color = "#f4d878";
	if (finding.category === "ignore") {
		baseOpacity = 0.52;
		color = "#9fa7b1";
	} else if (selected) {
		baseOpacity = 0.84;
		color = "#c4880d";
	}
	const targetRef = useRef<HTMLElement>(null);
	const setTarget = useCallback((element: HTMLElement | null) => {
		targetRef.current = element;
	}, []);
	const markRef = useHighlight(
		targetRef,
		{
			animation: { draw: false },
			color,
			opacity: baseOpacity,
			tip: { type: "fine" },
		},
		host
	);
	useEffect(() => {
		if (finding.category === "ignore") {
			markRef.current?.update({
				opacity: ignoreHighlightsHidden ? 0 : baseOpacity,
			});
		}
	}, [baseOpacity, finding.category, ignoreHighlightsHidden, markRef]);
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
		...style,
		fontFamily: "Inter, sans-serif",
		fontSize: `${textSize}px`,
		lineHeight: `${textSize}px`,
		transform: "scaleY(0.86)",
		transformOrigin: "top left",
	};
	const targetClassName =
		"pointer-events-auto absolute overflow-visible whitespace-nowrap border-0 bg-transparent p-0 text-transparent outline-none";

	if (finding.category === "ignore") {
		return (
			<span
				aria-hidden="true"
				className={targetClassName}
				data-finding-id={finding.id}
				data-finding-interaction
				onMouseEnter={enterIgnore}
				onMouseLeave={leaveIgnore}
				ref={setTarget}
				style={targetStyle}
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
			onClick={select}
			ref={setTarget}
			style={targetStyle}
			type="button"
		>
			{segment.text}
		</button>
	);
}

interface PdfPageProps {
	activeFindingId: string | null;
	document: PDFDocumentProxy;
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
	const [highlightHost, setHighlightHost] = useState<HTMLDivElement | null>(
		null
	);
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
			<div
				className="pointer-events-none absolute inset-0"
				ref={setHighlightHost}
			>
				{highlights.map(({ finding, segments: findingSegments }) => {
					const reviewed = reviewedFindingIds.includes(finding.id);
					const selected = activeFindingId === finding.id;
					const [firstSegment] = findingSegments;
					return (
						<span className="group/highlight contents" key={finding.id}>
							{findingSegments.map((segment) => {
								const style = {
									height: `${segment.rect.height * 100}%`,
									left: `${segment.rect.left * 100}%`,
									top: `${segment.rect.top * 100}%`,
									width: `${segment.rect.width * 100}%`,
								};
								return showHighlights ? (
									<PdfHighlight
										finding={finding}
										host={highlightHost}
										ignoreHighlightsHidden={ignoreHighlightsHidden}
										key={segment.id}
										onIgnoreHoverChange={onIgnoreHoverChange}
										onSelectFinding={onSelectFinding}
										segment={segment}
										selected={selected}
										style={style}
										textSize={Math.max(1, segment.rect.height * pageHeight)}
									/>
								) : null;
							})}
							{showHighlights &&
							finding.category === "look" &&
							firstSegment.id === finding.segmentIds[0] ? (
								<FindingNotice
									className="absolute"
									finding={finding}
									onSelect={onSelectFinding}
									reviewed={reviewed}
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

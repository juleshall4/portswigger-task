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
import {
	FindingBubble,
	type FindingHighlight,
	getBubbleAnchor,
	getBubbleFindings,
	isBubbleAnchor,
} from "./finding-bubble";

const highlightClass = {
	ignore: "bg-slate-300/70 ring-slate-400/15",
	look: "bg-amber-200/25 ring-amber-300/30",
	selectedLook: "bg-amber-400/35 ring-amber-500/50",
} as const;

const pageWidthRem = 42;
const bubbleIndicatorRem = 1.5;
const bubbleWidthRem = 13;
const bubbleHeightRem = 7.5;
const bubbleGapRem = 0.25;
const bubbleTextClearanceRem = 0.25;
const bubbleStackOffsetRem = 1.75;

export function getBubblePanelPlacement(
	anchor: TextSegment,
	findingSegments: TextSegment[],
	pageAspectRatio: string,
	stackIndex: number
) {
	const [ratioWidth = 3, ratioHeight = 4] = pageAspectRatio
		.split("/")
		.map((value) => Number(value.trim()));
	const pageHeightRem = pageWidthRem * (ratioHeight / ratioWidth);
	const zoom = 0.6;
	const bubbleScale = 0.72;
	const panelWidth = (bubbleWidthRem * bubbleScale) / (pageWidthRem * zoom);
	const panelHeight = (bubbleHeightRem * bubbleScale) / (pageHeightRem * zoom);
	const indicatorWidth =
		(bubbleIndicatorRem * bubbleScale) / (pageWidthRem * zoom);
	const gapX = bubbleGapRem / (pageWidthRem * zoom);
	const gapY = bubbleGapRem / (pageHeightRem * zoom);
	const textClearanceX = bubbleTextClearanceRem / (pageWidthRem * zoom);
	const textClearanceY = bubbleTextClearanceRem / (pageHeightRem * zoom);
	const stackOffset =
		(stackIndex * bubbleStackOffsetRem) / (pageHeightRem * zoom);
	const clampTop = (top: number) => Math.min(1 - panelHeight, Math.max(0, top));
	const topCandidates = [
		{
			top: clampTop(anchor.rect.top + stackOffset),
			vertical: "top" as const,
		},
		{
			top: clampTop(anchor.rect.top - panelHeight - gapY),
			vertical: "above" as const,
		},
		{
			top: clampTop(anchor.rect.top + anchor.rect.height + gapY),
			vertical: "top" as const,
		},
	];
	const overlapsText = (panelLeft: number, panelTop: number) =>
		findingSegments.some(({ rect }) => {
			const textLeft = rect.left - textClearanceX;
			const textTop = rect.top - textClearanceY;
			const textRight = rect.left + rect.width + textClearanceX;
			const textBottom = rect.top + rect.height + textClearanceY;
			return (
				panelLeft < textRight &&
				panelLeft + panelWidth > textLeft &&
				panelTop < textBottom &&
				panelTop + panelHeight > textTop
			);
		});
	const preferredSide: "left" | "right" =
		anchor.rect.left + anchor.rect.width > 0.62 ? "left" : "right";
	const sides = [
		preferredSide,
		preferredSide === "right" ? "left" : "right",
	] as const;
	const getLeft = (candidateSide: (typeof sides)[number]) =>
		candidateSide === "right"
			? anchor.rect.left + anchor.rect.width + indicatorWidth + gapX
			: anchor.rect.left - gapX - panelWidth;
	const isInsidePage = (panelLeft: number) =>
		panelLeft >= 0 && panelLeft + panelWidth <= 1;
	const getPanelStyle = (
		side: (typeof sides)[number],
		candidate: (typeof topCandidates)[number]
	) => ({
		...(side === "right"
			? {
					left: `${(anchor.rect.left + anchor.rect.width + indicatorWidth + gapX) * 100}%`,
				}
			: { right: `${(1 - anchor.rect.left + gapX) * 100}%` }),
		...(candidate.vertical === "above" &&
		anchor.rect.top - panelHeight - gapY >= 0
			? { bottom: `${(1 - anchor.rect.top + gapY) * 100}%` }
			: { top: `${candidate.top * 100}%` }),
	});

	for (const insidePage of [true, false]) {
		for (const side of sides) {
			const panelLeft = getLeft(side);
			if (insidePage !== isInsidePage(panelLeft)) {
				continue;
			}
			for (const candidate of topCandidates) {
				if (!overlapsText(panelLeft, candidate.top)) {
					return {
						panelStyle: getPanelStyle(side, candidate),
						side,
					};
				}
			}
		}
	}

	const fallbackSide = preferredSide;
	return {
		panelStyle: {
			...(fallbackSide === "right"
				? { left: `${(1 + gapX) * 100}%` }
				: { right: `${(1 + gapX) * 100}%` }),
			top: `${clampTop(anchor.rect.top) * 100}%`,
		},
		side: fallbackSide,
	};
}

interface PdfPageProps {
	activeFindingId: string | null;
	document: PDFDocumentProxy;
	expandedFindingId: string | null;
	findingNumbers: ReadonlyMap<string, number>;
	findings: ContractFinding[];
	ignoreHighlightsHidden: boolean;
	onCollapseFinding: (findingId: string) => void;
	onExpandFinding: (findingId: string) => void;
	onIgnoreHoverChange: (hidden: boolean) => void;
	onNextFinding: (findingId: string) => void;
	onPageReady: (pageNumber: number) => void;
	onSelectFinding: (findingId: string, target?: HTMLElement) => void;
	pageNumber: number;
	segments: TextSegment[];
	showHighlights: boolean;
}

export function PdfPage({
	activeFindingId,
	document,
	expandedFindingId,
	findingNumbers,
	findings,
	ignoreHighlightsHidden,
	onCollapseFinding,
	onExpandFinding,
	onIgnoreHoverChange,
	onNextFinding,
	onPageReady,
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
	useEffect(() => {
		if (document && pageVisible) {
			onPageReady(pageNumber);
		}
	}, [document, onPageReady, pageNumber, pageVisible]);
	const segmentsById = new Map(
		segments.map((segment) => [segment.id, segment])
	);
	const findingHighlights: FindingHighlight[] = findings
		.map((finding) => ({
			finding,
			segments: finding.segmentIds
				.map((id) => segmentsById.get(id))
				.filter((segment): segment is TextSegment => Boolean(segment)),
		}))
		.filter((highlight) => highlight.segments.length);
	const highlights = pageVisible && showHighlights ? findingHighlights : [];
	const bubbleFindings = getBubbleFindings(
		findingHighlights,
		findingNumbers
	).filter(({ finding, segments: findingSegments }) =>
		isBubbleAnchor(finding, findingSegments)
	);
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
			const { findingHighlightId: findingId } = currentTarget.dataset;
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
							const lookClass = selected
								? highlightClass.selectedLook
								: highlightClass.look;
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
												data-finding-highlight-id={finding.id}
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
						{(() => {
							const bubbleOffsets = new Map<number, number>();
							return bubbleFindings.map(
								({ finding, segments: findingSegments }) => {
									const firstSegment = getBubbleAnchor(findingSegments);
									const findingIndex = findingNumbers.get(finding.id);
									if (!(firstSegment && findingIndex)) {
										return null;
									}
									const topKey = Math.round(firstSegment.rect.top * 32);
									const stackIndex = bubbleOffsets.get(topKey) ?? 0;
									bubbleOffsets.set(topKey, stackIndex + 1);
									const { panelStyle, side } = getBubblePanelPlacement(
										firstSegment,
										findingSegments,
										pageAspectRatio,
										stackIndex
									);
									const top = `${firstSegment.rect.top * 100}%`;
									const style =
										side === "right"
											? {
													left: `${(firstSegment.rect.left + firstSegment.rect.width) * 100}%`,
													top,
												}
											: {
													right: `${(1 - firstSegment.rect.left) * 100}%`,
													top,
												};

									return (
										<FindingBubble
											finding={finding}
											findingCount={findingNumbers.size}
											findingIndex={findingIndex}
											key={finding.id}
											onCollapse={onCollapseFinding}
											onNext={onNextFinding}
											onOpen={onExpandFinding}
											onSelect={onSelectFinding}
											open={expandedFindingId === finding.id}
											panelStyle={panelStyle}
											side={side}
											style={style}
										/>
									);
								}
							);
						})()}
					</div>
				) : null}
			</>
		);
	}

	return (
		<div
			className={`relative shrink-0 shadow-xl ${failed ? "flex items-center justify-center bg-white/5 text-sm text-white/45" : "bg-white"}`}
			data-pdf-page={pageNumber}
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

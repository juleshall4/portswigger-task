import type { LenisOptions } from "lenis";
import type { PDFDocumentProxy } from "pdfjs-dist";
import "lenis/dist/lenis.css";
import { type LenisRef, ReactLenis } from "lenis/react";
import {
	type Dispatch,
	type SetStateAction,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import type { QueuedPdf } from "../pdf-queue/types";
import type { ContractFinding, ContractPage } from "../pdf-review/types";
import {
	getNextFindingId,
	getPreviousFindingId,
} from "../pdf-review/use-review-progress";
import { FindingCard } from "./finding-card";
import { getCachedPdf, loadCachedPdf } from "./pdf-document-cache";
import { PdfPage } from "./pdf-page";
import {
	getAnchoredScroll,
	getFindingFitZoom,
	getFindingTargetZoom,
	getNextZoom,
	getSmoothedZoom,
} from "./zoom";

interface PdfViewerProps {
	findingNotes: Record<string, string>;
	findings: ContractFinding[];
	onSaveFindingNote: (findingId: string, note: string) => void;
	onTextError: (message: string) => void;
	onTextReady: (pages: ContractPage[]) => void;
	pdf: QueuedPdf | null;
	progressError: string | null;
	reviewedFindingIds: string[];
	reviewFindings: ContractFinding[];
	setZoomTarget: Dispatch<SetStateAction<number>>;
	showHighlights: boolean;
	zoomTarget: number;
}

interface FindingCardOverlayProps {
	activeFinding: ContractFinding | null;
	cardAtTop: boolean;
	findingCount: number;
	findingIndex: number;
	findingNotes: Record<string, string>;
	onNext: () => void;
	onPrevious: () => void;
	onSaveNote: (findingId: string, note: string) => void;
	visible: boolean;
	zoom: number;
}

const smoothScrollOptions = {
	autoRaf: true,
	lerp: 0.27,
	overscroll: true,
	smoothWheel: true,
} satisfies LenisOptions;

const findingScrollEasing = (time: number) =>
	time < 0.5 ? 2 * time * time : 1 - (-2 * time + 2) ** 2 / 2;

function centerFinding(
	lenisRef: LenisRef | null,
	findingId: string,
	clickedTarget: HTMLElement | null
) {
	const wrapper = lenisRef?.wrapper;
	let anchor = globalThis.document.getElementById(
		`finding-anchor-${findingId}`
	);
	if (clickedTarget?.isConnected && wrapper?.contains(clickedTarget)) {
		anchor = clickedTarget;
	}
	if (!(wrapper && anchor)) {
		return false;
	}

	const wrapperRect = wrapper.getBoundingClientRect();
	const anchorRect = anchor.getBoundingClientRect();
	const scrollTarget =
		wrapper.scrollTop +
		anchorRect.top -
		wrapperRect.top -
		(wrapper.clientHeight - anchorRect.height) / 2;
	const maxScrollTop = Math.max(0, wrapper.scrollHeight - wrapper.clientHeight);
	const nextScrollTop = Math.min(maxScrollTop, Math.max(0, scrollTarget));
	if (lenisRef?.lenis) {
		lenisRef.lenis.scrollTo(nextScrollTop, {
			duration: 0.6,
			easing: findingScrollEasing,
		});
	} else {
		wrapper.scrollTo({ behavior: "smooth", top: nextScrollTop });
	}
	return scrollTarget < 0;
}

function useTabNavigation(enabled: boolean, onNext: () => void) {
	useEffect(() => {
		if (!enabled) {
			return;
		}
		const handleTab = (event: KeyboardEvent) => {
			if (
				event.key === "Tab" &&
				!event.shiftKey &&
				!(
					event.target instanceof Element &&
					event.target.closest("input, textarea, [contenteditable='true']")
				)
			) {
				event.preventDefault();
				onNext();
			}
		};
		globalThis.document.addEventListener("keydown", handleTab);
		return () => globalThis.document.removeEventListener("keydown", handleTab);
	}, [enabled, onNext]);
}

function FindingCardOverlay({
	activeFinding,
	cardAtTop,
	findingNotes,
	findingCount,
	findingIndex,
	onNext,
	onPrevious,
	onSaveNote,
	visible,
	zoom,
}: FindingCardOverlayProps) {
	if (!(visible && activeFinding)) {
		return null;
	}

	return (
		<div
			className={`absolute z-30 ${cardAtTop ? "translate-y-0" : "-translate-y-1/2"} transition-[top,transform,opacity] duration-[350ms] ease-in-out`}
			style={{
				left: `calc(50% + ${21 * zoom - 5.875}rem)`,
				top: cardAtTop ? "2rem" : "50%",
			}}
		>
			<FindingCard
				className="relative z-30"
				finding={activeFinding}
				findingCount={findingCount}
				findingIndex={findingIndex}
				note={findingNotes[activeFinding.id] ?? ""}
				onNext={onNext}
				onPrevious={onPrevious}
				onSaveNote={onSaveNote}
			/>
		</div>
	);
}

export function PdfViewer({
	findings,
	findingNotes,
	onSaveFindingNote,
	onTextError,
	onTextReady,
	pdf,
	progressError,
	reviewFindings,
	reviewedFindingIds,
	setZoomTarget,
	showHighlights,
	zoomTarget,
}: PdfViewerProps) {
	const [activeFindingId, setActiveFindingId] = useState<string | null>(null);
	const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [pages, setPages] = useState<ContractPage[]>([]);
	const [viewer, setViewer] = useState<HTMLElement | null>(null);
	const [zoom, setZoom] = useState(1);
	const [cardAtTop, setCardAtTop] = useState(false);
	const [ignoreHighlightsHidden, setIgnoreHighlightsHidden] = useState(false);
	const [pdfTransitionReady, setPdfTransitionReady] = useState(true);
	const ignoreHoverReleaseRef = useRef<ReturnType<typeof setTimeout> | null>(
		null
	);
	const activeFindingRef = useRef<string | null>(null);
	const pdfId = pdf?.id;
	const pdfUrl = pdf?.url;
	const previousPdfUrlRef = useRef(pdfUrl);
	const pdfChanged = previousPdfUrlRef.current !== pdfUrl;
	const lenisRef = useRef<LenisRef>(null);
	const scrollAnchorRef = useRef<number | null>(null);
	const [scrollRequest, setScrollRequest] = useState<{
		findingId: string;
		target: HTMLElement | null;
	} | null>(null);
	const zoomRef = useRef(1);
	const canNavigateFindings = showHighlights && reviewFindings.length > 1;
	useEffect(() => {
		previousPdfUrlRef.current = pdfUrl;
		setPdfTransitionReady(false);
	}, [pdfUrl]);
	useEffect(() => {
		if (!(pdfUrl && document && pages.length && !pdfTransitionReady)) {
			return;
		}

		let nextFrame: number | null = null;
		const frame = requestAnimationFrame(() => {
			nextFrame = requestAnimationFrame(() => setPdfTransitionReady(true));
		});
		return () => {
			cancelAnimationFrame(frame);
			if (nextFrame !== null) {
				cancelAnimationFrame(nextFrame);
			}
		};
	}, [document, pages.length, pdfTransitionReady, pdfUrl]);
	const fitFinding = useCallback(() => {
		if (viewer) {
			const rootFontSize = Number.parseFloat(
				globalThis.getComputedStyle(globalThis.document.documentElement)
					.fontSize
			);
			const fitZoom = getFindingFitZoom(viewer.clientWidth, rootFontSize);
			setZoomTarget((current) => getFindingTargetZoom(current, fitZoom));
		}
	}, [setZoomTarget, viewer]);
	const scrollFindingIntoView = useCallback(
		(findingId: string, clickedTarget: HTMLElement | null) => {
			setCardAtTop(centerFinding(lenisRef.current, findingId, clickedTarget));
		},
		[]
	);
	const selectFinding = useCallback(
		(findingId: string, target?: HTMLElement) => {
			fitFinding();
			setActiveFindingId(findingId);
			setScrollRequest({ findingId, target: target ?? null });
		},
		[fitFinding]
	);
	const onIgnoreHoverChange = useCallback((hidden: boolean) => {
		if (ignoreHoverReleaseRef.current !== null) {
			clearTimeout(ignoreHoverReleaseRef.current);
			ignoreHoverReleaseRef.current = null;
		}
		if (hidden) {
			setIgnoreHighlightsHidden(true);
			return;
		}
		ignoreHoverReleaseRef.current = setTimeout(() => {
			ignoreHoverReleaseRef.current = null;
			setIgnoreHighlightsHidden(false);
		}, 80);
	}, []);
	useEffect(
		() => () => {
			if (ignoreHoverReleaseRef.current !== null) {
				clearTimeout(ignoreHoverReleaseRef.current);
			}
		},
		[]
	);
	const skimNextFinding = useCallback(() => {
		const nextFindingId = getNextFindingId(reviewFindings, activeFindingId);
		fitFinding();
		setActiveFindingId(nextFindingId);
		if (nextFindingId) {
			setScrollRequest({ findingId: nextFindingId, target: null });
		}
	}, [activeFindingId, fitFinding, reviewFindings]);
	const skimPreviousFinding = useCallback(() => {
		const previousFindingId = getPreviousFindingId(
			reviewFindings,
			activeFindingId
		);
		fitFinding();
		setActiveFindingId(previousFindingId);
		if (previousFindingId) {
			setScrollRequest({ findingId: previousFindingId, target: null });
		}
	}, [activeFindingId, fitFinding, reviewFindings]);
	useTabNavigation(canNavigateFindings, skimNextFinding);
	useEffect(() => {
		activeFindingRef.current = activeFindingId;
	}, [activeFindingId]);
	useEffect(() => {
		if (
			!(
				scrollRequest?.findingId === activeFindingId &&
				pages.length &&
				showHighlights
			) ||
			Math.abs(zoom - zoomTarget) > 0.001
		) {
			return;
		}
		const clickedTarget =
			scrollRequest?.findingId === activeFindingId
				? scrollRequest.target
				: null;
		scrollFindingIntoView(activeFindingId, clickedTarget);
		setScrollRequest(null);
	}, [
		activeFindingId,
		pages.length,
		scrollFindingIntoView,
		scrollRequest,
		showHighlights,
		zoom,
		zoomTarget,
	]);
	useEffect(() => {
		setActiveFindingId(null);
		if (reviewFindings.length) {
			fitFinding();
		}
	}, [fitFinding, reviewFindings]);
	useEffect(() => {
		const wrapper = lenisRef.current?.wrapper;
		if (
			!(wrapper && pages.length && showHighlights && reviewFindings.length) ||
			scrollRequest
		) {
			if (!(showHighlights && reviewFindings.length)) {
				setActiveFindingId(null);
			}
			return;
		}

		const findingIds = new Set(reviewFindings.map((finding) => finding.id));
		let scrollFrame: number | null = null;
		let scrollSettleTimer: ReturnType<typeof setTimeout> | null = null;
		const updateActiveFinding = () => {
			if (scrollSettleTimer !== null) {
				clearTimeout(scrollSettleTimer);
			}
			scrollSettleTimer = setTimeout(() => {
				scrollSettleTimer = null;
				if (scrollFrame !== null) {
					return;
				}
				scrollFrame = requestAnimationFrame(() => {
					scrollFrame = null;
					const wrapperRect = wrapper.getBoundingClientRect();
					const viewportCenter = wrapperRect.top + wrapperRect.height / 2;
					const candidates = Array.from(
						wrapper.querySelectorAll<HTMLButtonElement>(
							"button[data-finding-id]"
						)
					)
						.map((target) => {
							const { findingId } = target.dataset;
							if (!(findingId && findingIds.has(findingId))) {
								return null;
							}
							const rect = target.getBoundingClientRect();
							if (
								rect.bottom <= wrapperRect.top ||
								rect.top >= wrapperRect.bottom
							) {
								return null;
							}
							return {
								distance: Math.abs(
									(rect.top + rect.bottom) / 2 - viewportCenter
								),
								findingId,
							};
						})
						.filter(
							(
								candidate
							): candidate is {
								findingId: string;
								distance: number;
							} => Boolean(candidate)
						)
						.sort((left, right) => left.distance - right.distance);
					const [nearest] = candidates;
					const current = activeFindingRef.current
						? candidates.find(
								(candidate) => candidate.findingId === activeFindingRef.current
							)
						: undefined;
					const nextFindingId =
						current &&
						nearest &&
						current.findingId !== nearest.findingId &&
						nearest.distance + 24 >= current.distance
							? current.findingId
							: (nearest?.findingId ?? null);
					activeFindingRef.current = nextFindingId;
					setActiveFindingId((activeId) =>
						activeId === nextFindingId ? activeId : nextFindingId
					);
				});
			}, 24);
		};

		updateActiveFinding();
		wrapper.addEventListener("scroll", updateActiveFinding, { passive: true });
		return () => {
			wrapper.removeEventListener("scroll", updateActiveFinding);
			if (scrollSettleTimer !== null) {
				clearTimeout(scrollSettleTimer);
			}
			if (scrollFrame !== null) {
				cancelAnimationFrame(scrollFrame);
			}
		};
	}, [pages.length, reviewFindings, scrollRequest, showHighlights]);
	const rememberScrollAnchor = useCallback(() => {
		const wrapper = lenisRef.current?.wrapper;
		if (wrapper?.scrollHeight) {
			scrollAnchorRef.current =
				(wrapper.scrollTop + wrapper.clientHeight / 2) / wrapper.scrollHeight;
		}
	}, []);

	useLayoutEffect(() => {
		const wrapper = lenisRef.current?.wrapper;
		const anchor = scrollAnchorRef.current;
		if (!(wrapper && anchor !== null)) {
			return;
		}

		const scrollTop = getAnchoredScroll(
			anchor,
			wrapper.scrollHeight,
			wrapper.clientHeight / 2
		);
		if (lenisRef.current?.lenis) {
			lenisRef.current.lenis.scrollTo(scrollTop, { immediate: true });
		} else {
			wrapper.scrollTop = scrollTop;
		}
		scrollAnchorRef.current = null;
	});

	useEffect(() => {
		if (globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			rememberScrollAnchor();
			zoomRef.current = zoomTarget;
			setZoom(zoomTarget);
			return;
		}

		let frame: number;
		const animate = () => {
			const next = getSmoothedZoom(zoomRef.current, zoomTarget);
			rememberScrollAnchor();
			zoomRef.current = next;
			setZoom(next);
			if (next !== zoomTarget) {
				frame = requestAnimationFrame(animate);
			}
		};
		frame = requestAnimationFrame(animate);
		return () => cancelAnimationFrame(frame);
	}, [rememberScrollAnchor, zoomTarget]);

	useEffect(() => {
		if (!viewer) {
			return;
		}

		const zoomPdf = (event: WheelEvent) => {
			if (!event.ctrlKey) {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
			setZoomTarget((current) => getNextZoom(current, event.deltaY));
		};

		viewer.addEventListener("wheel", zoomPdf, {
			capture: true,
			passive: false,
		});
		return () => viewer.removeEventListener("wheel", zoomPdf, true);
	}, [setZoomTarget, viewer]);

	useEffect(() => {
		let cancelled = false;

		setDocument(null);
		setActiveFindingId(null);
		setError(null);
		setPages([]);
		setCardAtTop(false);
		setScrollRequest(null);
		setIgnoreHighlightsHidden(false);
		setZoom(1);
		setZoomTarget(1);
		zoomRef.current = 1;

		const cached = pdfId ? getCachedPdf(pdfId) : null;
		if (cached) {
			setDocument(cached.document);
			setPages(cached.pages);
			onTextReady(cached.pages);
			return () => {
				cancelled = true;
			};
		}

		if (pdfId && pdfUrl) {
			loadCachedPdf({ id: pdfId, url: pdfUrl })
				.then(({ document: nextDocument, pages: extractedPages }) => {
					if (cancelled) {
						return;
					}
					setDocument(nextDocument);
					setPages(extractedPages);
					onTextReady(extractedPages);
				})
				.catch((reason: unknown) => {
					if (!cancelled) {
						const message =
							reason instanceof Error ? reason.message : "Unknown PDF error";

						setError(message);
						onTextError(message);
					}
				});
		}

		return () => {
			cancelled = true;
		};
	}, [onTextError, onTextReady, pdfId, pdfUrl, setZoomTarget]);

	if (!pdf) {
		return (
			<section className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-surface-primary px-6 text-center">
				<div>
					<p className="font-medium text-sm">No documents yet</p>
					<p className="mt-1 text-white/45 text-xs">
						Add a PDF from the sidebar to get started.
					</p>
				</div>
			</section>
		);
	}

	if (error) {
		return (
			<section className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-surface-primary px-6 text-center">
				<div>
					<p className="text-sm text-white/45">
						This PDF could not be previewed.
					</p>
					<p className="mt-1 text-white/30 text-xs">{error}</p>
				</div>
			</section>
		);
	}

	const activeFinding =
		reviewFindings.find((finding) => finding.id === activeFindingId) ??
		reviewFindings[0] ??
		null;
	const activeFindingIndex = activeFinding
		? reviewFindings.findIndex((finding) => finding.id === activeFinding.id) + 1
		: 0;
	const findingNumberById = new Map(
		reviewFindings.map((finding, index) => [finding.id, index + 1] as const)
	);
	const reviewUiVisible =
		!pdfChanged &&
		Boolean(document && pages.length && showHighlights && activeFinding);

	return (
		<section
			className="relative min-h-0 min-w-0 flex-1 overflow-hidden"
			ref={setViewer}
		>
			<ReactLenis
				className="pdf-scrollbar ml-2 h-full overflow-y-auto overflow-x-hidden bg-surface-primary px-6 py-8 [direction:rtl]"
				options={smoothScrollOptions}
				ref={lenisRef}
			>
				{document ? (
					<div
						className={`flex w-full flex-col items-center gap-6 [direction:ltr] ${pdfChanged || !pdfTransitionReady ? "" : "transition-transform duration-200"} ${reviewUiVisible ? "-translate-x-[8.375rem]" : ""}`}
					>
						{/* ponytail: eager rendering suits short contracts; virtualize if large PDFs become common */}
						{Array.from(
							{ length: document.numPages },
							(_, index) => index + 1
						).map((pageNumber) => (
							<PdfPage
								activeFindingId={activeFindingId}
								document={document}
								findingNumberById={findingNumberById}
								findings={findings}
								ignoreHighlightsHidden={ignoreHighlightsHidden}
								key={pageNumber}
								onIgnoreHoverChange={onIgnoreHoverChange}
								onSelectFinding={selectFinding}
								pageNumber={pageNumber}
								reviewedFindingIds={reviewedFindingIds}
								segments={
									pages.find((page) => page.pageNumber === pageNumber)
										?.segments ?? []
								}
								showHighlights={showHighlights}
								zoom={zoom}
							/>
						))}
					</div>
				) : (
					<div className="flex h-full items-center justify-center text-sm text-white/45 [direction:ltr]">
						Loading PDF…
					</div>
				)}
			</ReactLenis>
			<FindingCardOverlay
				activeFinding={activeFinding}
				cardAtTop={cardAtTop}
				findingCount={reviewFindings.length}
				findingIndex={activeFindingIndex}
				findingNotes={findingNotes}
				onNext={skimNextFinding}
				onPrevious={skimPreviousFinding}
				onSaveNote={onSaveFindingNote}
				visible={reviewUiVisible}
				zoom={zoom}
			/>
			{progressError ? (
				<p className="absolute right-4 bottom-4 rounded-md bg-red-950 px-3 py-2 text-red-200 text-xs shadow-lg">
					{progressError}
				</p>
			) : null}
		</section>
	);
}

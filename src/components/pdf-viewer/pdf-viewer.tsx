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
	useMemo,
	useRef,
	useState,
} from "react";
import type { QueuedPdf } from "../pdf-queue/types";
import type { ContractFinding, ContractPage } from "../pdf-review/types";
import { getNextFindingId } from "../pdf-review/use-review-progress";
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
	findings: ContractFinding[];
	onTextError: (message: string) => void;
	onTextReady: (pages: ContractPage[]) => void;
	pdf: QueuedPdf | null;
	progressError: string | null;
	reviewFindings: ContractFinding[];
	setZoomTarget: Dispatch<SetStateAction<number>>;
	showHighlights: boolean;
	zoomTarget: number;
}

const smoothScrollOptions = {
	autoRaf: true,
	lerp: 0.27,
	overscroll: true,
	smoothWheel: true,
} satisfies LenisOptions;

const findingScrollEasing = (time: number) =>
	time < 0.5 ? 2 * time * time : 1 - (-2 * time + 2) ** 2 / 2;

function isInitialFindingAtTop(
	scrollTop: number,
	firstFindingId: string,
	initialFindingId: string | null
) {
	return scrollTop <= 2 && initialFindingId === firstFindingId;
}

function getFindingToExpand(
	nearest: { distance: number; findingId: string },
	viewportHeight: number,
	scrollTop: number,
	firstFindingId: string,
	initialFindingId: string | null
) {
	if (isInitialFindingAtTop(scrollTop, firstFindingId, initialFindingId)) {
		return firstFindingId;
	}
	if (nearest.distance <= viewportHeight * 0.2) {
		return nearest.findingId;
	}
	return null;
}

function getFindingToTrack(
	nextFindingId: string,
	scrollTop: number,
	firstFindingId: string,
	initialFindingId: string | null
) {
	return isInitialFindingAtTop(scrollTop, firstFindingId, initialFindingId)
		? firstFindingId
		: nextFindingId;
}

function centerFinding(
	lenisRef: LenisRef | null,
	findingId: string,
	clickedTarget: HTMLElement | null,
	pageNumber: number | null,
	onComplete?: () => void
) {
	const wrapper =
		lenisRef?.wrapper ?? clickedTarget?.closest<HTMLElement>(".pdf-scrollbar");
	const clickedAnchor =
		clickedTarget?.matches("[data-finding-highlight-id]") &&
		clickedTarget.isConnected &&
		wrapper?.contains(clickedTarget)
			? clickedTarget
			: null;
	const findingAnchor =
		clickedAnchor ??
		Array.from(
			wrapper?.querySelectorAll<HTMLElement>(
				"[data-finding-highlight-id], [data-finding-bubble]"
			) ?? []
		).find(
			(element) =>
				element.dataset.findingHighlightId === findingId ||
				element.dataset.findingBubble === findingId
		) ??
		globalThis.document.getElementById(`finding-anchor-${findingId}`);
	const pageAnchor = pageNumber
		? wrapper?.querySelector<HTMLElement>(`[data-pdf-page="${pageNumber}"]`)
		: null;
	const anchor = findingAnchor ?? pageAnchor;
	if (!(wrapper && anchor)) {
		return false;
	}
	const exactFinding = Boolean(findingAnchor);

	const offset =
		-(wrapper.clientHeight - anchor.getBoundingClientRect().height) / 2;
	if (lenisRef?.lenis) {
		lenisRef.lenis.scrollTo(anchor, {
			duration: 0.6,
			easing: findingScrollEasing,
			offset,
			onComplete: exactFinding ? onComplete : undefined,
		});
	} else {
		anchor.scrollIntoView({ behavior: "smooth", block: "center" });
		if (exactFinding) {
			globalThis.setTimeout(() => onComplete?.(), 600);
		}
	}
	return exactFinding ? "finding" : "page";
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

export function PdfViewer({
	findings,
	onTextError,
	onTextReady,
	pdf,
	progressError,
	reviewFindings,
	setZoomTarget,
	showHighlights,
	zoomTarget,
}: PdfViewerProps) {
	const [activeFindingId, setActiveFindingId] = useState<string | null>(null);
	const [expandedFindingId, setExpandedFindingId] = useState<string | null>(
		null
	);
	const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [pages, setPages] = useState<ContractPage[]>([]);
	const [viewer, setViewer] = useState<HTMLElement | null>(null);
	const [ignoreHighlightsHidden, setIgnoreHighlightsHidden] = useState(false);
	const [pdfTransitionReady, setPdfTransitionReady] = useState(true);
	const [readyPages, setReadyPages] = useState<Set<number>>(new Set());
	const ignoreHoverReleaseRef = useRef<ReturnType<typeof setTimeout> | null>(
		null
	);
	const activeFindingRef = useRef<string | null>(null);
	const initialFindingRef = useRef<string | null>(null);
	const pdfId = pdf?.id;
	const pdfUrl = pdf?.url;
	const previousPdfUrlRef = useRef(pdfUrl);
	const pdfChanged = previousPdfUrlRef.current !== pdfUrl;
	const documentRef = useRef<HTMLDivElement>(null);
	const lenisRef = useRef<LenisRef>(null);
	const scrollAnchorRef = useRef<number | null>(null);
	const focusFindingRef = useRef<string | null>(null);
	const [scrollRequest, setScrollRequest] = useState<{
		findingId: string;
		pageNumber: number | null;
		target: HTMLElement | null;
	} | null>(null);
	const zoomRef = useRef(1);
	const canNavigateFindings = showHighlights && reviewFindings.length > 1;
	const findingNumbers = useMemo(
		() =>
			new Map(reviewFindings.map((finding, index) => [finding.id, index + 1])),
		[reviewFindings]
	);
	const findingPageNumbers = useMemo(() => {
		const segmentPages = new Map<string, number>();
		for (const page of pages) {
			for (const segment of page.segments) {
				segmentPages.set(segment.id, page.pageNumber);
			}
		}
		return new Map(
			reviewFindings.map((finding) => [
				finding.id,
				segmentPages.get(finding.segmentIds[0]) ?? null,
			])
		);
	}, [pages, reviewFindings]);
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
		(
			findingId: string,
			clickedTarget: HTMLElement | null,
			pageNumber: number | null,
			onComplete?: () => void
		) =>
			centerFinding(
				lenisRef.current,
				findingId,
				clickedTarget,
				pageNumber,
				onComplete
			),
		[]
	);
	const finishFindingNavigation = useCallback((findingId: string) => {
		setScrollRequest((current) =>
			current?.findingId === findingId ? null : current
		);
		if (focusFindingRef.current === findingId) {
			globalThis.document
				.getElementById(`finding-anchor-${findingId}`)
				?.focus();
			focusFindingRef.current = null;
		}
	}, []);
	const scrollWhenZoomSettled = useCallback(() => {
		if (
			!(
				scrollRequest?.findingId === activeFindingId &&
				pages.length &&
				showHighlights
			)
		) {
			return;
		}
		const clickedTarget =
			scrollRequest.pageNumber === null ||
			readyPages.has(scrollRequest.pageNumber)
				? scrollRequest.target
				: null;
		scrollFindingIntoView(
			activeFindingId,
			clickedTarget,
			scrollRequest.pageNumber,
			() => finishFindingNavigation(activeFindingId)
		);
	}, [
		activeFindingId,
		finishFindingNavigation,
		pages.length,
		readyPages,
		scrollFindingIntoView,
		scrollRequest,
		showHighlights,
	]);
	const getFindingPageNumber = useCallback(
		(findingId: string, target?: HTMLElement) => {
			const pageNumber =
				target?.closest<HTMLElement>("[data-pdf-page]")?.dataset.pdfPage;
			return pageNumber
				? Number(pageNumber)
				: (findingPageNumbers.get(findingId) ?? null);
		},
		[findingPageNumbers]
	);
	const selectFinding = useCallback(
		(findingId: string, target?: HTMLElement) => {
			fitFinding();
			setActiveFindingId(findingId);
			setScrollRequest({
				findingId,
				pageNumber: getFindingPageNumber(findingId, target),
				target: target ?? null,
			});
		},
		[fitFinding, getFindingPageNumber]
	);
	const expandFinding = useCallback((findingId: string) => {
		setExpandedFindingId(findingId);
	}, []);
	const collapseFinding = useCallback((findingId: string) => {
		setExpandedFindingId((expandedId) =>
			expandedId === findingId ? null : expandedId
		);
	}, []);
	const nextFinding = useCallback(
		(findingId: string) => {
			const nextFindingId = getNextFindingId(reviewFindings, findingId);
			if (!nextFindingId) {
				return;
			}
			focusFindingRef.current = nextFindingId;
			setExpandedFindingId(nextFindingId);
			selectFinding(nextFindingId);
		},
		[reviewFindings, selectFinding]
	);
	const markPageReady = useCallback((pageNumber: number) => {
		setReadyPages((current) => {
			if (current.has(pageNumber)) {
				return current;
			}
			const next = new Set(current);
			next.add(pageNumber);
			return next;
		});
	}, []);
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
		if (nextFindingId) {
			focusFindingRef.current = nextFindingId;
			setExpandedFindingId(nextFindingId);
			selectFinding(nextFindingId);
		}
	}, [activeFindingId, reviewFindings, selectFinding]);
	useTabNavigation(canNavigateFindings, skimNextFinding);
	useEffect(() => {
		activeFindingRef.current = activeFindingId;
	}, [activeFindingId]);
	useEffect(() => {
		if (!document) {
			setExpandedFindingId(null);
			return;
		}
		setExpandedFindingId(reviewFindings[0]?.id ?? null);
	}, [document, reviewFindings]);
	useEffect(() => {
		if (
			!(
				scrollRequest?.findingId === activeFindingId &&
				pages.length &&
				showHighlights
			) ||
			Math.abs(zoomRef.current - zoomTarget) > 0.001
		) {
			return;
		}
		const clickedTarget =
			scrollRequest.pageNumber === null ||
			readyPages.has(scrollRequest.pageNumber)
				? scrollRequest.target
				: null;
		scrollFindingIntoView(
			activeFindingId,
			clickedTarget,
			scrollRequest.pageNumber,
			() => finishFindingNavigation(activeFindingId)
		);
	}, [
		activeFindingId,
		finishFindingNavigation,
		pages.length,
		readyPages,
		scrollFindingIntoView,
		scrollRequest,
		showHighlights,
		zoomTarget,
	]);
	useEffect(() => {
		setActiveFindingId(null);
		if (reviewFindings.length) {
			fitFinding();
		}
	}, [fitFinding, reviewFindings]);
	useEffect(() => {
		const firstFindingId = reviewFindings[0]?.id;
		if (
			!(
				document &&
				pages.length &&
				showHighlights &&
				firstFindingId &&
				initialFindingRef.current !== firstFindingId
			)
		) {
			return;
		}

		initialFindingRef.current = firstFindingId;
		setExpandedFindingId(firstFindingId);
		selectFinding(firstFindingId);
	}, [document, pages.length, reviewFindings, selectFinding, showHighlights]);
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
		const firstFindingId = reviewFindings[0]?.id ?? "";
		let scrollFrame: number | null = null;
		const updateActiveFinding = () => {
			if (scrollFrame !== null) {
				return;
			}
			scrollFrame = requestAnimationFrame(() => {
				scrollFrame = null;
				const wrapperRect = wrapper.getBoundingClientRect();
				const viewportCenter = wrapperRect.top + wrapperRect.height / 2;
				const candidates = Array.from(
					wrapper.querySelectorAll<HTMLButtonElement>(
						"button[data-finding-highlight-id]"
					)
				)
					.map((target) => {
						const { findingHighlightId: findingId } = target.dataset;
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
							distance: Math.abs((rect.top + rect.bottom) / 2 - viewportCenter),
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
				if (!nearest) {
					return;
				}
				const current = activeFindingRef.current
					? candidates.find(
							(candidate) => candidate.findingId === activeFindingRef.current
						)
					: undefined;
				const nextFindingId =
					current &&
					current.findingId !== nearest.findingId &&
					nearest.distance + 24 >= current.distance
						? current.findingId
						: nearest.findingId;
				const findingIdToExpand = getFindingToExpand(
					nearest,
					wrapperRect.height,
					wrapper.scrollTop,
					firstFindingId,
					initialFindingRef.current
				);
				if (findingIdToExpand) {
					setExpandedFindingId((expandedId) =>
						expandedId === findingIdToExpand ? expandedId : findingIdToExpand
					);
				}
				const findingIdToTrack = getFindingToTrack(
					nextFindingId,
					wrapper.scrollTop,
					firstFindingId,
					initialFindingRef.current
				);
				activeFindingRef.current = findingIdToTrack;
				setActiveFindingId((activeId) =>
					activeId === findingIdToTrack ? activeId : findingIdToTrack
				);
			});
		};

		updateActiveFinding();
		wrapper.addEventListener("scroll", updateActiveFinding, { passive: true });
		return () => {
			wrapper.removeEventListener("scroll", updateActiveFinding);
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
	const restoreScrollAnchor = useCallback(() => {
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
	}, []);
	const setDocumentZoom = useCallback(
		(value: number) => {
			zoomRef.current = value;
			const documentElement = documentRef.current;
			documentElement?.style.setProperty("zoom", String(value));
			documentElement?.style.setProperty("--pdf-ui-scale", String(1 / value));
			documentElement?.style.setProperty(
				"--pdf-bubble-scale",
				String(Math.min(1, Math.max(0.72, value)))
			);
			restoreScrollAnchor();
		},
		[restoreScrollAnchor]
	);

	useLayoutEffect(restoreScrollAnchor, [restoreScrollAnchor]);

	useEffect(() => {
		if (globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			rememberScrollAnchor();
			setDocumentZoom(zoomTarget);
			scrollWhenZoomSettled();
			return;
		}

		let frame: number;
		const animate = () => {
			const next = getSmoothedZoom(zoomRef.current, zoomTarget);
			rememberScrollAnchor();
			setDocumentZoom(next);
			if (next === zoomTarget) {
				scrollWhenZoomSettled();
			} else {
				frame = requestAnimationFrame(animate);
			}
		};
		frame = requestAnimationFrame(animate);
		return () => cancelAnimationFrame(frame);
	}, [
		rememberScrollAnchor,
		scrollWhenZoomSettled,
		setDocumentZoom,
		zoomTarget,
	]);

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
		setReadyPages(new Set());
		setScrollRequest(null);
		setIgnoreHighlightsHidden(false);
		focusFindingRef.current = null;
		initialFindingRef.current = null;
		setZoomTarget(1);
		setDocumentZoom(1);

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
	}, [onTextError, onTextReady, pdfId, pdfUrl, setDocumentZoom, setZoomTarget]);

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
						className={`flex w-full flex-col items-center gap-6 [direction:ltr] ${pdfChanged || !pdfTransitionReady ? "" : "transition-transform duration-200"}`}
						ref={documentRef}
					>
						{Array.from(
							{ length: document.numPages },
							(_, index) => index + 1
						).map((pageNumber) => (
							<PdfPage
								activeFindingId={activeFindingId}
								document={document}
								expandedFindingId={expandedFindingId}
								findingNumbers={findingNumbers}
								findings={findings}
								ignoreHighlightsHidden={ignoreHighlightsHidden}
								key={pageNumber}
								onCollapseFinding={collapseFinding}
								onExpandFinding={expandFinding}
								onIgnoreHoverChange={onIgnoreHoverChange}
								onNextFinding={nextFinding}
								onPageReady={markPageReady}
								onSelectFinding={selectFinding}
								pageNumber={pageNumber}
								segments={
									pages.find((page) => page.pageNumber === pageNumber)
										?.segments ?? []
								}
								showHighlights={showHighlights}
							/>
						))}
					</div>
				) : (
					<div className="flex h-full items-center justify-center text-sm text-white/45 [direction:ltr]">
						Loading PDF…
					</div>
				)}
			</ReactLenis>
			{progressError ? (
				<p className="absolute right-4 bottom-4 rounded-md bg-red-950 px-3 py-2 text-red-200 text-xs shadow-lg">
					{progressError}
				</p>
			) : null}
		</section>
	);
}

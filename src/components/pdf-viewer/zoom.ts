export const MAX_ZOOM = 2.5;
export const MIN_ZOOM = 0.6;

export function getNextZoom(current: number, deltaY: number) {
	return Math.min(
		MAX_ZOOM,
		Math.max(MIN_ZOOM, current * Math.exp(-deltaY * 0.01))
	);
}

export function getSmoothedZoom(current: number, target: number) {
	const next = current + (target - current) * 0.28;
	return Math.abs(target - next) < 0.001 ? target : next;
}

export function getFindingFitZoom(viewerWidth: number, rootFontSize: number) {
	const availablePageWidth = viewerWidth / rootFontSize - 21.75;
	return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, availablePageWidth / 42));
}

export function getFindingTargetZoom(current: number, fit: number) {
	return current < fit * 0.75 ? Math.min(1, fit) : Math.min(current, fit);
}

export function getAnchoredScroll(
	anchor: number,
	scrollHeight: number,
	viewportY: number
) {
	return Math.max(0, anchor * scrollHeight - viewportY);
}

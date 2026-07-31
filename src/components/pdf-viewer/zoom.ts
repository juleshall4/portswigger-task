export function getNextZoom(current: number, deltaY: number) {
	return Math.min(2.5, Math.max(0.6, current * Math.exp(-deltaY * 0.01)));
}

export function getSmoothedZoom(current: number, target: number) {
	const next = current + (target - current) * 0.2;
	return Math.abs(target - next) < 0.001 ? target : next;
}

export function getAnchoredScroll(
	anchor: number,
	scrollHeight: number,
	viewportY: number
) {
	return Math.max(0, anchor * scrollHeight - viewportY);
}

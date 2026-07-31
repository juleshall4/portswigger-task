export function getNextZoom(current: number, deltaY: number) {
	return Math.min(2.5, Math.max(0.6, current * Math.exp(-deltaY * 0.01)));
}

export const MIN_SIDEBAR_WIDTH = 256;

export function getSidebarWidth(pointerX: number, viewportWidth: number) {
	const maximum = Math.max(
		MIN_SIDEBAR_WIDTH,
		Math.min(512, viewportWidth * 0.45)
	);
	return Math.min(maximum, Math.max(MIN_SIDEBAR_WIDTH, pointerX));
}

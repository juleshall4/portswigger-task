import { RiAddLine, RiSubtractLine } from "@remixicon/react";
import { MAX_ZOOM, MIN_ZOOM } from "./zoom";

interface ZoomControlsProps {
	onZoomIn: () => void;
	onZoomOut: () => void;
	zoom: number;
}

export function ZoomControls({ onZoomIn, onZoomOut, zoom }: ZoomControlsProps) {
	return (
		<div className="flex items-center rounded-md bg-white/4 p-0.5">
			<button
				aria-label="Zoom out"
				className="icon-tooltip relative flex size-7 cursor-pointer items-center justify-center rounded text-white/55 transition hover:bg-white/8 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
				data-tooltip="Zoom out"
				disabled={zoom <= MIN_ZOOM}
				onClick={onZoomOut}
				type="button"
			>
				<RiSubtractLine aria-hidden="true" className="size-4" />
			</button>
			<span className="w-11 text-center text-white/65 text-xs">
				{Math.round(zoom * 100)}%
			</span>
			<button
				aria-label="Zoom in"
				className="icon-tooltip relative flex size-7 cursor-pointer items-center justify-center rounded text-white/55 transition hover:bg-white/8 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
				data-tooltip="Zoom in"
				disabled={zoom >= MAX_ZOOM}
				onClick={onZoomIn}
				type="button"
			>
				<RiAddLine aria-hidden="true" className="size-4" />
			</button>
		</div>
	);
}

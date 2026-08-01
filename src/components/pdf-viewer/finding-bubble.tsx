import { RiArrowRightLine } from "@remixicon/react";
import {
	type CSSProperties,
	type FocusEvent,
	type KeyboardEvent,
	type MouseEvent,
	useCallback,
} from "react";
import type { ContractFinding, TextSegment } from "../pdf-review/types";

export interface FindingHighlight {
	finding: ContractFinding;
	segments: TextSegment[];
}

export type FindingBubblePlacement = "above" | "below" | "left" | "right";

const segmentIdPattern = /^p(\d+)-s(\d+)$/;

function compareSegmentIds(left: string, right: string) {
	const leftMatch = segmentIdPattern.exec(left);
	const rightMatch = segmentIdPattern.exec(right);
	if (!(leftMatch && rightMatch)) {
		return 0;
	}
	return (
		Number(leftMatch[1]) - Number(rightMatch[1]) ||
		Number(leftMatch[2]) - Number(rightMatch[2])
	);
}

export function getBubbleFindings(
	highlights: FindingHighlight[],
	findingNumbers: ReadonlyMap<string, number>
) {
	return highlights
		.filter(
			({ finding }) =>
				finding.category === "look" && findingNumbers.has(finding.id)
		)
		.sort(
			(left, right) =>
				(findingNumbers.get(left.finding.id) ?? 0) -
				(findingNumbers.get(right.finding.id) ?? 0)
		);
}

export function getBubbleAnchor(segments: TextSegment[]) {
	return [...segments].sort(
		(left, right) =>
			left.page - right.page ||
			left.rect.top - right.rect.top ||
			left.rect.left - right.rect.left
	)[0];
}

export function isBubbleAnchor(
	finding: ContractFinding,
	segments: TextSegment[]
) {
	const [firstSegmentId] = [...finding.segmentIds].sort(compareSegmentIds);
	return getBubbleAnchor(segments)?.id === firstSegmentId;
}

interface FindingBubbleProps {
	finding: ContractFinding;
	findingCount: number;
	findingIndex: number;
	onCollapse: (findingId: string) => void;
	onNext: (findingId: string) => void;
	onOpen: (findingId: string) => void;
	onSelect: (findingId: string, target?: HTMLElement) => void;
	open: boolean;
	placement: FindingBubblePlacement;
	style: CSSProperties;
}

export function FindingBubble({
	finding,
	findingCount,
	findingIndex,
	onCollapse,
	onNext,
	onOpen,
	onSelect,
	open,
	placement,
	style,
}: FindingBubbleProps) {
	const selectFinding = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			onSelect(finding.id, event.currentTarget);
		},
		[finding.id, onSelect]
	);
	const handleKeyDown = useCallback(
		(event: KeyboardEvent<HTMLFieldSetElement>) => {
			if (event.key === "Escape") {
				event.preventDefault();
				onCollapse(finding.id);
			}
		},
		[finding.id, onCollapse]
	);
	const openFinding = useCallback(() => {
		onOpen(finding.id);
	}, [finding.id, onOpen]);
	const handleFocus = useCallback(
		(event: FocusEvent<HTMLFieldSetElement>) => {
			if (
				event.target instanceof globalThis.HTMLElement &&
				event.target.matches(":focus-visible")
			) {
				openFinding();
			}
		},
		[openFinding]
	);
	const nextFinding = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			event.preventDefault();
			event.stopPropagation();
			onNext(finding.id);
		},
		[finding.id, onNext]
	);
	let panelPosition = "top-[calc(100%_+_0.25rem)] left-1/2 -translate-x-1/2";
	let panelOrigin = "origin-top";
	if (placement === "right") {
		panelPosition = "left-[calc(100%_+_0.25rem)] top-1/2 -translate-y-1/2";
		panelOrigin = "origin-left";
	} else if (placement === "left") {
		panelPosition = "right-[calc(100%_+_0.25rem)] top-1/2 -translate-y-1/2";
		panelOrigin = "origin-right";
	} else if (placement === "above") {
		panelPosition = "bottom-[calc(100%_+_0.25rem)] left-1/2 -translate-x-1/2";
		panelOrigin = "origin-bottom";
	}

	return (
		<>
			{/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the fieldset groups the bubble keyboard interaction surface */}
			<fieldset
				className="pointer-events-auto absolute z-30 min-w-0 border-0 p-0"
				data-finding-bubble={finding.id}
				onFocus={handleFocus}
				onKeyDown={handleKeyDown}
				style={{
					...style,
					zoom: "calc(var(--pdf-ui-scale, 1) * var(--pdf-bubble-scale, 1))",
				}}
			>
				<button
					aria-controls={`finding-bubble-content-${finding.id}`}
					aria-expanded={open}
					aria-label={`Finding ${findingIndex}: ${finding.title}`}
					className={`flex size-6 cursor-pointer items-center justify-center rounded-full border-2 border-white/90 bg-sky-500 font-bold text-[10px] text-white shadow-lg transition-[transform,background-color] duration-200 ease-in-out hover:scale-110 hover:bg-sky-400 ${open ? "scale-110" : ""}`}
					data-finding-bubble-trigger={finding.id}
					id={`finding-anchor-${finding.id}`}
					onClick={selectFinding}
					type="button"
				>
					{findingIndex}
				</button>
				<div
					aria-hidden={!open}
					className={`${open ? "pointer-events-auto" : "pointer-events-none"} absolute z-30 ${panelPosition}`}
				>
					<div
						className={`w-52 min-w-0 rounded-md border border-white/10 bg-surface-secondary p-2.5 text-white shadow-xl transition-transform duration-200 ease-in-out ${panelOrigin} ${open ? "scale-100" : "scale-0"}`}
						id={`finding-bubble-content-${finding.id}`}
						style={{
							zoom: "calc(var(--pdf-ui-scale, 1) * var(--pdf-bubble-scale, 1))",
						}}
					>
						{open ? (
							<>
								<p className="break-words font-medium text-[13px] text-white/80 leading-5">
									{finding.summary}
								</p>
								<div className="mt-2 flex items-center justify-between gap-2">
									<span className="text-[11px] text-white/45 tabular-nums">
										{findingIndex} of {findingCount}
									</span>
									<button
										aria-label="Next finding"
										className="flex size-6 cursor-pointer items-center justify-center rounded-md bg-white/5 text-white/55 transition hover:bg-white/10 hover:text-white"
										onClick={nextFinding}
										type="button"
									>
										<RiArrowRightLine aria-hidden="true" className="size-3.5" />
									</button>
								</div>
							</>
						) : null}
					</div>
				</div>
			</fieldset>
		</>
	);
}

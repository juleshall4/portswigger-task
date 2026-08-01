import { RiArrowRightLine, RiPencilLine } from "@remixicon/react";
import {
	type CSSProperties,
	type FocusEvent,
	type KeyboardEvent,
	type MouseEvent,
	useCallback,
	useState,
} from "react";
import type { ContractFinding, TextSegment } from "../pdf-review/types";
import { FindingNoteEditor } from "./finding-note-editor";

export interface FindingHighlight {
	finding: ContractFinding;
	segments: TextSegment[];
}

export type FindingBubblePlacement = "above" | "below" | "left" | "right";

const bubblePanelPositions: Record<
	FindingBubblePlacement,
	{ origin: string; position: string }
> = {
	above: {
		origin: "origin-bottom",
		position: "bottom-[calc(100%_+_0.25rem)] left-1/2 -translate-x-1/2",
	},
	below: {
		origin: "origin-top",
		position: "top-[calc(100%_+_0.25rem)] left-1/2 -translate-x-1/2",
	},
	left: {
		origin: "origin-right",
		position: "right-[calc(100%_+_0.25rem)] top-1/2 -translate-y-1/2",
	},
	right: {
		origin: "origin-left",
		position: "left-[calc(100%_+_0.25rem)] top-1/2 -translate-y-1/2",
	},
};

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
	note: string;
	onCollapse: (findingId: string) => void;
	onNext: (findingId: string) => void;
	onOpen: (findingId: string) => void;
	onSaveNote: (findingId: string, note: string) => void;
	onSelect: (findingId: string, target?: HTMLElement) => void;
	open: boolean;
	placement: FindingBubblePlacement;
	style: CSSProperties;
}

export function FindingBubble({
	finding,
	findingCount,
	findingIndex,
	note,
	onCollapse,
	onNext,
	onOpen,
	onSaveNote,
	onSelect,
	open,
	placement,
	style,
}: FindingBubbleProps) {
	const [noteEditing, setNoteEditing] = useState(false);
	const selectFinding = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			onSelect(finding.id, event.currentTarget);
		},
		[finding.id, onSelect]
	);
	const editNote = useCallback(() => setNoteEditing(true), []);
	const closeNoteEditor = useCallback(() => setNoteEditing(false), []);
	const saveNote = useCallback(
		(nextNote: string) => onSaveNote(finding.id, nextNote),
		[finding.id, onSaveNote]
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
	const { origin: panelOrigin, position: panelPosition } =
		bubblePanelPositions[placement];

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
								{note && !noteEditing ? (
									<div className="mt-2 mb-2">
										<p className="truncate text-[11px] text-white/55">{note}</p>
									</div>
								) : null}
								<div
									className={`grid grid-cols-[2rem_1fr_2rem] items-center gap-1.5 ${note && !noteEditing ? "mt-0" : "mt-2"}`}
								>
									<button
										aria-expanded={noteEditing}
										aria-label={noteEditing ? "Close note editor" : "Add note"}
										className="icon-tooltip relative flex size-7 cursor-pointer items-center justify-center rounded bg-white/5 text-white/55 transition hover:bg-white/10 hover:text-white"
										data-tooltip={noteEditing ? "Close" : "Add Note"}
										data-tooltip-side="top"
										onClick={noteEditing ? closeNoteEditor : editNote}
										type="button"
									>
										<RiPencilLine aria-hidden="true" className="size-3.5" />
									</button>
									<span className="text-center text-[11px] text-white/45 tabular-nums">
										{findingIndex} of {findingCount}
									</span>
									<button
										aria-label="Next finding"
										className="icon-tooltip relative flex size-7 cursor-pointer items-center justify-center rounded bg-white/5 text-white/55 transition hover:bg-white/10 hover:text-white"
										data-tooltip="Next finding"
										data-tooltip-side="top"
										onClick={nextFinding}
										type="button"
									>
										<RiArrowRightLine aria-hidden="true" className="size-4" />
									</button>
								</div>
								{noteEditing ? (
									<FindingNoteEditor
										note={note}
										onClose={closeNoteEditor}
										onSave={saveNote}
									/>
								) : null}
							</>
						) : null}
					</div>
				</div>
			</fieldset>
		</>
	);
}

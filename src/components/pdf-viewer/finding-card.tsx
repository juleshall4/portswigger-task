import { RiArrowDownLine, RiArrowUpLine } from "@remixicon/react";
import {
	type ChangeEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import type { ContractFinding } from "../pdf-review/types";

interface FindingCardProps {
	className?: string;
	finding: ContractFinding;
	findingCount: number;
	findingIndex: number;
	note: string;
	onNext: () => void;
	onPrevious: () => void;
	onSaveNote: (findingId: string, note: string) => void;
}

export function FindingCard({
	className = "",
	finding,
	findingCount,
	findingIndex,
	note,
	onNext,
	onPrevious,
	onSaveNote,
}: FindingCardProps) {
	const [draftNote, setDraftNote] = useState(note);
	const [contentVisible, setContentVisible] = useState(true);
	const previousFindingId = useRef(finding.id);
	useEffect(() => setDraftNote(note), [note]);
	useEffect(() => {
		if (previousFindingId.current === finding.id) {
			return;
		}
		previousFindingId.current = finding.id;
		setContentVisible(false);
		const frame = globalThis.requestAnimationFrame(() =>
			setContentVisible(true)
		);
		return () => globalThis.cancelAnimationFrame(frame);
	}, [finding.id]);
	const saveNote = useCallback(
		() => onSaveNote(finding.id, draftNote),
		[draftNote, finding.id, onSaveNote]
	);
	const changeNote = useCallback(
		(event: ChangeEvent<HTMLTextAreaElement>) =>
			setDraftNote(event.target.value),
		[]
	);
	return (
		<div
			className={`pointer-events-auto w-64 rounded-md bg-surface-secondary p-3 text-white shadow-xl ${className}`}
			id={`finding-card-${finding.id}`}
		>
			<div
				className={`transition-opacity duration-200 ease-in-out ${contentVisible ? "opacity-100" : "opacity-0"}`}
			>
				<p className="m-1 text-sm text-white/80 leading-5">{finding.summary}</p>
				<textarea
					aria-label="Note"
					className="mt-3 min-h-16 w-full resize-y rounded-md bg-white/5 px-2 py-1.5 text-white/75 text-xs outline-none placeholder:text-white/30 focus:bg-white/8"
					maxLength={500}
					onBlur={saveNote}
					onChange={changeNote}
					placeholder="Add a note…"
					value={draftNote}
				/>
				<div className="mt-3 grid grid-cols-[2rem_1fr_2rem] items-center gap-1.5">
					<button
						aria-label="Previous finding"
						className="icon-tooltip flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md bg-white/5 text-white/45 transition hover:bg-white/10 hover:text-white"
						data-tooltip="Previous finding"
						data-tooltip-side="top"
						onClick={onPrevious}
						type="button"
					>
						<RiArrowUpLine aria-hidden="true" className="size-4" />
					</button>
					<span className="text-center text-[11px] text-white/45 tabular-nums">
						{findingIndex} of {findingCount}
					</span>
					<button
						aria-label="Next finding"
						className="icon-tooltip flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md bg-white/5 text-white/45 transition hover:bg-white/10 hover:text-white"
						data-tooltip="Next finding"
						data-tooltip-side="top"
						onClick={onNext}
						type="button"
					>
						<RiArrowDownLine aria-hidden="true" className="size-4" />
					</button>
				</div>
			</div>
		</div>
	);
}

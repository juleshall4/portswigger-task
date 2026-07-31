import {
	RiArrowDownLine,
	RiArrowUpLine,
	RiCheckboxCircleLine,
} from "@remixicon/react";
import { type CSSProperties, type MouseEvent, useCallback } from "react";
import type { ContractFinding } from "../pdf-review/types";

interface FindingCardProps {
	className?: string;
	completed: boolean;
	finding: ContractFinding;
	onApprove: (findingId: string) => void;
	onNext: () => void;
	onPrevious: () => void;
	style?: CSSProperties;
}

export function FindingCard({
	className = "",
	completed,
	finding,
	onApprove,
	onNext,
	onPrevious,
	style,
}: FindingCardProps) {
	const approve = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const { findingId } = event.currentTarget.dataset;
			if (findingId) {
				onApprove(findingId);
			}
		},
		[onApprove]
	);

	return (
		<div
			className={`pointer-events-auto absolute z-30 w-64 rounded-md bg-surface-secondary p-3 text-white shadow-xl ${className}`}
			style={style}
		>
			<p className="m-1 text-sm text-white/80 leading-5">{finding.summary}</p>
			<div className="mt-3 grid grid-cols-[2rem_1fr_2rem] gap-1.5">
				<button
					aria-label="Previous finding"
					className="icon-tooltip flex items-center justify-center rounded-md bg-white/5 text-white/45 transition hover:bg-white/10 hover:text-white"
					data-tooltip="Previous finding"
					data-tooltip-side="top"
					onClick={onPrevious}
					type="button"
				>
					<RiArrowUpLine aria-hidden="true" className="size-4" />
				</button>
				<button
					aria-pressed={completed}
					className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 font-medium text-xs transition ${completed ? "bg-emerald-300/15 text-emerald-200" : "bg-white/8 text-white/70 hover:bg-white/12 hover:text-white"}`}
					data-finding-id={finding.id}
					onClick={approve}
					type="button"
				>
					{completed ? "Acknowledged" : "Acknowledge"}
					<RiCheckboxCircleLine aria-hidden="true" className="size-4" />
				</button>
				<button
					aria-label="Next finding"
					className="icon-tooltip flex items-center justify-center rounded-md bg-white/5 text-white/45 transition hover:bg-white/10 hover:text-white"
					data-tooltip="Next finding"
					data-tooltip-side="top"
					onClick={onNext}
					type="button"
				>
					<RiArrowDownLine aria-hidden="true" className="size-4" />
				</button>
			</div>
		</div>
	);
}

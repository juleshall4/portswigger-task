import { type CSSProperties, type MouseEvent, useCallback } from "react";
import type { ContractFinding } from "../pdf-review/types";

interface FindingNoticeProps {
	className?: string;
	completed: boolean;
	finding: ContractFinding;
	onToggle: (findingId: string) => void;
	opensLeft?: boolean;
	style?: CSSProperties;
}

export function FindingNotice({
	className = "",
	completed,
	finding,
	onToggle,
	opensLeft = false,
	style,
}: FindingNoticeProps) {
	const toggle = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const { findingId } = event.currentTarget.dataset;
			if (findingId) {
				onToggle(findingId);
			}
		},
		[onToggle]
	);

	return (
		<div
			className={`group/notice pointer-events-auto z-20 size-5 ${className}`}
			style={style}
		>
			<button
				aria-label={completed ? finding.title : `Review: ${finding.title}`}
				className={`flex size-5 items-center justify-center rounded-full font-bold text-[10px] text-black shadow ${completed ? "bg-emerald-300" : "bg-amber-300"}`}
				type="button"
			>
				{completed ? "✓" : "!"}
			</button>
			<div
				className={`invisible absolute top-0 w-56 rounded-md bg-surface-tertiary p-3 text-white opacity-0 shadow-xl transition group-focus-within/notice:visible group-focus-within/notice:opacity-100 group-hover/notice:visible group-hover/notice:opacity-100 ${opensLeft ? "right-7" : "left-7"}`}
			>
				<p className="text-[10px] text-white/40 uppercase tracking-wide">
					Could be
				</p>
				<p className="mt-1 text-sm leading-5">{finding.title}</p>
				<button
					className="mt-3 w-full rounded bg-white px-2 py-1.5 font-medium text-black text-xs hover:bg-white/85"
					data-finding-id={finding.id}
					onClick={toggle}
					type="button"
				>
					{completed ? "Mark as not complete" : "Mark as complete"}
				</button>
			</div>
		</div>
	);
}

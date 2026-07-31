import { RiErrorWarningFill } from "@remixicon/react";
import { type CSSProperties, type MouseEvent, useCallback } from "react";
import type { ContractFinding } from "../pdf-review/types";

interface FindingNoticeProps {
	className?: string;
	completed: boolean;
	finding: ContractFinding;
	onSelect: (findingId: string) => void;
	style?: CSSProperties;
}

export function FindingNotice({
	className = "",
	completed,
	finding,
	onSelect,
	style,
}: FindingNoticeProps) {
	const select = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const { findingId } = event.currentTarget.dataset;
			if (findingId) {
				onSelect(findingId);
			}
		},
		[onSelect]
	);

	return (
		<div
			className={`group/notice pointer-events-auto z-20 size-5 ${className}`}
			data-finding-interaction
			id={`finding-anchor-${finding.id}`}
			style={style}
		>
			<button
				aria-label={completed ? finding.title : `Review: ${finding.title}`}
				className={`flex size-5 cursor-pointer items-center justify-center rounded-full font-bold text-[10px] ${completed ? "bg-emerald-300 text-black shadow" : "text-amber-400"}`}
				data-finding-id={finding.id}
				onClick={select}
				type="button"
			>
				{completed ? (
					"✓"
				) : (
					<RiErrorWarningFill aria-hidden="true" className="size-5" />
				)}
			</button>
		</div>
	);
}

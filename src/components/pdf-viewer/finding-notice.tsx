import { RiCheckLine, RiErrorWarningFill } from "@remixicon/react";
import { type CSSProperties, type MouseEvent, useCallback } from "react";
import type { ContractFinding } from "../pdf-review/types";

interface FindingNoticeProps {
	anchor?: boolean;
	className?: string;
	finding: ContractFinding;
	onSelect: (findingId: string) => void;
	reviewed: boolean;
	style?: CSSProperties;
}

export function FindingNotice({
	anchor = true,
	className = "",
	finding,
	onSelect,
	reviewed,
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
			id={anchor ? `finding-anchor-${finding.id}` : undefined}
			style={style}
		>
			<button
				aria-label={
					reviewed ? `Reviewed: ${finding.title}` : `Review: ${finding.title}`
				}
				className={`flex size-5 cursor-pointer items-center justify-center rounded-full font-bold text-[10px] ${reviewed ? "text-white/40" : "text-amber-400"}`}
				data-finding-id={finding.id}
				onClick={select}
				type="button"
			>
				{reviewed ? (
					<RiCheckLine aria-hidden="true" className="size-4" />
				) : (
					<RiErrorWarningFill aria-hidden="true" className="size-5" />
				)}
			</button>
		</div>
	);
}

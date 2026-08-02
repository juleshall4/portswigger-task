import { RiBugLine } from "@remixicon/react";
import { useCallback } from "react";
import { exportDebugNotes } from "./export-debug-notes";
import type { AnalysisDebugReport } from "./types";

interface DebugNotesButtonProps {
	documentName?: string;
	report: AnalysisDebugReport | null;
}

export function DebugNotesButton({
	documentName,
	report,
}: DebugNotesButtonProps) {
	const enabled = Boolean(documentName && report);
	const download = useCallback(() => {
		if (documentName && report) {
			exportDebugNotes(documentName, report);
		}
	}, [documentName, report]);
	if (!documentName) {
		return null;
	}

	return (
		<button
			aria-label="Download debug notes"
			className={`ml-1 flex h-8 items-center gap-1.5 rounded-md px-2.5 font-medium text-xs transition ${enabled ? "cursor-pointer bg-white/6 text-white/65 hover:bg-white/12 hover:text-white" : "cursor-not-allowed bg-white/6 text-white/30"}`}
			disabled={!enabled}
			onClick={download}
			type="button"
		>
			Debug Notes
			<RiBugLine aria-hidden="true" className="size-3.5" />
		</button>
	);
}

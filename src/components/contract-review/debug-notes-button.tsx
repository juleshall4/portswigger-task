import { RiBugLine } from "@remixicon/react";
import { useCallback, useState } from "react";
import { exportDebugNotes } from "./export-debug-notes";
import type { AnalysisDebugContext, AnalysisDebugReport } from "./types";

interface DebugNotesButtonProps {
	context: AnalysisDebugContext | null;
	documentName?: string;
	onGenerate: () => Promise<AnalysisDebugReport | null>;
	report: AnalysisDebugReport | null;
}

export function DebugNotesButton({
	context,
	documentName,
	onGenerate,
	report,
}: DebugNotesButtonProps) {
	const [generating, setGenerating] = useState(false);
	const enabled = Boolean(documentName && (context || report));
	const download = useCallback(async () => {
		if (!(documentName && enabled) || generating) {
			return;
		}

		setGenerating(true);
		try {
			const nextReport = report ?? (await onGenerate());
			if (nextReport) {
				await exportDebugNotes(documentName, nextReport);
			}
		} finally {
			setGenerating(false);
		}
	}, [documentName, enabled, generating, onGenerate, report]);
	if (!documentName) {
		return null;
	}

	return (
		<button
			aria-busy={generating}
			aria-label={
				generating ? "Generating debug notes" : "Download debug notes"
			}
			className={`ml-1 flex h-8 items-center gap-1.5 rounded-md px-2.5 font-medium text-xs transition ${enabled && !generating ? "cursor-pointer bg-white/6 text-white/65 hover:bg-white/12 hover:text-white" : "cursor-not-allowed bg-white/6 text-white/30"}`}
			disabled={!enabled || generating}
			onClick={download}
			type="button"
		>
			{generating ? "Generating…" : "Debug Notes"}
			<RiBugLine aria-hidden="true" className="size-3.5" />
		</button>
	);
}

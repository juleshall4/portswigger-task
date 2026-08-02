import type { AnalysisDebugReport } from "./types";

const fileExtensionPattern = /\.[^.]+$/;

function getSafeFileName(documentName: string) {
	const baseName = documentName.replace(fileExtensionPattern, "");
	const safeName = baseName
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return `${safeName || "contract"}-debug-notes.json`;
}

export function exportDebugNotes(
	documentName: string,
	report: AnalysisDebugReport
) {
	const blob = new Blob([JSON.stringify(report, null, 2)], {
		type: "application/json",
	});
	const url = URL.createObjectURL(blob);
	const link = globalThis.document.createElement("a");
	link.href = url;
	link.download = getSafeFileName(documentName);
	globalThis.document.body.append(link);
	link.click();
	link.remove();
	globalThis.setTimeout(() => URL.revokeObjectURL(url), 0);
}

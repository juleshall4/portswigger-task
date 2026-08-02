import type {
	AnalysisDebugContext,
	AnalysisDebugReport,
	ContractAnalysis,
	ReviewProgress,
} from "../components/contract-review/types";

interface SessionAnalysis {
	analysis: ContractAnalysis;
	debugContext: AnalysisDebugContext;
	debugReport: AnalysisDebugReport | null;
}

const analyses = new Map<string, SessionAnalysis>();
const progress = new Map<string, ReviewProgress>();

export async function loadStoredAnalysis(documentId: string) {
	return await Promise.resolve(analyses.get(documentId) ?? null);
}

export async function saveStoredAnalysis(
	documentId: string,
	analysis: ContractAnalysis,
	debugContext: AnalysisDebugContext,
	debugReport: AnalysisDebugReport | null
) {
	analyses.set(documentId, {
		analysis,
		debugContext,
		debugReport,
	});
	await Promise.resolve();
}

export async function loadReviewProgress(documentId: string) {
	return await Promise.resolve(progress.get(documentId) ?? null);
}

export async function saveReviewProgress(
	documentId: string,
	nextProgress: ReviewProgress
) {
	progress.set(documentId, nextProgress);
	await Promise.resolve();
}

export function clearSessionData() {
	analyses.clear();
	progress.clear();
}

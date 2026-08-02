export type FindingCategory = "ignore" | "look";

const segmentIdPattern = /^p(\d+)-s(\d+)$/;

export function getSegmentPosition(id: string) {
	const match = segmentIdPattern.exec(id);
	return match ? ([Number(match[1]), Number(match[2])] as const) : null;
}

export interface TextSegment {
	id: string;
	page: number;
	rect: {
		height: number;
		left: number;
		top: number;
		width: number;
	};
	text: string;
}

export interface ContractPage {
	pageNumber: number;
	segments: TextSegment[];
}

export interface ContractFinding {
	category: FindingCategory;
	id: string;
	quote: string;
	segmentIds: string[];
	summary: string;
	title: string;
}

export interface ContractAnalysis {
	findings: ContractFinding[];
	revision: string;
}

export interface ReviewProgress {
	notes: Record<string, string>;
	revision: string;
}

export type AnalysisStatus =
	| "analyzing"
	| "complete"
	| "error"
	| "extracting"
	| "idle"
	| "ready";

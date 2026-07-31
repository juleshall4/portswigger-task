export type FindingCategory =
	| "boilerplate"
	| "commercial"
	| "missing"
	| "review";

export type FindingSeverity = "high" | "low" | "medium";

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
	explanation: string;
	id: string;
	quote: string;
	segmentIds: string[];
	severity: FindingSeverity;
	suggestion: string;
	title: string;
}

export interface ContractAnalysis {
	findings: ContractFinding[];
	summary: string;
}

export type AnalysisStatus =
	| "analyzing"
	| "complete"
	| "error"
	| "extracting"
	| "idle";

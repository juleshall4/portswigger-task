export type FindingCategory =
	| "boilerplate"
	| "commercial"
	| "common_variation"
	| "attention";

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
	title: string;
}

export interface ContractAnalysis {
	findings: ContractFinding[];
}

export type AnalysisStatus =
	| "analyzing"
	| "complete"
	| "error"
	| "extracting"
	| "idle"
	| "ready";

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

export type AnalysisDebugJsonValue =
	| AnalysisDebugJsonValue[]
	| { [key: string]: AnalysisDebugJsonValue }
	| boolean
	| null
	| number
	| string;

export interface AnalysisDebugUsage {
	inputTokens: number | null;
	outputTokens: number | null;
	reasoningTokens: number | null;
	totalTokens: number | null;
}

export interface AnalysisDebugClassification {
	category: FindingCategory;
	chunkIndex: number;
	id: string;
	reason: string;
	segmentIds: string[];
}

export interface AnalysisDebugCandidate {
	chunkIndex: number;
	classificationId: string;
	id: string;
	reason: string;
	segmentIds: string[];
}

export interface AnalysisDebugDecision {
	candidateIds: string[];
	decision: "discard" | "retain";
	findingId: string | null;
	reason: string;
}

export interface AnalysisDebugDecisionTarget {
	candidateIds: string[];
	decision: "discard" | "retain";
	findingId: string | null;
}

export interface AnalysisDebugSegment {
	candidateCategory: FindingCategory;
	candidateId: string | null;
	candidateReason: string;
	classificationId: string;
	finalFindingId: string | null;
	id: string;
	pageNumber: number;
	text: string;
}

export interface AnalysisDebugChunk {
	classifications: AnalysisDebugClassification[];
	durationMs: number;
	index: number;
	requestId: string | null;
	segmentIds: string[];
	total: number;
	usage: AnalysisDebugUsage;
}

export interface AnalysisDebugStage {
	durationMs: number;
	model: string;
	promptVersion: string;
	reasoningEffort: "low" | "medium";
	requestId: string | null;
	usage: AnalysisDebugUsage;
}

export interface AnalysisDebugContext {
	analysisRevision: string;
	candidateStage: AnalysisDebugStage & {
		chunks: AnalysisDebugChunk[];
	};
	candidates: AnalysisDebugCandidate[];
	decisionTargets: AnalysisDebugDecisionTarget[];
	documentName: string;
	durationMs: number;
	finalAnalysis: ContractAnalysis;
	generatedAt: string;
	initialAdjudicationStage: AnalysisDebugStage | null;
	segments: AnalysisDebugSegment[];
	version: 2;
}

export interface AnalysisDebugReport extends AnalysisDebugContext {
	adjudicationStage: {
		candidates: AnalysisDebugCandidate[];
		decisions: AnalysisDebugDecision[];
		durationMs: number;
		model: string;
		output: AnalysisDebugJsonValue;
		promptVersion: string;
		reasoningEffort: "low" | "medium";
		requestId: string | null;
		usage: AnalysisDebugUsage;
	} | null;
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

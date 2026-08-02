import { createMarkdownPdf } from "./markdown-pdf";
import type {
	AnalysisDebugCandidate,
	AnalysisDebugReport,
	AnalysisDebugSegment,
	AnalysisDebugUsage,
} from "./types";

const fileExtensionPattern = /\.[^.]+$/;
const whitespacePattern = /\s+/g;
const quoteCharacterLimit = 800;

function cleanText(value: string) {
	return value.replace(whitespacePattern, " ").trim();
}

function shortenQuote(value: string) {
	const quote = cleanText(value);
	return quote.length > quoteCharacterLimit
		? `${quote.slice(0, quoteCharacterLimit - 1)}…`
		: quote || "n/a";
}

function formatQuote(value: string) {
	return `> ${shortenQuote(value)}`;
}

function formatNumber(value: number | null | undefined) {
	return value === null || value === undefined ? "n/a" : value.toLocaleString();
}

function formatUsage(usage: AnalysisDebugUsage | undefined) {
	if (!usage) {
		return "n/a";
	}

	return [
		`input ${formatNumber(usage.inputTokens)}`,
		`output ${formatNumber(usage.outputTokens)}`,
		`reasoning ${formatNumber(usage.reasoningTokens)}`,
		`total ${formatNumber(usage.totalTokens)}`,
	].join(", ");
}

function formatPages(
	segmentIds: string[],
	segmentsById: Map<string, AnalysisDebugSegment>
) {
	const pages = [
		...new Set(
			segmentIds
				.map((id) => segmentsById.get(id)?.pageNumber)
				.filter((page): page is number => page !== undefined)
		),
	].sort((a, b) => a - b);
	return pages.length ? pages.map((page) => `Page ${page}`).join(", ") : "n/a";
}

function getSourceQuote(
	segmentIds: string[],
	segmentsById: Map<string, AnalysisDebugSegment>
) {
	return segmentIds
		.map((id) => segmentsById.get(id)?.text ?? "")
		.filter(Boolean)
		.join(" ");
}

function getCandidateReason(
	candidate: AnalysisDebugCandidate | undefined,
	segmentsById: Map<string, AnalysisDebugSegment>
) {
	if (candidate?.reason) {
		return cleanText(candidate.reason);
	}

	return (
		candidate?.segmentIds
			.map((id) => segmentsById.get(id)?.candidateReason ?? "")
			.find(Boolean) ?? "No Luna reason recorded."
	);
}

function getSafeFileName(documentName: string) {
	const baseName = documentName.replace(fileExtensionPattern, "");
	const safeName = baseName
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return `${safeName || "contract"}-debug-notes.pdf`;
}

function createMarkdown(documentName: string, report: AnalysisDebugReport) {
	const segmentsById = new Map(
		report.segments.map((segment) => [segment.id, segment])
	);
	const { adjudicationStage: stage, candidates, finalAnalysis } = report;
	const decisions = stage ? stage.decisions : [];
	const findings = finalAnalysis.findings.filter(
		(finding) => finding.category === "look"
	);
	const discardedDecisions = decisions.filter(
		(decision) => decision.decision === "discard"
	);
	const classifiedSegments = report.segments.filter(
		(segment) => segment.classificationId !== "unknown"
	).length;
	const candidateById = new Map(
		candidates.map((candidate) => [candidate.id, candidate])
	);

	const lines = [
		"# Debug Notes",
		"",
		`**Document:** ${cleanText(documentName)}`,
		"",
		`**Generated:** ${report.generatedAt}`,
		"",
		`**Run duration:** ${report.durationMs} ms`,
		"",
		`**Analysis revision:** ${report.analysisRevision}`,
		"",
		"This report records the observable review decisions returned by the models. It is an evidence trace, not hidden chain-of-thought.",
		"",
		"## Run summary",
		"",
		`- Segments classified by Luna: ${classifiedSegments}/${report.segments.length}`,
		`- Luna candidate groups: ${candidates.length}`,
		`- Terra debug explanations: ${decisions.length}/${report.decisionTargets.length}`,
		`- Retained findings: ${findings.length}`,
		`- Discarded candidates: ${discardedDecisions.length}`,
		`- Boilerplate segments: ${report.segments.filter((segment) => segment.candidateCategory === "ignore").length}`,
		"",
		"## Model stages",
		"",
		"### Luna candidate classification",
		"",
		`- Model: ${report.candidateStage.model}`,
		`- Prompt: ${report.candidateStage.promptVersion}`,
		`- Reasoning effort: ${report.candidateStage.reasoningEffort}`,
		`- Duration: ${report.candidateStage.durationMs} ms`,
		`- Tokens: ${formatUsage(report.candidateStage.usage)}`,
	];

	if (report.initialAdjudicationStage) {
		lines.push(
			"",
			"### Initial Terra adjudication",
			"",
			`- Model: ${report.initialAdjudicationStage.model}`,
			`- Prompt: ${report.initialAdjudicationStage.promptVersion}`,
			`- Reasoning effort: ${report.initialAdjudicationStage.reasoningEffort}`,
			`- Duration: ${report.initialAdjudicationStage.durationMs} ms`,
			`- Tokens: ${formatUsage(report.initialAdjudicationStage.usage)}`
		);
	}

	if (stage) {
		lines.push(
			"",
			"### On-demand Terra explanation",
			"",
			`- Model: ${stage.model}`,
			`- Prompt: ${stage.promptVersion}`,
			`- Reasoning effort: ${stage.reasoningEffort}`,
			`- Duration: ${stage.durationMs} ms`,
			`- Tokens: ${formatUsage(stage.usage)}`
		);
	}

	for (const [index, finding] of findings.entries()) {
		const decision = decisions.find((item) => item.findingId === finding.id);
		const findingCandidates =
			decision?.candidateIds
				.map((id) => candidateById.get(id))
				.filter((candidate): candidate is AnalysisDebugCandidate =>
					Boolean(candidate)
				) ?? [];
		lines.push(
			"",
			`## Finding ${index + 1} — ${cleanText(finding.title)}`,
			"",
			`**Pages:** ${formatPages(finding.segmentIds, segmentsById)}`,
			"",
			"**Source quote:**",
			formatQuote(getSourceQuote(finding.segmentIds, segmentsById)),
			"",
			`**Summary:** ${cleanText(finding.summary)}`,
			"",
			"**Luna classification reasons:**",
			...(findingCandidates.length
				? findingCandidates.map(
						(candidate) =>
							`- \`${candidate.id}\`: ${getCandidateReason(candidate, segmentsById)}`
					)
				: ["- No candidate details recorded."]),
			"",
			`**Terra decision:** ${decision ? "Retained" : "Retained finding"}`,
			"",
			`**Terra rationale:** ${decision?.reason ?? "No Terra rationale recorded."}`
		);
	}

	if (discardedDecisions.length) {
		lines.push("", "## Discarded candidates", "");
		for (const decision of discardedDecisions) {
			const decisionCandidates = decision.candidateIds
				.map((id) => candidateById.get(id))
				.filter((candidate): candidate is AnalysisDebugCandidate =>
					Boolean(candidate)
				);
			const segmentIds = decisionCandidates.flatMap(
				(candidate) => candidate.segmentIds
			);
			lines.push(
				`### ${decision.candidateIds.map((id) => `Candidate ${id}`).join(", ")}`,
				"",
				`**Pages:** ${formatPages(segmentIds, segmentsById)}`,
				"",
				"**Source quote:**",
				formatQuote(getSourceQuote(segmentIds, segmentsById)),
				"",
				"**Luna classification reasons:**",
				...(decisionCandidates.length
					? decisionCandidates.map(
							(candidate) =>
								`- \`${candidate.id}\`: ${getCandidateReason(candidate, segmentsById)}`
						)
					: ["- No candidate details recorded."]),
				"",
				"**Terra decision:** Discarded",
				"",
				`**Terra rationale:** ${decision.reason}`,
				""
			);
		}
	}

	lines.push(
		"## Coverage",
		"",
		`Luna recorded a classification for ${classifiedSegments} of ${report.segments.length} segments. Every segment is included in the final analysis as either a review finding or boilerplate.`,
		`Terra returned an on-demand explanation for ${decisions.length} of ${report.decisionTargets.length} decision targets.`
	);

	return `${lines.join("\n")}\n`;
}

export async function createDebugNotesPdf(
	documentName: string,
	report: AnalysisDebugReport
) {
	return {
		bytes: await createMarkdownPdf(createMarkdown(documentName, report)),
		fileName: getSafeFileName(documentName),
	};
}

export async function exportDebugNotes(
	documentName: string,
	report: AnalysisDebugReport
) {
	const { bytes, fileName } = await createDebugNotesPdf(documentName, report);
	const blob = new Blob([bytes.slice().buffer as ArrayBuffer], {
		type: "application/pdf",
	});
	const url = URL.createObjectURL(blob);
	const link = globalThis.document.createElement("a");
	link.href = url;
	link.download = fileName;
	globalThis.document.body.append(link);
	link.click();
	link.remove();
	globalThis.setTimeout(() => URL.revokeObjectURL(url), 0);
}

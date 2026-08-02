import { useCallback, useEffect, useRef, useState } from "react";
import {
	loadStoredAnalysis,
	saveStoredAnalysis,
} from "../../storage/pdf-storage";
import type { QueuedPdf } from "../pdf-queue/types";
import {
	analyzeContract,
	generateDebugNotes as requestDebugNotes,
} from "./analyze-contract";
import type {
	AnalysisDebugContext,
	AnalysisDebugReport,
	AnalysisStatus,
	ContractAnalysis,
	ContractPage,
} from "./types";

interface AnalysisResult {
	analysis: ContractAnalysis;
	debugContext: AnalysisDebugContext | null;
	debugReport: AnalysisDebugReport | null;
	storageError: string | null;
}

const pendingAnalyses = new Map<string, Promise<AnalysisResult>>();
const cachedAnalyses = new Map<string, AnalysisResult>();

async function getAnalysis(
	pdf: Pick<QueuedPdf, "id" | "name">,
	pages: ContractPage[]
) {
	const cachedAnalysis = cachedAnalyses.get(pdf.id);
	if (cachedAnalysis) {
		return cachedAnalysis;
	}

	const storedAnalysis = await loadStoredAnalysis(pdf.id).catch(() => {
		throw new Error(
			"Local storage is unavailable. Analysis was stopped before making a paid request."
		);
	});
	if (storedAnalysis) {
		const result = { ...storedAnalysis, storageError: null };
		cachedAnalyses.set(pdf.id, result);
		return result;
	}

	let pending = pendingAnalyses.get(pdf.id);
	if (!pending) {
		pending = analyzeContract({
			data: {
				documentName: pdf.name,
				pages: pages.map((page) => ({
					pageNumber: page.pageNumber,
					segments: page.segments.map(({ id, text }) => ({ id, text })),
				})),
			},
		}).then(async ({ analysis, debugContext, debugReport }) => {
			const result = {
				analysis,
				debugContext,
				debugReport,
				storageError: null,
			};
			cachedAnalyses.set(pdf.id, result);
			try {
				await saveStoredAnalysis(pdf.id, analysis, debugContext, debugReport);
				return result;
			} catch {
				return {
					analysis,
					debugContext,
					debugReport,
					storageError: "This review could not be saved locally.",
				};
			}
		});
		pendingAnalyses.set(pdf.id, pending);
	}

	try {
		return await pending;
	} finally {
		if (pendingAnalyses.get(pdf.id) === pending) {
			pendingAnalyses.delete(pdf.id);
		}
	}
}

export function useContractReview(pdf: QueuedPdf | null) {
	const pdfId = pdf?.id;
	const pdfName = pdf?.name;
	const cacheReady = useRef(false);
	const requestId = useRef(0);
	const pages = useRef<ContractPage[]>([]);
	const [analysis, setAnalysis] = useState<ContractAnalysis | null>(() =>
		pdfId ? (cachedAnalyses.get(pdfId)?.analysis ?? null) : null
	);
	const [debugContext, setDebugContext] = useState<AnalysisDebugContext | null>(
		() => (pdfId ? (cachedAnalyses.get(pdfId)?.debugContext ?? null) : null)
	);
	const [debugReport, setDebugReport] = useState<AnalysisDebugReport | null>(
		() => (pdfId ? (cachedAnalyses.get(pdfId)?.debugReport ?? null) : null)
	);
	const [debugError, setDebugError] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [processingIds, setProcessingIds] = useState<string[]>([]);
	const [status, setStatus] = useState<AnalysisStatus>("idle");
	const [storageError, setStorageError] = useState<string | null>(null);

	useEffect(() => {
		requestId.current += 1;
		const currentRequest = requestId.current;
		cacheReady.current = false;
		pages.current = [];
		const cachedAnalysis = pdfId ? (cachedAnalyses.get(pdfId) ?? null) : null;
		setAnalysis(cachedAnalysis?.analysis ?? null);
		setDebugContext(cachedAnalysis?.debugContext ?? null);
		setDebugReport(cachedAnalysis?.debugReport ?? null);
		setDebugError(null);
		setError(null);
		setProcessingIds([]);
		setStorageError(null);
		if (pdfId) {
			setStatus(cachedAnalysis ? "complete" : "extracting");
		} else {
			setStatus("idle");
		}

		if (pdfId) {
			loadStoredAnalysis(pdfId)
				.then((storedAnalysis) => {
					if (requestId.current !== currentRequest) {
						return;
					}
					cacheReady.current = true;
					const nextAnalysis = storedAnalysis
						? { ...storedAnalysis, storageError: null }
						: cachedAnalyses.get(pdfId);
					if (nextAnalysis) {
						cachedAnalyses.set(pdfId, nextAnalysis);
						setAnalysis(nextAnalysis.analysis);
						setDebugContext(nextAnalysis.debugContext);
						setDebugReport(nextAnalysis.debugReport);
						setStatus("complete");
					} else if (pages.current.length) {
						setStatus("ready");
					}
				})
				.catch(() => {
					if (requestId.current === currentRequest) {
						setStorageError("Saved reviews could not be loaded.");
						setStatus("error");
					}
				});
		}
	}, [pdfId]);
	const run = useCallback(
		async (nextPages: ContractPage[]) => {
			if (!(pdfId && pdfName)) {
				return;
			}

			pages.current = nextPages;
			requestId.current += 1;
			const currentRequest = requestId.current;
			setAnalysis(null);
			setDebugContext(null);
			setDebugReport(null);
			setDebugError(null);
			setError(null);
			setStatus("analyzing");
			setProcessingIds((current) =>
				current.includes(pdfId) ? current : [...current, pdfId]
			);

			try {
				const result = await getAnalysis(
					{ id: pdfId, name: pdfName },
					nextPages
				);

				if (requestId.current === currentRequest) {
					setAnalysis(result.analysis);
					setDebugContext(result.debugContext);
					setDebugReport(result.debugReport);
					setStorageError(result.storageError);
					setStatus("complete");
				}
			} catch (reason) {
				if (requestId.current === currentRequest) {
					setError(
						reason instanceof Error ? reason.message : "Analysis failed."
					);
					setStatus("error");
				}
			} finally {
				setProcessingIds((current) => current.filter((id) => id !== pdfId));
			}
		},
		[pdfId, pdfName]
	);
	const generateDebugReport = useCallback(async () => {
		const cachedAnalysis = pdfId ? cachedAnalyses.get(pdfId) : null;
		const context = debugContext ?? cachedAnalysis?.debugContext ?? null;
		const currentAnalysis = analysis ?? cachedAnalysis?.analysis ?? null;
		const existingReport = debugReport ?? cachedAnalysis?.debugReport ?? null;
		if (existingReport) {
			return existingReport;
		}
		if (!(pdfId && context && currentAnalysis)) {
			return null;
		}

		setDebugError(null);
		try {
			const { debugReport: nextReport } = await requestDebugNotes({
				data: context,
			});
			const nextResult = {
				analysis: currentAnalysis,
				debugContext: context,
				debugReport: nextReport,
				storageError: cachedAnalysis?.storageError ?? null,
			};
			cachedAnalyses.set(pdfId, nextResult);
			setDebugReport(nextReport);
			try {
				await saveStoredAnalysis(pdfId, currentAnalysis, context, nextReport);
			} catch {
				setDebugError(
					"Debug notes were generated but could not be saved locally."
				);
			}
			return nextReport;
		} catch (reason) {
			setDebugError(
				reason instanceof Error ? reason.message : "Debug notes failed."
			);
			return null;
		}
	}, [analysis, debugContext, debugReport, pdfId]);
	const clearSession = useCallback(() => {
		requestId.current += 1;
		pendingAnalyses.clear();
		cachedAnalyses.clear();
		pages.current = [];
		setAnalysis(null);
		setDebugContext(null);
		setDebugReport(null);
		setDebugError(null);
		setError(null);
		setStorageError(null);
		setStatus("idle");
	}, []);

	const prepare = useCallback((nextPages: ContractPage[]) => {
		pages.current = nextPages;
		if (cacheReady.current) {
			setStatus((current) =>
				current === "complete" || current === "analyzing" ? current : "ready"
			);
		}
	}, []);

	useEffect(() => {
		if (status === "ready" && pages.current.length) {
			run(pages.current);
		}
	}, [run, status]);

	const failExtraction = useCallback((message: string) => {
		setError(message);
		setStatus("error");
	}, []);

	return {
		analysis,
		clearSession,
		debugContext,
		debugError,
		debugReport,
		error,
		failExtraction,
		generateDebugReport,
		prepare,
		processingIds,
		status,
		storageError,
	};
}

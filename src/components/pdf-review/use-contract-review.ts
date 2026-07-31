import { useCallback, useEffect, useRef, useState } from "react";
import {
	loadStoredAnalysis,
	saveStoredAnalysis,
} from "../../storage/pdf-storage";
import type { QueuedPdf } from "../pdf-queue/types";
import { analyzeContract } from "./analyze-contract";
import type { AnalysisStatus, ContractAnalysis, ContractPage } from "./types";

interface AnalysisResult {
	analysis: ContractAnalysis;
	storageError: string | null;
}

const pendingAnalyses = new Map<string, Promise<AnalysisResult>>();

export function useContractReview(pdf: QueuedPdf | null) {
	const pdfId = pdf?.id;
	const pdfName = pdf?.name;
	const cacheReady = useRef(false);
	const requestId = useRef(0);
	const pages = useRef<ContractPage[]>([]);
	const [analysis, setAnalysis] = useState<ContractAnalysis | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [processingIds, setProcessingIds] = useState<string[]>([]);
	const [status, setStatus] = useState<AnalysisStatus>("idle");
	const [storageError, setStorageError] = useState<string | null>(null);

	useEffect(() => {
		requestId.current += 1;
		const currentRequest = requestId.current;
		cacheReady.current = false;
		pages.current = [];
		setAnalysis(null);
		setError(null);
		setStorageError(null);
		setStatus(pdfId ? "extracting" : "idle");

		if (pdfId) {
			loadStoredAnalysis(pdfId)
				.then((storedAnalysis) => {
					if (requestId.current !== currentRequest) {
						return;
					}
					cacheReady.current = true;
					if (storedAnalysis) {
						setAnalysis(storedAnalysis);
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
			setError(null);
			setStatus("analyzing");
			setProcessingIds((current) =>
				current.includes(pdfId) ? current : [...current, pdfId]
			);

			try {
				await loadStoredAnalysis(pdfId).catch(() => {
					throw new Error(
						"Local storage is unavailable. Analysis was stopped before making a paid request."
					);
				});

				let pending = pendingAnalyses.get(pdfId);
				if (!pending) {
					pending = analyzeContract({
						data: {
							documentName: pdfName,
							pages: nextPages.map((page) => ({
								pageNumber: page.pageNumber,
								segments: page.segments.map(({ id, text }) => ({ id, text })),
							})),
						},
					}).then(async (freshAnalysis) => {
						try {
							await saveStoredAnalysis(pdfId, freshAnalysis);
							return { analysis: freshAnalysis, storageError: null };
						} catch {
							return {
								analysis: freshAnalysis,
								storageError: "This review could not be saved locally.",
							};
						}
					});
					pendingAnalyses.set(pdfId, pending);
				}

				const result = await pending.finally(() =>
					pendingAnalyses.delete(pdfId)
				);

				if (requestId.current === currentRequest) {
					setAnalysis(result.analysis);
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
		error,
		failExtraction,
		prepare,
		processingIds,
		status,
		storageError,
	};
}

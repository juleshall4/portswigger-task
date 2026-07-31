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
	const requestId = useRef(0);
	const pages = useRef<ContractPage[]>([]);
	const [analysis, setAnalysis] = useState<ContractAnalysis | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [status, setStatus] = useState<AnalysisStatus>("idle");
	const [storageError, setStorageError] = useState<string | null>(null);

	useEffect(() => {
		requestId.current += 1;
		const currentRequest = requestId.current;
		pages.current = [];
		setAnalysis(null);
		setError(null);
		setStorageError(null);
		setStatus(pdf ? "extracting" : "idle");

		if (pdf) {
			loadStoredAnalysis(pdf.id)
				.then((storedAnalysis) => {
					if (requestId.current === currentRequest && storedAnalysis) {
						setAnalysis(storedAnalysis);
						setStatus("complete");
					}
				})
				.catch(() => {
					if (requestId.current === currentRequest) {
						setStorageError("Saved reviews could not be loaded.");
					}
				});
		}
	}, [pdf]);

	useEffect(() => {
		if (!(analysis && pdf)) {
			return;
		}

		saveStoredAnalysis(pdf.id, analysis)
			.then(() => setStorageError(null))
			.catch(() => setStorageError("This review could not be saved locally."));
	}, [analysis, pdf]);

	const run = useCallback(
		async (nextPages: ContractPage[]) => {
			if (!pdf) {
				return;
			}

			pages.current = nextPages;
			requestId.current += 1;
			const currentRequest = requestId.current;
			setAnalysis(null);
			setError(null);
			setStatus("analyzing");

			try {
				await loadStoredAnalysis(pdf.id).catch(() => {
					throw new Error(
						"Local storage is unavailable. Analysis was stopped before making a paid request."
					);
				});

				let pending = pendingAnalyses.get(pdf.id);
				if (!pending) {
					pending = analyzeContract({
						data: {
							documentName: pdf.name,
							pages: nextPages.map((page) => ({
								pageNumber: page.pageNumber,
								segments: page.segments.map(({ id, text }) => ({ id, text })),
							})),
						},
					}).then(async (freshAnalysis) => {
						try {
							await saveStoredAnalysis(pdf.id, freshAnalysis);
							return { analysis: freshAnalysis, storageError: null };
						} catch {
							return {
								analysis: freshAnalysis,
								storageError: "This review could not be saved locally.",
							};
						}
					});
					pendingAnalyses.set(pdf.id, pending);
				}

				const result = await pending.finally(() =>
					pendingAnalyses.delete(pdf.id)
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
			}
		},
		[pdf]
	);

	const retry = useCallback(() => {
		if (pages.current.length) {
			run(pages.current);
		}
	}, [run]);
	const prepare = useCallback((nextPages: ContractPage[]) => {
		pages.current = nextPages;
		setStatus((current) => (current === "complete" ? current : "ready"));
	}, []);

	const failExtraction = useCallback((message: string) => {
		setError(message);
		setStatus("error");
	}, []);

	return {
		analysis,
		error,
		failExtraction,
		prepare,
		retry,
		start: retry,
		status,
		storageError,
	};
}

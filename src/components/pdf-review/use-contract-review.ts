import { useCallback, useEffect, useRef, useState } from "react";
import {
	loadStoredAnalysis,
	saveStoredAnalysis,
} from "../../storage/pdf-storage";
import type { QueuedPdf } from "../pdf-queue/types";
import { loadCachedPdf } from "../pdf-viewer/pdf-document-cache";
import { analyzeContract } from "./analyze-contract";
import type { AnalysisStatus, ContractAnalysis, ContractPage } from "./types";

interface AnalysisResult {
	analysis: ContractAnalysis;
	storageError: string | null;
}

const pendingAnalyses = new Map<string, Promise<AnalysisResult>>();
const cachedAnalyses = new Map<string, ContractAnalysis>();

async function getAnalysis(
	pdf: Pick<QueuedPdf, "id" | "name">,
	pages: ContractPage[]
) {
	const cachedAnalysis = cachedAnalyses.get(pdf.id);
	if (cachedAnalysis) {
		return { analysis: cachedAnalysis, storageError: null };
	}

	const storedAnalysis = await loadStoredAnalysis(pdf.id).catch(() => {
		throw new Error(
			"Local storage is unavailable. Analysis was stopped before making a paid request."
		);
	});
	if (storedAnalysis) {
		cachedAnalyses.set(pdf.id, storedAnalysis);
		return { analysis: storedAnalysis, storageError: null };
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
		}).then(async (analysis) => {
			cachedAnalyses.set(pdf.id, analysis);
			try {
				await saveStoredAnalysis(pdf.id, analysis);
				return { analysis, storageError: null };
			} catch {
				return {
					analysis,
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

export function useContractReview(
	pdf: QueuedPdf | null,
	prefetchPdfs: QueuedPdf[] = []
) {
	const pdfId = pdf?.id;
	const pdfName = pdf?.name;
	const cacheReady = useRef(false);
	const requestId = useRef(0);
	const pages = useRef<ContractPage[]>([]);
	const [analysis, setAnalysis] = useState<ContractAnalysis | null>(() =>
		pdfId ? (cachedAnalyses.get(pdfId) ?? null) : null
	);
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
		setAnalysis(cachedAnalysis);
		setError(null);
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
					const nextAnalysis = storedAnalysis ?? cachedAnalyses.get(pdfId);
					if (nextAnalysis) {
						cachedAnalyses.set(pdfId, nextAnalysis);
						setAnalysis(nextAnalysis);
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
	useEffect(() => {
		let cancelled = false;
		const preloadPromise = Promise.all(
			prefetchPdfs
				.filter(
					(candidate) => candidate.id !== pdfId && candidate.status === "active"
				)
				.map(async (candidate) => {
					if (cancelled) {
						return;
					}
					const cached = await loadCachedPdf(candidate).catch(() => null);
					if (cached) {
						await getAnalysis(candidate, cached.pages).catch(() => null);
					}
				})
		);
		preloadPromise.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [pdfId, prefetchPdfs]);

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
				const result = await getAnalysis(
					{ id: pdfId, name: pdfName },
					nextPages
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

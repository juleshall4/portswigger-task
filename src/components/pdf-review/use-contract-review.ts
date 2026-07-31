import { useCallback, useEffect, useRef, useState } from "react";
import type { QueuedPdf } from "../pdf-queue/types";
import { analyzeContract } from "./analyze-contract";
import type { AnalysisStatus, ContractAnalysis, ContractPage } from "./types";

export function useContractReview(pdf: QueuedPdf | null) {
	const requestId = useRef(0);
	const pages = useRef<ContractPage[]>([]);
	const [analysis, setAnalysis] = useState<ContractAnalysis | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [status, setStatus] = useState<AnalysisStatus>("idle");

	useEffect(() => {
		requestId.current += 1;
		pages.current = [];
		setAnalysis(null);
		setError(null);
		setStatus(pdf ? "extracting" : "idle");
	}, [pdf]);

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
				const result = await analyzeContract({
					data: {
						documentName: pdf.name,
						pages: nextPages.map((page) => ({
							pageNumber: page.pageNumber,
							segments: page.segments.map(({ id, text }) => ({ id, text })),
						})),
					},
				});

				if (requestId.current === currentRequest) {
					setAnalysis(result);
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

	const failExtraction = useCallback((message: string) => {
		setError(message);
		setStatus("error");
	}, []);

	return { analysis, error, failExtraction, retry, run, status };
}

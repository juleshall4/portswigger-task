import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	loadReviewProgress,
	saveReviewProgress,
} from "../../storage/pdf-storage";
import type { ContractAnalysis, ContractFinding } from "./types";

const segmentIdPattern = /^p(\d+)-s(\d+)$/;

function findingPosition(finding: ContractFinding) {
	return finding.segmentIds.reduce(
		(earliest, id) => {
			const match = segmentIdPattern.exec(id);
			if (!match) {
				return earliest;
			}
			const position = [Number(match[1]), Number(match[2])] as const;
			return position[0] < earliest[0] ||
				(position[0] === earliest[0] && position[1] < earliest[1])
				? position
				: earliest;
		},
		[Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY] as const
	);
}

export function sortFindings(findings: ContractFinding[]) {
	return findings
		.filter(
			(finding) => finding.category === "look" && finding.segmentIds.length > 0
		)
		.sort((left, right) => {
			const [leftPage, leftSegment] = findingPosition(left);
			const [rightPage, rightSegment] = findingPosition(right);
			return leftPage - rightPage || leftSegment - rightSegment;
		});
}

export function getNextFindingId(
	findings: ContractFinding[],
	currentId: string | null
) {
	if (!findings.length) {
		return null;
	}
	const currentIndex = findings.findIndex(
		(finding) => finding.id === currentId
	);
	return findings[(currentIndex + 1) % findings.length]?.id ?? null;
}

export function getPreviousFindingId(
	findings: ContractFinding[],
	currentId: string | null
) {
	if (!findings.length) {
		return null;
	}
	const currentIndex = findings.findIndex(
		(finding) => finding.id === currentId
	);
	return (
		findings[(currentIndex - 1 + findings.length) % findings.length]?.id ?? null
	);
}

export function useReviewProgress(
	documentId: string | undefined,
	analysis: ContractAnalysis | null
) {
	const writes = useRef(Promise.resolve());
	const findings = useMemo(
		() => sortFindings(analysis?.findings ?? []),
		[analysis]
	);
	const [loadedKey, setLoadedKey] = useState<string | null>(null);
	const [notes, setNotes] = useState<Record<string, string>>({});
	const [reviewedIds, setReviewedIds] = useState<string[]>([]);
	const [storageError, setStorageError] = useState<string | null>(null);
	const progressKey =
		documentId && analysis ? `${documentId}:${analysis.revision}` : null;

	useEffect(() => {
		let cancelled = false;
		setLoadedKey(null);
		setNotes({});
		setReviewedIds([]);
		setStorageError(null);

		if (!(documentId && analysis)) {
			return () => {
				cancelled = true;
			};
		}

		loadReviewProgress(documentId)
			.then((saved) => {
				if (cancelled) {
					return;
				}
				const validIds = new Set(findings.map((finding) => finding.id));
				setReviewedIds(
					saved?.revision === analysis.revision
						? saved.reviewedIds.filter((id) => validIds.has(id))
						: []
				);
				setNotes(
					saved?.revision === analysis.revision
						? Object.fromEntries(
								Object.entries(saved.notes).filter(([id]) => validIds.has(id))
							)
						: {}
				);
				setLoadedKey(`${documentId}:${analysis.revision}`);
			})
			.catch(() => {
				if (!cancelled) {
					setStorageError("Review progress could not be loaded.");
				}
			});

		return () => {
			cancelled = true;
		};
	}, [analysis, documentId, findings]);

	useEffect(() => {
		if (!(documentId && analysis && loadedKey === progressKey)) {
			return;
		}

		writes.current = writes.current
			.then(() =>
				saveReviewProgress(documentId, {
					notes,
					reviewedIds,
					revision: analysis.revision,
				})
			)
			.then(() => setStorageError(null))
			.catch(() => setStorageError("Review progress could not be saved."));
	}, [analysis, documentId, loadedKey, notes, progressKey, reviewedIds]);

	const toggleReviewed = useCallback((findingId: string) => {
		setReviewedIds((current) =>
			current.includes(findingId)
				? current.filter((id) => id !== findingId)
				: [...current, findingId]
		);
	}, []);
	const clearReviewed = useCallback(() => setReviewedIds([]), []);
	const saveNote = useCallback((findingId: string, note: string) => {
		setNotes((current) => {
			if (!note) {
				if (!(findingId in current)) {
					return current;
				}
				const next = { ...current };
				delete next[findingId];
				return next;
			}
			return { ...current, [findingId]: note };
		});
	}, []);

	return {
		allFindings: analysis?.findings ?? [],
		clearReviewed,
		findings,
		notes,
		reviewedIds,
		saveNote,
		storageError,
		toggleReviewed,
	};
}

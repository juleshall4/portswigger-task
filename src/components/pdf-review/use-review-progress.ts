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

export function getNextUnapprovedFindingId(
	findings: ContractFinding[],
	completedIds: string[],
	currentId: string
) {
	const currentIndex = findings.findIndex(
		(finding) => finding.id === currentId
	);
	const completed = new Set(completedIds);
	for (let offset = 1; offset < findings.length; offset += 1) {
		const finding = findings[(currentIndex + offset) % findings.length];
		if (finding && !completed.has(finding.id)) {
			return finding.id;
		}
	}
	return null;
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
	const [completedIds, setCompletedIds] = useState<string[]>([]);
	const [loadedKey, setLoadedKey] = useState<string | null>(null);
	const [notes, setNotes] = useState<Record<string, string>>({});
	const [storageError, setStorageError] = useState<string | null>(null);
	const progressKey =
		documentId && analysis ? `${documentId}:${analysis.revision}` : null;

	useEffect(() => {
		let cancelled = false;
		setCompletedIds([]);
		setLoadedKey(null);
		setNotes({});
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
				setCompletedIds(
					saved?.revision === analysis.revision
						? saved.completedIds.filter((id) => validIds.has(id))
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
					completedIds,
					notes,
					revision: analysis.revision,
				})
			)
			.then(() => setStorageError(null))
			.catch(() => setStorageError("Review progress could not be saved."));
	}, [analysis, completedIds, documentId, loadedKey, notes, progressKey]);

	const toggleComplete = useCallback((findingId: string) => {
		setCompletedIds((current) =>
			current.includes(findingId)
				? current.filter((id) => id !== findingId)
				: [...current, findingId]
		);
	}, []);
	const clearCompleted = useCallback(() => setCompletedIds([]), []);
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
		clearCompleted,
		completedIds,
		findings,
		notes,
		saveNote,
		storageError,
		toggleComplete,
	};
}

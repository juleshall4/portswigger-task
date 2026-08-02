import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	loadReviewProgress,
	saveReviewProgress,
} from "../../storage/pdf-storage";
import {
	type ContractAnalysis,
	type ContractFinding,
	getSegmentPosition,
} from "./types";

function findingPosition(finding: ContractFinding) {
	return finding.segmentIds.reduce(
		(earliest, id) => {
			const position = getSegmentPosition(id);
			if (!position) {
				return earliest;
			}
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
	const [storageError, setStorageError] = useState<string | null>(null);
	const progressKey =
		documentId && analysis ? `${documentId}:${analysis.revision}` : null;

	useEffect(() => {
		let cancelled = false;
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
					revision: analysis.revision,
				})
			)
			.then(() => setStorageError(null))
			.catch(() => setStorageError("Review progress could not be saved."));
	}, [analysis, documentId, loadedKey, notes, progressKey]);

	const saveNote = useCallback((findingId: string, note: string) => {
		const normalizedNote = note.trim().slice(0, 500);
		setNotes((current) => {
			if (!normalizedNote) {
				if (!(findingId in current)) {
					return current;
				}
				const next = { ...current };
				delete next[findingId];
				return next;
			}
			return { ...current, [findingId]: normalizedNote };
		});
	}, []);

	return {
		allFindings: analysis?.findings ?? [],
		findings,
		notes,
		saveNote,
		storageError,
	};
}

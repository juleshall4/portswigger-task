import type { QueuedPdf } from "../components/pdf-queue/types";
import type {
	ContractAnalysis,
	FindingCategory,
} from "../components/pdf-review/types";

const DATABASE_NAME = "portswigger-contract-review";
const DATABASE_VERSION = 1;
const ANALYSIS_VERSION = "gpt-5.6-luna-medium-v4";

interface StoredPdf extends Omit<QueuedPdf, "url"> {
	position: number;
}

interface StoredAnalysis {
	analysis: unknown;
	key: string;
}

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase() {
	databasePromise ??= new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

		request.onupgradeneeded = () => {
			const database = request.result;
			if (!database.objectStoreNames.contains("pdfs")) {
				database.createObjectStore("pdfs", { keyPath: "id" });
			}
			if (!database.objectStoreNames.contains("analyses")) {
				database.createObjectStore("analyses", { keyPath: "key" });
			}
		};
		request.onerror = () => reject(request.error);
		request.onsuccess = () => resolve(request.result);
	});

	return databasePromise;
}

function readRequest<T>(request: IDBRequest<T>) {
	return new Promise<T>((resolve, reject) => {
		request.onerror = () => reject(request.error);
		request.onsuccess = () => resolve(request.result);
	});
}

function transactionComplete(transaction: IDBTransaction) {
	return new Promise<void>((resolve, reject) => {
		transaction.onabort = () => reject(transaction.error);
		transaction.onerror = () => reject(transaction.error);
		transaction.oncomplete = () => resolve();
	});
}

export async function hashPdf(file: Blob) {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		await file.arrayBuffer()
	);
	return Array.from(new Uint8Array(digest), (byte) =>
		byte.toString(16).padStart(2, "0")
	).join("");
}

export async function loadStoredPdfs() {
	const database = await openDatabase();
	const transaction = database.transaction("pdfs", "readonly");
	const records = await readRequest(
		transaction.objectStore("pdfs").getAll() as IDBRequest<StoredPdf[]>
	);

	return records
		.sort((left, right) => left.position - right.position)
		.map(({ position: _, ...pdf }) => pdf);
}

export async function replaceStoredPdfs(pdfs: QueuedPdf[]) {
	const database = await openDatabase();
	const transaction = database.transaction("pdfs", "readwrite");
	const store = transaction.objectStore("pdfs");

	store.clear();
	pdfs.forEach(({ url: _, ...pdf }, position) => {
		store.put({ ...pdf, position });
	});
	await transactionComplete(transaction);
}

function analysisKey(documentId: string) {
	return `${ANALYSIS_VERSION}:${documentId}`;
}

function normalizeCategory(value: unknown): FindingCategory | null {
	if (value === "review" || value === "missing") {
		return "attention";
	}
	if (
		value === "attention" ||
		value === "boilerplate" ||
		value === "commercial" ||
		value === "common_variation"
	) {
		return value;
	}
	return null;
}

function normalizeStoredAnalysis(value: unknown): ContractAnalysis | null {
	if (!(value && typeof value === "object" && "findings" in value)) {
		return null;
	}

	const { findings } = value as { findings?: unknown };
	if (!Array.isArray(findings)) {
		return null;
	}

	const normalized = findings.flatMap((rawFinding) => {
		if (!(rawFinding && typeof rawFinding === "object")) {
			return [];
		}

		const finding = rawFinding as {
			category?: unknown;
			id?: unknown;
			quote?: unknown;
			segmentIds?: unknown;
			title?: unknown;
		};
		const category = normalizeCategory(finding.category);

		if (
			!(
				category &&
				typeof finding.id === "string" &&
				typeof finding.quote === "string" &&
				Array.isArray(finding.segmentIds) &&
				finding.segmentIds.every((id) => typeof id === "string") &&
				typeof finding.title === "string"
			)
		) {
			return [];
		}

		return [
			{
				category,
				id: finding.id,
				quote: finding.quote,
				segmentIds: finding.segmentIds,
				title: finding.title,
			},
		];
	});

	return { findings: normalized };
}

export async function loadStoredAnalysis(documentId: string) {
	const database = await openDatabase();
	const transaction = database.transaction("analyses", "readonly");
	const store = transaction.objectStore("analyses");
	const record = await readRequest(
		store.get(analysisKey(documentId)) as IDBRequest<StoredAnalysis | undefined>
	);

	return normalizeStoredAnalysis(record?.analysis);
}

export async function saveStoredAnalysis(
	documentId: string,
	analysis: ContractAnalysis
) {
	const database = await openDatabase();
	const transaction = database.transaction("analyses", "readwrite");
	transaction.objectStore("analyses").put({
		analysis,
		key: analysisKey(documentId),
	} satisfies StoredAnalysis);
	await transactionComplete(transaction);
}

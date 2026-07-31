import type { QueuedPdf } from "../components/pdf-queue/types";
import type { ContractAnalysis } from "../components/pdf-review/types";

const DATABASE_NAME = "portswigger-contract-review";
const DATABASE_VERSION = 1;
const ANALYSIS_VERSION = "gpt-5.6-luna-medium-v1";

interface StoredPdf extends Omit<QueuedPdf, "url"> {
	position: number;
}

interface StoredAnalysis {
	analysis: ContractAnalysis;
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

function analysisKey(contentHash: string) {
	return `${ANALYSIS_VERSION}:${contentHash}`;
}

export async function loadStoredAnalysis(contentHash: string) {
	const database = await openDatabase();
	const transaction = database.transaction("analyses", "readonly");
	const record = await readRequest(
		transaction
			.objectStore("analyses")
			.get(analysisKey(contentHash)) as IDBRequest<StoredAnalysis | undefined>
	);

	if (
		!record ||
		typeof record.analysis?.summary !== "string" ||
		!Array.isArray(record.analysis.findings)
	) {
		return null;
	}

	return record.analysis;
}

export async function saveStoredAnalysis(
	contentHash: string,
	analysis: ContractAnalysis
) {
	const database = await openDatabase();
	const transaction = database.transaction("analyses", "readwrite");
	transaction.objectStore("analyses").put({
		analysis,
		key: analysisKey(contentHash),
	} satisfies StoredAnalysis);
	await transactionComplete(transaction);
}

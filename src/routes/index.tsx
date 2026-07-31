import { RiAddLine, RiFileTextLine } from "@remixicon/react";
import { createFileRoute } from "@tanstack/react-router";
import {
	type ChangeEvent,
	type FormEvent,
	type MouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";

export const Route = createFileRoute("/")({ component: Home });

interface QueuedPdf {
	addedAt: string;
	id: string;
	name: string;
	unread: boolean;
	url: string;
}

function Home() {
	const pdfUrls = useRef(new Set<string>());
	const [pdfs, setPdfs] = useState<QueuedPdf[]>([]);
	const [openMenuId, setOpenMenuId] = useState<string | null>(null);
	const [renameValue, setRenameValue] = useState("");
	const [renamingId, setRenamingId] = useState<string | null>(null);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const selectedPdf = pdfs.find((pdf) => pdf.id === selectedId) ?? null;

	useEffect(
		() => () => {
			for (const url of pdfUrls.current) {
				URL.revokeObjectURL(url);
			}
		},
		[]
	);

	const addPdf = useCallback((event: ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(event.target.files ?? []);

		if (!files.length) {
			return;
		}

		const addedAt = new Intl.DateTimeFormat(undefined, {
			hour: "numeric",
			minute: "2-digit",
		}).format(new Date());
		const addedPdfs = files.map((file) => {
			const url = URL.createObjectURL(file);

			pdfUrls.current.add(url);

			return {
				addedAt,
				id: crypto.randomUUID(),
				name: file.name,
				unread: true,
				url,
			};
		});

		setPdfs((current) => [...addedPdfs, ...current]);
		setSelectedId(addedPdfs[0].id);
		event.target.value = "";
	}, []);

	const selectPdf = useCallback((event: MouseEvent<HTMLButtonElement>) => {
		const id = event.currentTarget.dataset.pdfId ?? null;

		setSelectedId(id);
		setOpenMenuId(null);
		setPdfs((current) =>
			current.map((pdf) => (pdf.id === id ? { ...pdf, unread: false } : pdf))
		);
	}, []);

	const togglePdfMenu = useCallback((event: MouseEvent<HTMLButtonElement>) => {
		const id = event.currentTarget.dataset.pdfId ?? null;

		setOpenMenuId((current) => (current === id ? null : id));
		setRenamingId(null);
	}, []);

	const handlePdfAction = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const { pdfAction: action, pdfId: id } = event.currentTarget.dataset;

			if (!(action && id)) {
				return;
			}

			if (action === "rename") {
				setRenameValue(pdfs.find((pdf) => pdf.id === id)?.name ?? "");
				setRenamingId(id);
				return;
			}

			if (action === "unread") {
				setPdfs((current) =>
					current.map((pdf) => (pdf.id === id ? { ...pdf, unread: true } : pdf))
				);
			}

			if (action === "delete") {
				const deletedPdf = pdfs.find((pdf) => pdf.id === id);
				const remainingPdfs = pdfs.filter((pdf) => pdf.id !== id);

				if (deletedPdf) {
					URL.revokeObjectURL(deletedPdf.url);
					pdfUrls.current.delete(deletedPdf.url);
				}

				setPdfs(remainingPdfs);

				if (selectedId === id) {
					setSelectedId(remainingPdfs[0]?.id ?? null);
				}
			}

			setOpenMenuId(null);
		},
		[pdfs, selectedId]
	);

	const updateRenameValue = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			setRenameValue(event.target.value);
		},
		[]
	);

	const saveRename = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();

			const name = renameValue.trim();

			if (name && renamingId) {
				setPdfs((current) =>
					current.map((pdf) => (pdf.id === renamingId ? { ...pdf, name } : pdf))
				);
				setOpenMenuId(null);
				setRenamingId(null);
			}
		},
		[renameValue, renamingId]
	);

	return (
		<main className="h-screen overflow-hidden bg-black text-white">
			<div className="grid h-full grid-cols-[14rem_minmax(0,1fr)_20rem] xl:grid-cols-[16rem_minmax(0,1fr)_22rem]">
				<aside className="flex min-h-0 flex-col border-white/10 border-r bg-[#080808]">
					<header className="flex h-14 shrink-0 items-center border-white/10 border-b px-4">
						<p className="font-medium text-sm">Contract review</p>
					</header>

					<div className="border-white/10 border-b p-3">
						<label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-white px-3 py-2.5 font-medium text-black text-sm transition-colors focus-within:outline-2 focus-within:outline-white focus-within:outline-offset-2 hover:bg-white/85">
							<RiAddLine aria-hidden="true" className="size-4" />
							Add PDFs
							<input
								accept=".pdf,application/pdf"
								className="sr-only"
								multiple
								onChange={addPdf}
								type="file"
							/>
						</label>
					</div>

					<div className="flex min-h-0 flex-1 flex-col">
						<div className="flex items-center justify-between px-4 pt-4 pb-2">
							<p className="font-medium text-white/45 text-xs uppercase tracking-wider">
								Documents
							</p>
							<span className="text-white/35 text-xs">{pdfs.length}</span>
						</div>

						<nav
							aria-label="PDF queue"
							className="min-h-0 flex-1 overflow-y-auto p-2"
						>
							{pdfs.length ? (
								<ul className="space-y-1">
									{pdfs.map((pdf) => {
										const selected = pdf.id === selectedId;

										return (
											<li className="group relative" key={pdf.id}>
												<button
													aria-pressed={selected}
													className={`flex w-full items-start gap-3 rounded-md py-3 pr-10 pl-3 text-left transition-colors ${
														selected ? "bg-white/10" : "hover:bg-white/5"
													}`}
													data-pdf-id={pdf.id}
													onClick={selectPdf}
													type="button"
												>
													<RiFileTextLine
														aria-hidden="true"
														className="mt-0.5 size-4 shrink-0 text-white/45"
													/>
													<span className="min-w-0 flex-1">
														<span className="block truncate font-medium text-sm">
															{pdf.name}
														</span>
														<span className="mt-1 flex items-center gap-1.5 text-white/35 text-xs">
															{pdf.unread ? (
																<>
																	<span className="size-1.5 rounded-full bg-sky-400" />
																	New ·
																</>
															) : null}
															{pdf.addedAt}
														</span>
													</span>
												</button>

												<button
													aria-expanded={openMenuId === pdf.id}
													aria-label={`Actions for ${pdf.name}`}
													className={`absolute top-2 right-2 flex size-7 items-center justify-center rounded text-lg text-white/50 transition hover:bg-white/10 hover:text-white focus-visible:opacity-100 ${
														openMenuId === pdf.id
															? "opacity-100"
															: "opacity-0 group-hover:opacity-100"
													}`}
													data-pdf-id={pdf.id}
													onClick={togglePdfMenu}
													type="button"
												>
													<span aria-hidden="true">···</span>
												</button>

												{openMenuId === pdf.id ? (
													<div className="absolute top-10 right-2 z-10 w-40 rounded-md border border-white/10 bg-[#181818] p-1 shadow-xl">
														{renamingId === pdf.id ? (
															<form className="p-1" onSubmit={saveRename}>
																<label
																	className="sr-only"
																	htmlFor={`rename-${pdf.id}`}
																>
																	Rename PDF
																</label>
																<input
																	className="w-full rounded border border-white/15 bg-black px-2 py-1.5 text-sm outline-none focus:border-white/40"
																	id={`rename-${pdf.id}`}
																	onChange={updateRenameValue}
																	value={renameValue}
																/>
																<button
																	className="mt-1.5 w-full rounded bg-white px-2 py-1.5 font-medium text-black text-xs"
																	type="submit"
																>
																	Save
																</button>
															</form>
														) : (
															<>
																<button
																	className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-white/10"
																	data-pdf-action="rename"
																	data-pdf-id={pdf.id}
																	onClick={handlePdfAction}
																	type="button"
																>
																	Rename
																</button>
																<button
																	className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-white/10"
																	data-pdf-action="unread"
																	data-pdf-id={pdf.id}
																	onClick={handlePdfAction}
																	type="button"
																>
																	Mark unread
																</button>
																<button
																	className="w-full rounded px-2 py-1.5 text-left text-red-400 text-sm hover:bg-white/10"
																	data-pdf-action="delete"
																	data-pdf-id={pdf.id}
																	onClick={handlePdfAction}
																	type="button"
																>
																	Delete
																</button>
															</>
														)}
													</div>
												) : null}
											</li>
										);
									})}
								</ul>
							) : (
								<p className="px-2 py-6 text-center text-white/35 text-xs">
									Your PDF queue is empty.
								</p>
							)}
						</nav>
					</div>
				</aside>

				<section className="flex min-h-0 min-w-0 flex-col bg-[#0d0d0d]">
					<header className="flex h-14 shrink-0 items-center justify-center border-white/10 border-b px-5 text-center">
						<p className="truncate font-medium text-sm">
							{selectedPdf?.name ?? "Document preview"}
						</p>
					</header>

					<div className="min-h-0 flex-1">
						{selectedPdf ? (
							<iframe
								className="h-full w-full border-0"
								src={`${selectedPdf.url}#toolbar=0&navpanes=0`}
								title={`Preview of ${selectedPdf.name}`}
							/>
						) : (
							<div className="flex h-full items-center justify-center px-6 text-center">
								<div>
									<p className="font-medium text-sm">No document selected</p>
									<p className="mt-1 text-white/45 text-xs">
										Add a PDF to begin reviewing it.
									</p>
								</div>
							</div>
						)}
					</div>
				</section>

				<aside className="flex min-h-0 flex-col border-white/10 border-l bg-black">
					<header className="flex h-14 shrink-0 items-center border-white/10 border-b px-5">
						<p className="font-medium text-sm">Review</p>
					</header>

					<div className="p-5">
						{selectedPdf ? (
							<>
								<p className="font-medium text-sm">Ready for analysis</p>
								<p className="mt-2 text-sm text-white/45">
									Findings and suggested actions for {selectedPdf.name} will
									appear here.
								</p>
							</>
						) : (
							<p className="text-sm text-white/45">
								Select a document to review its findings.
							</p>
						)}
					</div>
				</aside>
			</div>
		</main>
	);
}

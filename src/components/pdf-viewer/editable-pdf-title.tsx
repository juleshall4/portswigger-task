import {
	type ChangeEvent,
	type KeyboardEvent,
	useCallback,
	useEffect,
	useState,
} from "react";

interface EditablePdfTitleProps {
	id: string;
	name: string;
	onRename: (id: string, name: string) => void;
}

export function EditablePdfTitle({
	id,
	name,
	onRename,
}: EditablePdfTitleProps) {
	const [value, setValue] = useState(name);

	useEffect(() => setValue(name), [name]);

	const save = useCallback(() => {
		const nextName = value.trim();
		if (nextName) {
			onRename(id, nextName);
		} else {
			setValue(name);
		}
	}, [id, name, onRename, value]);
	const change = useCallback((event: ChangeEvent<HTMLInputElement>) => {
		setValue(event.currentTarget.value);
	}, []);
	const handleKeyDown = useCallback(
		(event: KeyboardEvent<HTMLInputElement>) => {
			if (event.key === "Enter") {
				event.currentTarget.blur();
			}
		},
		[]
	);

	return (
		<input
			aria-label="Document title"
			className="max-w-[calc(100vw-14rem)] cursor-pointer rounded px-2 py-1 text-center font-bold text-sm outline-none hover:bg-white/4 focus:bg-white/6 focus:ring-1 focus:ring-white/15"
			onBlur={save}
			onChange={change}
			onKeyDown={handleKeyDown}
			size={Math.max(value.length, 1)}
			spellCheck={false}
			value={value}
		/>
	);
}

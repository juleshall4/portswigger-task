import { RiRestartLine } from "@remixicon/react";

interface ReviewButtonProps {
	disabled: boolean;
	onReset: () => void;
}

export function ReviewButton({ disabled, onReset }: ReviewButtonProps) {
	return (
		<button
			aria-label="Clear reviewed items"
			className="icon-tooltip relative flex size-8 cursor-pointer items-center justify-center rounded-md text-white/70 transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
			data-tooltip="Clear reviewed items"
			disabled={disabled}
			onClick={onReset}
			type="button"
		>
			<RiRestartLine aria-hidden="true" className="size-4" />
		</button>
	);
}

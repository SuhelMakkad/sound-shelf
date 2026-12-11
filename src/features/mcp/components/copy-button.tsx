import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { trackEvent } from "#/lib/analytics";
import { cn } from "#/lib/utils";

/** Copies `text` and confirms in place; falls back to a toast on failure. */
export function CopyButton({
	text,
	label,
	snippet,
	className,
}: {
	text: string;
	/** Accessible name, e.g. "Copy the Cursor config". */
	label: string;
	/** What was copied, for analytics, e.g. "endpoint" or "setup:cursor". */
	snippet: string;
	className?: string;
}) {
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return;

		const timer = setTimeout(() => setCopied(false), 2000);
		return () => clearTimeout(timer);
	}, [copied]);

	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(true);
			trackEvent("copy_ai_snippet", { snippet });
		} catch {
			toast.error("Couldn't copy. Select the text and copy it manually.");
		}
	}

	return (
		<Button
			type="button"
			variant="ghost"
			size="icon-sm"
			aria-label={copied ? "Copied" : label}
			className={cn("shrink-0 rounded-full", className)}
			onClick={copy}
		>
			{copied ? <Check className="text-primary" /> : <Copy />}
		</Button>
	);
}

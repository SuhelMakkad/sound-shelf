import { toast } from "sonner";

/**
 * Says that a library change could not be saved on this device. It promises
 * no lifetime for the change: a later save that succeeds, here or in another
 * tab, decides what is kept. Shows one toast however often it happens.
 */
export function notifyUnsaved() {
	toast.error("Couldn't save to this device", {
		id: "library-unsaved",
		description:
			"This change shows for now but may not be kept. Check that this site is allowed to store data.",
	});
}

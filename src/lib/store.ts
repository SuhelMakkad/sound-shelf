import type { Store } from "@tanstack/react-store";

/** Shallow-merges `patch` into a TanStack Store's object state. */
export function patchState<T extends object>(
	store: Store<T>,
	patch: Partial<T>,
) {
	store.setState((previous) => ({ ...previous, ...patch }));
}

/** Shallow equality for selectors that return small objects or arrays. */
export function shallowEqual<T>(a: T, b: T) {
	if (Object.is(a, b)) return true;
	if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;

	const keysA = Object.keys(a);
	if (keysA.length !== Object.keys(b).length) return false;

	return keysA.every((key) => Object.is(a[key as keyof T], b[key as keyof T]));
}

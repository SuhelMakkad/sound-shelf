import { QueryClient } from "@tanstack/react-query";
import {
	audioCachePersistence,
	registerAudioQueryDefaults,
} from "#/features/audio/cache-policy";
import { isOpenverseError } from "#/lib/openverse";
import { restoreQueryCache } from "#/lib/query-persistence";

const MINUTE = 60 * 1000;
const MAX_RETRIES = 2;

/**
 * Creates the app's QueryClient and, in the browser, synchronously restores
 * the persisted cache so the router's first loaders can use it.
 */
export function createAppQueryClient() {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 5 * MINUTE,
				gcTime: 30 * MINUTE,
				refetchOnWindowFocus: false,
				retry: (failureCount, error) => {
					if (failureCount >= MAX_RETRIES) return false;

					// 4xx responses (including 429) will not succeed on retry, and
					// retrying would spend more of the anonymous request budget.
					return isOpenverseError(error) ? error.isRetryable : true;
				},
				retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
			},
		},
	});

	registerAudioQueryDefaults(queryClient);

	if (typeof window !== "undefined") {
		restoreQueryCache(queryClient, audioCachePersistence);
	}

	return queryClient;
}

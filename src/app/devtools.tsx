import { TanStackDevtools } from "@tanstack/react-devtools";
import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";

/** Development-only devtools; lazily imported so they never ship to production. */
export default function Devtools() {
	return (
		<TanStackDevtools
			config={{ position: "middle-left", hideUntilHover: true }}
			plugins={[
				{ name: "TanStack Router", render: <TanStackRouterDevtoolsPanel /> },
				{ name: "TanStack Query", render: <ReactQueryDevtoolsPanel /> },
			]}
		/>
	);
}

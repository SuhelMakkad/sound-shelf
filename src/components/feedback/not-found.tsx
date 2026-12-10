import { Link } from "@tanstack/react-router";
import { Disc3 } from "lucide-react";
import { Button } from "#/components/ui/button";
import { EmptyState } from "./empty-state";

export function NotFound({
	title = "Nothing on this shelf",
}: {
	title?: string;
}) {
	return (
		<div className="page py-16">
			<EmptyState
				icon={Disc3}
				title={title}
				description="The page or track you're looking for doesn't exist or is no longer available on Openverse."
				action={
					<Button asChild variant="outline">
						<Link to="/">Back to Discover</Link>
					</Button>
				}
			/>
		</div>
	);
}

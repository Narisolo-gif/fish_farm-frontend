import { PageHeader } from "@/components/PageHeader";
import { LotForm } from "@/app/features/production/lots/components/LotForm";

export default async function NewLotPage({
	searchParams,
}: {
	searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
	const { eclosion } = await searchParams;

	return (
		<div className="page">
			<PageHeader
				title="Créer un lot"
				description="Un lot peut regrouper des alevins issus de plusieurs éclosions de même espèce."
			/>
			<LotForm mode="create" initialEclosionId={typeof eclosion === "string" ? eclosion : undefined} />
		</div>
	);
}

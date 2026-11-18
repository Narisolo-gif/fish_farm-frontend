import { Breadcrumb, PageHeader } from "@/components/PageHeader";
import { SortieGrossissementForm } from "@/app/features/production/grossissements/components/SortieGrossissementForm";

export default async function SortieGrossissementPage({
	searchParams,
}: {
	searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
	// `?stock=` : arrivée depuis la fiche stock (« Sortir vers le grossissement »).
	const { stock } = await searchParams;

	return (
		<div className="page">
			<Breadcrumb items={["Grossissement", "Sortie du stock"]} />
			<PageHeader
				eyebrow="Production"
				title="Sortir vers le grossissement"
				description="Sortie totale du lot en stock, pesée initiale et création du lot de grossissement."
			/>
			<SortieGrossissementForm initialStockId={typeof stock === "string" ? stock : undefined} />
		</div>
	);
}

import { PageHeader } from "@/components/PageHeader";
import { ChoixTypeSortie } from "@/app/features/production/grossissements/components/ChoixTypeSortie";
import { SortieGrossissementForm } from "@/app/features/production/grossissements/components/SortieGrossissementForm";
import { SortieVenteForm } from "@/app/features/production/stocks/components/SortieVenteForm";

/**
 * Nouvelle sortie de stock (retour 6) : choix du type, puis le formulaire du type choisi.
 * `?type=grossissement|vente` ; `?stock=` : arrivée depuis la fiche stock.
 */
export default async function NouvelleSortieStockPage({
	searchParams,
}: {
	searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
	const { stock, type } = await searchParams;
	const stockId = typeof stock === "string" ? stock : undefined;

	if (type === "grossissement") {
		return (
			<div className="page">
				<PageHeader
					title="Sortie vers le grossissement"
					description="Sortie des hapas « Grossissement » du lot en stock, pesée initiale et création du lot de grossissement."
				/>
				<SortieGrossissementForm initialStockId={stockId} />
			</div>
		);
	}

	if (type === "vente") {
		return (
			<div className="page">
				<PageHeader
					title="Sortie vente"
					description="Les poissons vendus sortent du registre. Aucun suivi biologique n'est fait sur la partie vente."
				/>
				<SortieVenteForm initialStockId={stockId} />
			</div>
		);
	}

	return (
		<div className="page">
			<PageHeader
				title="Nouvelle sortie de stock"
				description="Choisissez d'abord le type de sortie. Chaque type ne montre que les hapas de sa destination."
			/>
			<ChoixTypeSortie stockId={stockId} />
		</div>
	);
}

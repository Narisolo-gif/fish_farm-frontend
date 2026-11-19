import { PageHeader } from "@/components/PageHeader";
import { StockFeatureNav } from "@/app/features/production/stocks/components/StockFeatureNav";
import type { StockRecord } from "@/app/features/production/stocks/services/stockApi";
import type { StockSection } from "@/app/features/production/stocks/types/stock.types";
import { SqueletteTexte } from "@/components/Chargement";

function formatDate(date: string) {
	const [annee, mois, jour] = date.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : date;
}

const FINALITE_LABELS: Record<string, string> = { GROSSISSEMENT: "Grossissement", VENTE: "Vente" };

/** Le stock n'a pas de statut propre : il suit le stade du lot (« En stock » tant qu'il n'est pas sorti). */
export function StockDetailHeader({
	stock,
	lotStade,
	activeFeature,
	onFeatureChange,
}: {
	stock: StockRecord | null;
	lotStade: string | null;
	activeFeature: StockSection;
	onFeatureChange: (feature: StockSection) => void;
}) {
	const enStock = lotStade === "EN_STOCK";
	const chargement = <SqueletteTexte />;

	return (
		<>
			<PageHeader title={stock ? `Stock du lot ${stock.reference_lot}` : "Stock"} />
			<dl className="stock-meta">
				<div>
					<dt>Date de mise en stock</dt>
					<dd>{stock ? formatDate(stock.date_mise_en_stock) : chargement}</dd>
				</div>
				<div>
					<dt>Lot</dt>
					<dd>{stock?.reference_lot ?? chargement}</dd>
				</div>
				<div>
					<dt>Statut</dt>
					<dd>
						{lotStade === null ? chargement : (
							<span className={`badge${enStock ? " badge-green" : " badge-amber"}`}>{enStock ? "En stock" : "Sorti"}</span>
						)}
					</dd>
				</div>
				<div>
					<dt>Bassin</dt>
					<dd>{stock?.reference_bassin ?? chargement}</dd>
				</div>
				<div>
					<dt>Finalité</dt>
					<dd>{stock ? (stock.finalite ? FINALITE_LABELS[stock.finalite] ?? stock.finalite : "—") : chargement}</dd>
				</div>
				<div>
					<dt>Effectif entrant</dt>
					<dd>{stock ? stock.effectif_entrant.toLocaleString("fr-FR") : chargement}</dd>
				</div>
			</dl>
			<StockFeatureNav activeFeature={activeFeature} onSelect={onFeatureChange} />
		</>
	);
}

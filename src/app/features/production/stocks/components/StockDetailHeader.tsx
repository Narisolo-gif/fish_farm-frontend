import { PageHeader } from "@/components/PageHeader";
import { StockFeatureNav } from "@/app/features/production/stocks/components/StockFeatureNav";
import type { StockRecord } from "@/app/features/production/stocks/services/stockApi";
import type { StockSection } from "@/app/features/production/stocks/types/stock.types";
import { SqueletteTexte } from "@/components/Chargement";
import { formatDate } from "@/lib/formatters";

const FINALITE_LABELS: Record<string, string> = { GROSSISSEMENT: "Grossissement", VENTE: "Vente", MIXTE: "Mixte" };
const DESTINATION_LABELS: Record<string, string> = { GROSSISSEMENT: "Grossissement", VENTE: "Vente" };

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
				<div className="stock-meta-hapas">
					<dt>Hapas et destination</dt>
					<dd>
						{!stock ? (
							chargement
						) : stock.hapas.length === 0 ? (
							"—"
						) : (
							<ul className="stock-hapas-destinations">
								{stock.hapas.map((hapa) => (
									<li key={hapa.id_hapa}>
										{hapa.nom_hapa} ({hapa.effectif_entrant.toLocaleString("fr-FR")}){" "}
										<span className={`badge ${hapa.destination === "VENTE" ? "badge-vente" : "badge-grossissement"}`}>
											{DESTINATION_LABELS[hapa.destination] ?? "—"}
										</span>
									</li>
								))}
							</ul>
						)}
					</dd>
				</div>
			</dl>
			<StockFeatureNav activeFeature={activeFeature} onSelect={onFeatureChange} />
		</>
	);
}

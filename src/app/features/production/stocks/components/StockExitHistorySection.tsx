"use client";

import { useCallback, useEffect, useState } from "react";
import { ActionIcon } from "@/components/ActionIcon";
import { DataTable } from "@/components/DataTable";
import { ListSearch } from "@/components/ListSearch";
import { Pagination } from "@/components/Pagination";
import { Button, SectionHeading } from "@/components/ui";
import { usePagination } from "@/app/hooks/usePagination";
import { useCan } from "@/lib/currentUser";
import { matchesSearch } from "@/lib/search";
import { AnnulationDialog } from "@/app/features/production/shared/mortalite-ui/components/AnnulationDialog";
import { annulerSortie, getSortiesDuLot } from "@/app/features/production/stocks/services/sortieStockApi";
import {
	STATUT_SORTIE_LABELS,
	TYPE_SORTIE_LABELS,
	type SortieStock,
	type StatutSortieStock,
	type TypeSortie,
} from "@/app/features/production/stocks/types/sortieStock.types";
import { ClotureStockVente } from "@/app/features/production/stocks/components/ClotureStockVente";
import { Squelette } from "@/components/Chargement";
import { formatDateHeure } from "@/lib/formatters";

const rowsPerPage = 5;

type StatutFilter = "TOUS" | StatutSortieStock;
type TypeFilter = "TOUS" | TypeSortie;

const STATUT_BADGES: Record<StatutSortieStock, string> = {
	VALIDEE: "badge badge-green",
	ANNULEE: "badge badge-amber",
};

function formatEffectif(value: number | null) {
	return value === null ? "—" : value.toLocaleString("fr-FR");
}

export function StockExitHistorySection({
	stockId,
	lotId,
	finalite,
	lotStade,
	ouvrirCloture = false,
	onLotChanged,
}: {
	stockId: number;
	lotId: number;
	finalite: string | null;
	lotStade: string | null;
	/** Arrivée depuis une vente qui a vidé un lot 100 % vente : proposer la clôture. */
	ouvrirCloture?: boolean;
	/** Appelé après une annulation ou une clôture : le stade du lot a pu changer. */
	onLotChanged: () => void;
}) {
	const [sorties, setSorties] = useState<SortieStock[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [message, setMessage] = useState("");

	const [annulation, setAnnulation] = useState<SortieStock | null>(null);

	const [search, setSearch] = useState("");
	const [statutFilter, setStatutFilter] = useState<StatutFilter>("TOUS");
	// Filtre côté API (`?type_sortie=`).
	const [typeFilter, setTypeFilter] = useState<TypeFilter>("TOUS");
	// Incrémenté après une annulation : l'aperçu de clôture est relu.
	const [rechargementCloture, setRechargementCloture] = useState(0);

	const load = useCallback(async () => {
		try {
			setSorties(await getSortiesDuLot(lotId, typeFilter === "TOUS" ? undefined : typeFilter));
			setLoadError("");
		} catch (error) {
			setLoadError(error instanceof Error ? error.message : "Impossible de charger l'historique de sortie.");
		} finally {
			setIsLoading(false);
		}
	}, [lotId, typeFilter]);

	useEffect(() => {
		void Promise.resolve().then(load);
	}, [load]);

	const peutSortir = useCan("lots_grossissement", "create");
	const peutVendre = useCan("sorties_stock", "vente");
	const peutAnnuler = useCan("sorties_stock", "annuler");

	// Sorties depuis l'écran « Nouvelle sortie de stock » (retour 6) :
	// vers le grossissement (hapas « grossissement », une seule sortie validée par lot) et vente (hapas « vente »).
	const aDesHapasGrossissement = finalite === "GROSSISSEMENT" || finalite === "MIXTE";
	const aDesHapasVente = finalite === "VENTE" || finalite === "MIXTE";
	const lotCloture = lotStade === "CLOTUREE";
	const grossissementPossible = aDesHapasGrossissement && (lotStade === null || lotStade === "EN_STOCK");
	const ventePossible = aDesHapasVente && !lotCloture;
	const creationBlockedReason =
		finalite === null
			? "Finalité du stock non définie : aucune sortie n'est possible."
			: lotCloture
				? "Le lot est clôturé : aucune nouvelle sortie n'est possible."
				: !grossissementPossible && !ventePossible
					? "Le lot n'est plus au stade « En stock » : aucune nouvelle sortie n'est possible."
					: "";

	const filteredSorties = sorties.filter(
		(sortie) =>
			(statutFilter === "TOUS" || sortie.statut === statutFilter) &&
			matchesSearch(
				[
					sortie.reference_lot,
					sortie.reference_bassin_source,
					sortie.reference_bassin_destination,
					STATUT_SORTIE_LABELS[sortie.statut],
					TYPE_SORTIE_LABELS[sortie.type_sortie] ?? sortie.type_sortie,
					sortie.observation,
					sortie.justification_ecart,
					sortie.motif_annulation,
					formatDateHeure(sortie.date_sortie),
				],
				search,
			),
	);
	const { items: visible, currentPage, totalPages, goToPage, startItem, endItem } = usePagination(
		filteredSorties,
		rowsPerPage,
	);

	return (
		<section className="ecloserie-section" aria-label="Historique de sortie">
			<SectionHeading
				title="Historique de sortie"
				action={
					(peutSortir && grossissementPossible) || (peutVendre && ventePossible) ? (
						<div className="lot-actions">
							{peutSortir && grossissementPossible && (
								<Button href={`/production/grossissement/nouveau?type=grossissement&stock=${stockId}`}>
									Sortir vers le grossissement
								</Button>
							)}
							{peutVendre && ventePossible && (
								<Button variant="ghost" href={`/production/grossissement/nouveau?type=vente&stock=${stockId}`}>
									Vendre
								</Button>
							)}
						</div>
					) : undefined
				}
			/>

			{finalite === "VENTE" && (
				<ClotureStockVente
					stockId={stockId}
					rechargement={rechargementCloture}
					ouvrirConfirmation={ouvrirCloture}
					onCloture={onLotChanged}
				/>
			)}

			{!isLoading && !loadError && creationBlockedReason && <p className="helper-text">{creationBlockedReason}</p>}
			{message && <p className="form-success" role="status">{message}</p>}

			{loadError ? (
				<p className="form-error" role="alert">{loadError}</p>
			) : isLoading ? (
				<Squelette variante="section" label="Chargement de l'historique…" />
			) : (
				<div className="list-content">
					<div className="list-toolbar">
						<ListSearch
							value={search}
							onChange={(value) => {
								setSearch(value);
								goToPage(1);
							}}
							placeholder="Bassin, statut, observation…"
							label="Filtrer l'historique des sorties"
						/>
						<label className="journal-filter">
							<span>Statut</span>
							<select
								value={statutFilter}
								onChange={(event) => {
									setStatutFilter(event.target.value as StatutFilter);
									goToPage(1);
								}}
							>
								<option value="TOUS">Tous</option>
								<option value="VALIDEE">Validées</option>
								<option value="ANNULEE">Annulées</option>
							</select>
						</label>
						<label className="journal-filter">
							<span>Type</span>
							<select
								value={typeFilter}
								onChange={(event) => {
									setTypeFilter(event.target.value as TypeFilter);
									goToPage(1);
								}}
							>
								<option value="TOUS">Tous</option>
								<option value="GROSSISSEMENT">Grossissement</option>
								<option value="VENTE">Vente</option>
							</select>
						</label>
						<span className="list-result-count" aria-live="polite">
							{filteredSorties.length} sortie{filteredSorties.length > 1 ? "s" : ""}
						</span>
					</div>

					{visible.length > 0 ? (
						<DataTable
							className="ecloserie-table table-with-actions"
							headers={[
								"Date de sortie",
								"Type",
								"Bassin source → destination",
								"Hapas (quantité)",
								"Effectif sortant",
								"Effectif entrant",
								"Écart",
								"Statut",
								"Actions",
							]}
							rows={visible.map((sortie) => [
								formatDateHeure(sortie.date_sortie),
								TYPE_SORTIE_LABELS[sortie.type_sortie] ?? sortie.type_sortie,
								`${sortie.reference_bassin_source ?? "—"} → ${sortie.reference_bassin_destination ?? "—"}`,
								sortie.lignes.length > 0
									? sortie.lignes
											.map((ligne) => `${ligne.nom_hapa} (${ligne.quantite.toLocaleString("fr-FR")})`)
											.join(", ")
									: "—",
								formatEffectif(sortie.effectif_sortant),
								formatEffectif(sortie.effectif_entrant),
								sortie.ecart_effectif ? (
									<span key={`${sortie.id}-ecart`} title={sortie.justification_ecart || undefined}>
										{sortie.ecart_effectif.toLocaleString("fr-FR")}
									</span>
								) : (
									"—"
								),
								<span
									key={`${sortie.id}-statut`}
									className={STATUT_BADGES[sortie.statut]}
									title={sortie.motif_annulation ? `Motif : ${sortie.motif_annulation}` : undefined}
								>
									{STATUT_SORTIE_LABELS[sortie.statut]}
								</span>,
								sortie.statut === "ANNULEE" || !peutAnnuler ? (
									"—"
								) : (
									<div key={`${sortie.id}-actions`} className="lot-actions">
										<button
											type="button"
											className="button button-danger icon-button"
											onClick={() => {
												setMessage("");
												setAnnulation(sortie);
											}}
											aria-label={`Annuler la sortie du ${formatDateHeure(sortie.date_sortie)}`}
											title="Annuler"
										>
											<ActionIcon name="cancel" />
										</button>
									</div>
								),
							])}
						/>
					) : (
						<p className="list-empty-state">
							{sorties.length === 0 ? "Aucune sortie enregistrée." : "Aucune sortie ne correspond aux filtres."}
						</p>
					)}

					<Pagination
						currentPage={currentPage}
						totalPages={totalPages}
						totalItems={filteredSorties.length}
						startItem={startItem}
						endItem={endItem}
						onPageChange={goToPage}
					/>
				</div>
			)}

			{annulation && (
				<AnnulationDialog
					title="Annuler la sortie"
					description={
						annulation.type_sortie === "VENTE"
							? `Vente validée du ${formatDateHeure(annulation.date_sortie)}. Les mouvements d'effectif seront annulés : les poissons vendus reviennent dans leurs hapas « Vente ».`
							: `Sortie validée du ${formatDateHeure(annulation.date_sortie)} vers ${annulation.reference_bassin_destination ?? "—"}. Les mouvements d'effectif seront annulés, le lot de grossissement créé sera supprimé et le lot repassera en stock. Impossible si le lot de grossissement a déjà un poids initial ou un historique.`
					}
					onClose={() => setAnnulation(null)}
					onConfirm={async (motif) => {
						const estVente = annulation.type_sortie === "VENTE";
						await annulerSortie(annulation.id, motif);
						setAnnulation(null);
						setMessage(
							estVente
								? "Vente annulée : les poissons sont revenus dans leurs hapas « Vente »."
								: "Sortie annulée : le lot est revenu en stock.",
						);
						await load();
						setRechargementCloture((valeur) => valeur + 1);
						onLotChanged();
					}}
				/>
			)}
		</section>
	);
}

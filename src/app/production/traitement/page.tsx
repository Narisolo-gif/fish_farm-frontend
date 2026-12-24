"use client";

import Link from "next/link";
import { DetailIconLink } from "@/components/DetailIconLink";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { ListSearch } from "@/components/ListSearch";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { usePagination } from "@/app/hooks/usePagination";
import { useCan } from "@/lib/currentUser";
import { getTraitements } from "@/app/features/production/traitement/services/traitementApi";
import { badgeDuree, libelleJour } from "@/app/features/production/traitement/duree.logic";
import type { DureeTraitement, EtatDuree } from "@/app/features/production/traitement/types/traitement.types";
import { Squelette } from "@/components/Chargement";
import { formatDate } from "@/lib/formatters";

type ApiTraitement = {
	id: number;
	id_lot: number;
	reference_lot: string;
	reference_bassin: string;
	reference_provende: string;
	date_ouverture: string;
	date_cloture: string | null;
	statut: "EN_COURS" | "CLOTUREE" | string;
} & Partial<DureeTraitement>;

type DureeFilter = "TOUS" | EtatDuree;

const FILTRES_DUREE: { valeur: DureeFilter; libelle: string }[] = [
	{ valeur: "TOUS", libelle: "Tous" },
	{ valeur: "EN_COURS", libelle: "En cours" },
	{ valeur: "EN_RETARD", libelle: "En retard" },
	{ valeur: "CLOTURE_ANTICIPEE", libelle: "Clôturé en avance" },
	{ valeur: "CLOTURE_DANS_LES_TEMPS", libelle: "Clôturé dans les temps" },
];

/** Badge de l'état de durée, sinon « Jour N sur 25 » pour un traitement en cours dans les temps. */
function celluleDuree(traitement: ApiTraitement) {
	const badge = badgeDuree(traitement.etat_duree);
	if (badge) {
		return (
			<span key={`duree-${traitement.id}`} className={`badge ${badge.classe}`}>
				{badge.libelle}
			</span>
		);
	}
	if (typeof traitement.jour_de_traitement === "number" && typeof traitement.duree_prevue_jours === "number") {
		return libelleJour(traitement as DureeTraitement);
	}
	return "—";
}

function getStatusLabel(status: ApiTraitement["statut"]) {
	switch (status) {
		case "EN_COURS":
			return "En cours";
		case "CLOTUREE":
			return "Clôturé";
		default:
			return status;
	}
}

export default function TraitementsPage() {
	const peutOuvrir = useCan("traitement", "create");
	const [traitements, setTraitements] = useState<ApiTraitement[]>([]);
	const [search, setSearch] = useState("");
	// Filtre côté API (`?etat_duree=`).
	const [dureeFilter, setDureeFilter] = useState<DureeFilter>("TOUS");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const normalizedSearch = search.trim().toLocaleLowerCase();
	const filteredTraitements = traitements.filter((traitement) =>
		[
			traitement.id,
			traitement.reference_lot,
			traitement.reference_bassin,
			traitement.reference_provende,
			getStatusLabel(traitement.statut),
			badgeDuree(traitement.etat_duree)?.libelle ?? "",
			traitement.date_ouverture,
			traitement.date_cloture ?? "",
		]
			.join(" ")
			.toLocaleLowerCase()
			.includes(normalizedSearch),
	);
	const {
		items: visibleTraitements,
		currentPage,
		totalPages,
		goToPage,
		startItem,
		endItem,
	} = usePagination(filteredTraitements, 10);

	useEffect(() => {
		let isActive = true;

		async function loadTraitements() {
			try {
				const liste = await getTraitements<ApiTraitement>(
					dureeFilter === "TOUS" ? {} : { etat_duree: dureeFilter },
				);
				if (isActive) {
					setTraitements(liste);
					setError("");
				}
			} catch (loadError) {
				if (isActive) {
					setTraitements([]);
					setError(
						loadError instanceof Error
							? loadError.message
							: "Impossible de charger les traitements.",
					);
				}
			} finally {
				if (isActive) {
					setLoading(false);
				}
			}
		}

		void loadTraitements();

		return () => {
			isActive = false;
		};
	}, [dureeFilter]);

	return (
		<div className="page">
			<PageHeader
				title="Traitements"
				description="Suivi des lots en traitement."
				action={peutOuvrir ? <Button href="/production/traitement/nouveau">+ Ouvrir un traitement</Button> : undefined}
			/>

			{error && <p role="alert" className="login-error">{error}</p>}
			{loading ? (
				<Squelette variante="liste" label="Chargement des traitements…" />
			) : error && dureeFilter === "TOUS" ? null : (
				// Filtre en erreur : la barre reste visible pour revenir à « Tous ».
				<div className="list-content">
					<div className="list-toolbar">
						<ListSearch
							value={search}
							onChange={(value) => {
								setSearch(value);
								goToPage(1);
							}}
							placeholder="Lot, bassin, provende, statut…"
							label="Rechercher un traitement"
						/>
						<label className="journal-filter">
							<span>Durée</span>
							<select
								value={dureeFilter}
								onChange={(event) => {
									setLoading(true);
									setDureeFilter(event.target.value as DureeFilter);
									goToPage(1);
								}}
							>
								{FILTRES_DUREE.map((filtre) => (
									<option key={filtre.valeur} value={filtre.valeur}>{filtre.libelle}</option>
								))}
							</select>
						</label>
						<span className="list-result-count">
							{filteredTraitements.length} {filteredTraitements.length === 1 ? "traitement" : "traitements"}
						</span>
					</div>

					<section className="ecloserie-section" aria-label="Liste des traitements">
						{visibleTraitements.length > 0 ? (
							<DataTable
								className="ecloserie-table table-with-actions"
								headers={["Traitement", "Lot", "Bassin", "Provende", "Statut", "Durée", "Ouvert le", "Clôturé le", "Actions"]}
								rows={visibleTraitements.map((traitement) => [
									<Link
										key={`traitement-${traitement.id}`}
										href={`/production/traitement/${traitement.id}`}
									>
										#{traitement.id}
									</Link>,
									traitement.reference_lot,
									traitement.reference_bassin,
									traitement.reference_provende,
									<span
										key={`statut-${traitement.id}`}
										className={`badge${traitement.statut === "CLOTUREE" ? " badge-amber" : " badge-green"}`}
									>
										{getStatusLabel(traitement.statut)}
									</span>,
									celluleDuree(traitement),
									formatDate(traitement.date_ouverture),
									formatDate(traitement.date_cloture),
									<DetailIconLink
										key={`actions-${traitement.id}`}
										href={`/production/traitement/${traitement.id}`}
										label={`Voir le détail du traitement #${traitement.id}`}
									/>,
								])}
							/>
						) : (
							<p className="list-empty-state">
								{traitements.length > 0
									? "Aucun traitement ne correspond à la recherche."
									: dureeFilter !== "TOUS"
										? "Aucun traitement dans cet état de durée."
										: "Aucun traitement enregistré pour le moment."}
							</p>
						)}
						<Pagination
							currentPage={currentPage}
							totalPages={totalPages}
							totalItems={filteredTraitements.length}
							startItem={startItem}
							endItem={endItem}
							onPageChange={goToPage}
						/>
					</section>
				</div>
			)}
		</div>
	);
}

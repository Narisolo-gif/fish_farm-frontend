"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { DetailIconLink } from "@/components/DetailIconLink";
import { ListSearch } from "@/components/ListSearch";
import { Pagination } from "@/components/Pagination";
import { PageHeader } from "@/components/PageHeader";
import { usePagination } from "@/app/hooks/usePagination";
import { useCan } from "@/lib/currentUser";
import { matchesSearch } from "@/lib/search";
import { getBassins } from "@/app/features/production/shared/bassins/services/bassinApi";
import {
	CATEGORIES_BASSIN,
	categorieLabel,
	type BassinRecord,
} from "@/app/features/production/shared/bassins/types/bassin.types";
import { Squelette } from "@/components/Chargement";

const rowsPerPage = 10;

/** Liste des bassins : lecture pour tous, « + Nouveau bassin » pour A et D. */
export default function BassinsPage() {
	const [bassins, setBassins] = useState<BassinRecord[]>([]);
	const [search, setSearch] = useState("");
	const [categorie, setCategorie] = useState("");
	const [statut, setStatut] = useState("");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const peutCreer = useCan("bassins", "create");

	useEffect(() => {
		let isActive = true;
		getBassins()
			.then((loaded) => {
				if (isActive) setBassins(loaded);
			})
			.catch((loadError: unknown) => {
				if (isActive) setError(loadError instanceof Error ? loadError.message : "Impossible de charger les bassins.");
			})
			.finally(() => {
				if (isActive) setLoading(false);
			});
		return () => {
			isActive = false;
		};
	}, []);

	const filteredBassins = bassins.filter(
		(bassin) =>
			(!categorie || bassin.categorie === categorie) &&
			(!statut || bassin.statut === statut) &&
			matchesSearch(
				[bassin.reference, categorieLabel(bassin.categorie), ...bassin.hapas.map((hapa) => hapa.nom)],
				search,
			),
	);
	const { items: visibleBassins, currentPage, totalPages, goToPage, startItem, endItem } = usePagination(
		filteredBassins,
		rowsPerPage,
	);

	return (
		<div className="page">
			<PageHeader
				eyebrow="Production"
				title="Bassins et hapas"
				description="Bassins de la ferme et leurs hapas."
				action={peutCreer ? <Button href="/bassins/new">+ Nouveau bassin</Button> : undefined}
			/>
			{error && <p role="alert" className="form-error">{error}</p>}
			{loading ? (
				<Squelette variante="liste" label="Chargement des bassins…" />
			) : error ? null : (
				<div className="list-content">
					<div className="list-toolbar lots-toolbar">
						<ListSearch
							value={search}
							onChange={(value) => {
								setSearch(value);
								goToPage(1);
							}}
							placeholder="Référence, hapa..."
							label="Rechercher un bassin"
						/>
						<label className="journal-filter">
							<span>Catégorie</span>
							<select
								value={categorie}
								onChange={(event) => {
									setCategorie(event.target.value);
									goToPage(1);
								}}
							>
								<option value="">Toutes</option>
								{CATEGORIES_BASSIN.map((item) => (
									<option key={item.value} value={item.value}>{item.label}</option>
								))}
							</select>
						</label>
						<label className="journal-filter">
							<span>Statut</span>
							<select
								value={statut}
								onChange={(event) => {
									setStatut(event.target.value);
									goToPage(1);
								}}
							>
								<option value="">Tous</option>
								<option value="ACTIF">Actifs</option>
								<option value="INACTIF">Inactifs</option>
							</select>
						</label>
						<span className="list-result-count">
							{filteredBassins.length} {filteredBassins.length === 1 ? "bassin" : "bassins"}
						</span>
					</div>
					<section className="ecloserie-section" aria-label="Liste des bassins">
						{visibleBassins.length > 0 ? (
							<DataTable
								className="ecloserie-table table-with-actions"
								headers={["Référence", "Catégorie", "Capacité", "Hapas actifs", "Statut", "Actions"]}
								rows={visibleBassins.map((bassin) => [
									<strong key={`${bassin.id}-ref`}>{bassin.reference}</strong>,
									categorieLabel(bassin.categorie),
									bassin.capacity.toLocaleString("fr-FR"),
									`${bassin.hapas.filter((hapa) => hapa.actif).length} / ${bassin.hapas.length}`,
									<span key={`${bassin.id}-statut`} className={`badge${bassin.statut === "ACTIF" ? " badge-green" : ""}`}>
										{bassin.statut === "ACTIF" ? "Actif" : "Inactif"}
									</span>,
									<DetailIconLink
										key={`bassin-${bassin.id}`}
										href={`/bassins/${bassin.id}`}
										label={`Ouvrir la fiche du bassin ${bassin.reference}`}
									/>,
								])}
							/>
						) : (
							<p className="list-empty-state">
								{bassins.length === 0 ? "Aucun bassin enregistré pour le moment." : "Aucun bassin ne correspond aux filtres."}
							</p>
						)}
						<Pagination
							currentPage={currentPage}
							totalPages={totalPages}
							totalItems={filteredBassins.length}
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

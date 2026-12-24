"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ActionIcon } from "@/components/ActionIcon";
import { DataTable } from "@/components/DataTable";
import { ListSearch } from "@/components/ListSearch";
import { Pagination } from "@/components/Pagination";
import { StatCard } from "@/components/ui";
import { usePagination } from "@/app/hooks/usePagination";
import { matchesSearch } from "@/lib/search";
import { useCan } from "@/lib/currentUser";
import { actionsJournal } from "@/app/features/production/shared/journal/journal.logic";
import { AnnulationDialog } from "@/app/features/production/shared/mortalite-ui/components/AnnulationDialog";
import type { JournalHapa } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";
import { ConsommationProvendeForm } from "@/app/features/production/shared/provende-ui/components/ConsommationProvendeForm";
import {
	formatGrammes,
	groupesSaisies,
	nombreJours,
	provendeAutorisee,
	resumeCumul,
	type GroupeSaisies,
} from "@/app/features/production/shared/provende-ui/provende.logic";
import {
	annulerSaisie,
	cumulProvende,
	getConsommations,
	getJoursManquants,
	getProvendes,
	getTotauxJournaliers,
	getTypesProvende,
} from "@/app/features/production/shared/provende-ui/services/provendeApi";
import {
	formatKg,
	toBackendDay,
	toKg,
	type ConsommationProvende,
	type CumulCible,
	type Provende,
	type TotalJournalier,
	type TypeProvendeCode,
} from "@/app/features/production/shared/provende-ui/types/provende.types";
import { Squelette } from "@/components/Chargement";
import { formatDate } from "@/lib/formatters";

const rowsPerPage = 10;
/** Limite backend de `jours-manquants`. */
const PERIODE_MAX_JOURS = 366;
const PERIODE_DEFAUT_JOURS = 30;

type StatutFilter = "TOUS" | "VALIDE" | "ANNULEE";

/** Clé d'une cible de distribution : un hapa, ou le bassin entier. */
type CibleKey = string;
const BASSIN_ENTIER: CibleKey = "bassin";

export type ConsommationProvendeJournalProps = {
	bassinId: number | null;
	/** Référence du bassin, affichée dans le formulaire de saisie. */
	bassinReference: string;
	/** Catégorie du bassin : fixe les types de provende proposés (Traitement seul en bassin de traitement). */
	bassinCategorie: string | null;
	/** Hapas de l'opération proposés à la saisie. */
	hapas?: JournalHapa[];
	/** Limite le journal aux hapas fournis (ex. : hapas d'un traitement). */
	restrictToHapas?: boolean;
	/** Date de début de l'opération (YYYY-MM-DD) : les distributions antérieures sont ignorées. */
	dateMin?: string | null;
	title?: string;
};

function addDays(day: string, days: number) {
	const date = new Date(`${day}T00:00:00Z`);
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

export function ConsommationProvendeJournal({
	bassinId,
	bassinReference,
	bassinCategorie,
	hapas = [],
	restrictToHapas = false,
	dateMin = null,
	title = "Journal de consommation de provende",
}: ConsommationProvendeJournalProps) {
	const actions = actionsJournal({
		peutSaisir: useCan("consommations_provende", "create"),
		peutAnnuler: useCan("consommations_provende", "annuler"),
		readOnly: false,
	});
	const [consommations, setConsommations] = useState<ConsommationProvende[]>([]);
	const [provendes, setProvendes] = useState<Provende[]>([]);
	const [typeCodes, setTypeCodes] = useState<Map<number, TypeProvendeCode>>(new Map());
	const [cumul, setCumul] = useState<CumulCible[]>([]);
	const [totaux, setTotaux] = useState<Map<CibleKey, TotalJournalier[]>>(new Map());
	const [joursManquants, setJoursManquants] = useState<Map<CibleKey, string[]>>(new Map());
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [statsError, setStatsError] = useState("");
	const [cumulError, setCumulError] = useState("");
	const [message, setMessage] = useState("");

	const [isFormOpen, setIsFormOpen] = useState(false);
	const [correction, setCorrection] = useState<GroupeSaisies | null>(null);
	const [annulation, setAnnulation] = useState<GroupeSaisies | null>(null);

	const [search, setSearch] = useState("");
	const [statutFilter, setStatutFilter] = useState<StatutFilter>("TOUS");
	const [hapaFilter, setHapaFilter] = useState<CibleKey>("TOUS");

	const scopeHapaIds = useMemo(() => new Set(hapas.map((hapa) => hapa.id)), [hapas]);
	// Clé stable : le parent recrée le tableau `hapas` à chaque rendu.
	const hapaIdsKey = hapas.map((hapa) => hapa.id).join(",");
	const cibles = useMemo<CibleKey[]>(
		() => (hapaIdsKey ? hapaIdsKey.split(",") : [BASSIN_ENTIER]),
		[hapaIdsKey],
	);

	const today = toBackendDay(new Date());
	const periodeMin = useMemo(() => {
		const limite = addDays(today, -(PERIODE_MAX_JOURS - 1));
		const debut = dateMin ?? addDays(today, -(PERIODE_DEFAUT_JOURS - 1));
		if (debut > today) return today;
		return debut < limite ? limite : debut;
	}, [dateMin, today]);

	const loadStats = useCallback(async () => {
		if (bassinId === null) return;
		const periode = { bassin: bassinId, date_min: periodeMin, date_max: today };
		try {
			const [totauxParCible, manquants] = await Promise.all([
				Promise.all(
					cibles.map((cible) =>
						getTotauxJournaliers({ ...periode, hapa: cible === BASSIN_ENTIER ? null : Number(cible) }),
					),
				),
				getJoursManquants(periode),
			]);
			setTotaux(new Map(cibles.map((cible, index) => [cible, totauxParCible[index]])));
			const parCible = new Map<CibleKey, string[]>();
			for (const item of manquants) {
				if (typeof item === "string") {
					parCible.set(BASSIN_ENTIER, [...(parCible.get(BASSIN_ENTIER) ?? []), item]);
				} else {
					parCible.set(String(item.id_hapa), item.jours_manquants);
				}
			}
			setJoursManquants(parCible);
			setStatsError("");
		} catch (error) {
			setStatsError(error instanceof Error ? error.message : "Impossible de charger les indicateurs.");
		}
	}, [bassinId, cibles, periodeMin, today]);

	// À part : un indicateur en échec ne doit jamais bloquer la saisie (liste des provendes).
	const loadCumul = useCallback(async () => {
		if (bassinId === null) return;
		try {
			setCumul((await cumulProvende(bassinId)).cibles);
			setCumulError("");
		} catch (error) {
			setCumul([]);
			setCumulError(
				`Total depuis le début du stade indisponible : ${
					error instanceof Error ? error.message : "erreur inconnue"
				}`,
			);
		}
	}, [bassinId]);

	const load = useCallback(async () => {
		if (bassinId === null) return;
		try {
			const [loadedConsommations, loadedProvendes, loadedTypes] = await Promise.all([
				getConsommations({ bassin: bassinId, date_min: dateMin ?? undefined }),
				getProvendes(),
				getTypesProvende(),
				loadStats(),
				loadCumul(),
			]);
			setConsommations(loadedConsommations);
			setProvendes(loadedProvendes);
			setTypeCodes(new Map(loadedTypes.map((type) => [type.id, type.type])));
			setLoadError("");
		} catch (error) {
			setLoadError(error instanceof Error ? error.message : "Impossible de charger le journal.");
		} finally {
			setIsLoading(false);
		}
	}, [bassinId, dateMin, loadStats, loadCumul]);

	useEffect(() => {
		void Promise.resolve().then(load);
	}, [load]);

	// Même règle que le backend : Traitement seul en bassin de traitement, tout sauf Traitement ailleurs.
	const provendesAutorisees = useMemo(
		() => provendes.filter((provende) => provendeAutorisee(typeCodes.get(provende.type_provende), bassinCategorie)),
		[provendes, typeCodes, bassinCategorie],
	);

	// En correction, la provende d'origine reste sélectionnable même si son type n'est plus proposé.
	const provendesFormulaire = useMemo(() => {
		if (!correction || provendesAutorisees.some((provende) => provende.id === correction.id_provende)) {
			return provendesAutorisees;
		}
		const origine = provendes.find((provende) => provende.id === correction.id_provende);
		return origine ? [...provendesAutorisees, origine] : provendesAutorisees;
	}, [correction, provendes, provendesAutorisees]);

	const scopedConsommations = useMemo(
		() =>
			consommations.filter(
				(consommation) =>
					!restrictToHapas || (consommation.id_hapa !== null && scopeHapaIds.has(consommation.id_hapa)),
			),
		[consommations, restrictToHapas, scopeHapaIds],
	);
	// Une ligne du journal = un envoi du formulaire (une ligne par hapa côté API).
	const groupes = useMemo(() => groupesSaisies(scopedConsommations), [scopedConsommations]);
	const resume = useMemo(
		() => resumeCumul(cumul, restrictToHapas ? scopeHapaIds : null),
		[cumul, restrictToHapas, scopeHapaIds],
	);

	const ciblesSelectionnees = hapaFilter === "TOUS" ? cibles : [hapaFilter];

	const totalKg = ciblesSelectionnees.reduce(
		(total, cible) => total + (totaux.get(cible) ?? []).reduce((somme, jour) => somme + toKg(jour.total_kg), 0),
		0,
	);
	const joursPeriode = nombreJours(periodeMin, today) ?? 0;
	const joursSansSaisie = new Set(ciblesSelectionnees.flatMap((cible) => joursManquants.get(cible) ?? [])).size;
	const statsReady = !isLoading && !statsError;

	const filteredGroupes = groupes.filter(
		(groupe) =>
			(statutFilter === "TOUS" || groupe.statut === statutFilter) &&
			(hapaFilter === "TOUS" || groupe.lignes.some((ligne) => String(ligne.id_hapa) === hapaFilter)) &&
			matchesSearch(
				[
					groupe.periode,
					groupe.reference_provende,
					groupe.type_provende,
					...groupe.lignes.map((ligne) => ligne.nom_hapa),
					groupe.observation,
					groupe.motif_annulation,
				],
				search,
			),
	);
	const { items: visible, currentPage, totalPages, goToPage, startItem, endItem } = usePagination(
		filteredGroupes,
		rowsPerPage,
	);

	function openForm(groupe: GroupeSaisies | null) {
		setMessage("");
		setCorrection(groupe);
		setIsFormOpen(true);
	}

	function closeForm() {
		setIsFormOpen(false);
		setCorrection(null);
	}

	if (bassinId === null) {
		return <p className="list-empty-state">Aucun bassin associé : le journal n&apos;est pas disponible.</p>;
	}

	const periodeLabel = `depuis le ${formatDate(periodeMin)}`;
	const avecHapas = hapas.length > 0;
	const headers = ["Période", "Provende", "Type", avecHapas ? "Hapas" : "Cible", "Total", "Observation", "Statut", "Actions"];

	return (
		<section className="treatment-mortality mortality-journal" aria-label={title}>
			<div className="stats-grid three">
				<StatCard
					label={`Total donné depuis le début ${resume.stade}`}
					value={statsReady && !cumulError ? formatKg(resume.totalKg) : "…"}
					detail={
						!statsReady || cumulError
							? undefined
							: resume.ouverture === null
								? "aucun stade en cours"
								: resume.derniere
									? `du ${formatDate(resume.ouverture)} au ${formatDate(resume.derniere)} (dernière saisie)`
									: `aucune saisie depuis le ${formatDate(resume.ouverture)}`
					}
				/>
				<StatCard label="Provende distribuée" value={statsReady ? formatKg(totalKg) : "…"} detail={periodeLabel} />
				<StatCard
					label="Jours couverts par une saisie"
					value={statsReady ? `${joursPeriode - joursSansSaisie} / ${joursPeriode}` : "…"}
					detail={
						joursSansSaisie === 0
							? `${periodeLabel}, aucun jour oublié`
							: `${periodeLabel}, ${joursSansSaisie} jour${joursSansSaisie > 1 ? "s" : ""} sans saisie${
									ciblesSelectionnees.length > 1 ? " sur au moins un hapa" : ""
								}`
					}
				/>
			</div>
			{statsError && <p className="form-error" role="alert">{statsError}</p>}
			{cumulError && <p className="form-error" role="alert">{cumulError}</p>}

			{!isLoading && resume.cibles.length > 0 && (
				<div className="provende-cumul">
					<h3>
						Total par {avecHapas ? "hapa" : "bassin"} depuis le début {resume.stade}
					</h3>
					<table className="provende-periode-table">
						<thead>
							<tr>
								<th scope="col">{avecHapas ? "Hapa" : "Cible"}</th>
								<th scope="col">Lot présent</th>
								<th scope="col">Depuis le</th>
								<th scope="col">Dernière saisie</th>
								<th scope="col" className="provende-cumul-total">Total</th>
							</tr>
						</thead>
						<tbody>
							{resume.cibles.map((cible) => (
								<tr key={cible.id_hapa ?? "bassin"}>
									<th scope="row">{cible.nom_hapa ?? "Bassin entier"}</th>
									<td>
										{cible.partage ? (
											<span className="badge badge-amber" title="Plusieurs lots se partagent la provende de cette cible.">
												partagé
											</span>
										) : (
											(cible.lot?.reference ?? "Aucun lot")
										)}
									</td>
									<td>{cible.date_ouverture_stade ? formatDate(cible.date_ouverture_stade) : "—"}</td>
									<td>{cible.derniere_saisie ? formatDate(cible.derniere_saisie) : "—"}</td>
									<td className="provende-cumul-total">
										{cible.total_kg === null ? "—" : formatKg(cible.total_kg)}
									</td>
								</tr>
							))}
						</tbody>
						{avecHapas && (
							<tfoot>
								<tr>
									<th scope="row" colSpan={4}>
										Bassin
									</th>
									<td className="provende-cumul-total">{formatKg(resume.totalKg)}</td>
								</tr>
							</tfoot>
						)}
					</table>
				</div>
			)}

			<div className="treatment-mortality-heading">
				<h2>{title}</h2>
				{actions.saisir && !isFormOpen && (
					<button className="button button-primary" type="button" onClick={() => openForm(null)} disabled={isLoading || Boolean(loadError)}>
						+ Saisie de provende
					</button>
				)}
			</div>

			{message && <p className="form-success" role="status">{message}</p>}

			{isFormOpen && (
				<ConsommationProvendeForm
					key={correction?.cle ?? "new"}
					bassinId={bassinId}
					bassinReference={bassinReference}
					bassinCategorie={bassinCategorie}
					hapas={hapas}
					cumul={cumul}
					provendes={provendesFormulaire}
					correction={correction}
					onCancel={closeForm}
					onSaved={(savedMessage) => {
						closeForm();
						setMessage(savedMessage);
						void load();
					}}
				/>
			)}

			{loadError ? (
				<p className="form-error" role="alert">{loadError}</p>
			) : isLoading ? (
				<Squelette variante="section" label="Chargement du journal…" />
			) : (
				<div className="list-content">
					<div className="list-toolbar">
						<ListSearch
							value={search}
							onChange={(value) => {
								setSearch(value);
								goToPage(1);
							}}
							placeholder="Provende, hapa, observation…"
							label="Rechercher dans le journal des saisies de provende"
						/>
						{avecHapas && (
							<label className="journal-filter">
								<span>Hapa</span>
								<select
									value={hapaFilter}
									onChange={(event) => {
										setHapaFilter(event.target.value);
										goToPage(1);
									}}
								>
									<option value="TOUS">Tous</option>
									{hapas.map((hapa) => (
										<option key={hapa.id} value={hapa.id}>{hapa.nom}</option>
									))}
								</select>
							</label>
						)}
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
								<option value="VALIDE">Validées</option>
								<option value="ANNULEE">Annulées</option>
							</select>
						</label>
						<span className="list-result-count" aria-live="polite">
							{filteredGroupes.length} saisie{filteredGroupes.length > 1 ? "s" : ""}
						</span>
					</div>
					{visible.length > 0 ? (
						<DataTable
							className="treatment-journal-table table-with-actions journal-table"
							headers={headers}
							rows={visible.map((groupe) => {
								const isValide = groupe.statut === "VALIDE";
								const detailHapas = groupe.lignes
									.map((ligne) => `${ligne.nom_hapa ?? "Bassin entier"} : ${formatGrammes(ligne.quantite_g)}`)
									.join(" · ");
								return [
									groupe.periode,
									groupe.reference_provende,
									groupe.type_provende,
									<span key={`${groupe.cle}-hapas`} className="provende-journal-hapas">
										{avecHapas && <strong>{groupe.lignes.length}</strong>}
										<small>{detailHapas}</small>
									</span>,
									formatKg(groupe.totalG / 1000),
									groupe.observation || "—",
									isValide ? (
										<span key={`${groupe.cle}-statut`} className="badge badge-green">Validée</span>
									) : (
										<span
											key={`${groupe.cle}-statut`}
											className="badge badge-amber"
											title={groupe.motif_annulation ? `Motif : ${groupe.motif_annulation}` : undefined}
										>
											Annulée
										</span>
									),
									isValide && (actions.corriger || actions.annuler) ? (
										<div key={`${groupe.cle}-actions`} className="lot-actions">
											{actions.corriger && (
												<button
													type="button"
													className="button button-ghost icon-button"
													onClick={() => openForm(groupe)}
													aria-label={`Corriger la saisie ${groupe.periode}`}
													title="Corriger"
												>
													<ActionIcon name="edit" />
												</button>
											)}
											{actions.annuler && (
												<button
													type="button"
													className="button button-danger icon-button"
													onClick={() => {
														setMessage("");
														setAnnulation(groupe);
													}}
													aria-label={`Annuler la saisie ${groupe.periode}`}
													title="Annuler"
												>
													<ActionIcon name="cancel" />
												</button>
											)}
										</div>
									) : (
										"—"
									),
								];
							})}
						/>
					) : (
						<p className="list-empty-state">
							{groupes.length === 0 ? "Aucune saisie de provende enregistrée." : "Aucune saisie ne correspond aux filtres."}
						</p>
					)}
					<Pagination
						currentPage={currentPage}
						totalPages={totalPages}
						totalItems={filteredGroupes.length}
						startItem={startItem}
						endItem={endItem}
						onPageChange={goToPage}
					/>
					<p className="helper-text">
						Une saisie erronée s&apos;annule avec un motif, puis se ressaisit (rien n&apos;est effacé).
					</p>
				</div>
			)}

			{annulation && (
				<AnnulationDialog
					title="Annuler la saisie de provende"
					description={`${formatKg(annulation.totalG / 1000)} de ${annulation.reference_provende}, ${annulation.periode}${
						avecHapas
							? `, ${annulation.lignes.length} hapa${annulation.lignes.length > 1 ? "s" : ""} (${annulation.lignes
									.map((ligne) => ligne.nom_hapa)
									.join(", ")})`
							: ""
					}. La saisie restera visible avec le statut « Annulée ».`}
					onClose={() => setAnnulation(null)}
					onConfirm={async (motif) => {
						await annulerSaisie(annulation.ids, motif);
						setAnnulation(null);
						setMessage("Saisie annulée.");
						await load();
					}}
				/>
			)}
		</section>
	);
}

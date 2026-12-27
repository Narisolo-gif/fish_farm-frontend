"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { StatCard } from "@/components/ui";
import { formatDate, formatDecimal, todayIso } from "@/lib/formatters";
import { useCan } from "@/lib/currentUser";
import { AssistantIaAlerte, useExplicationsAlertes } from "@/app/features/production/grossissements/components/AssistantIaAlerte";
import { CourbeSuivi } from "@/app/features/production/grossissements/components/CourbeSuivi";
import { getSuivi } from "@/app/features/production/grossissements/services/grossissementApi";
import { cartesSuivi, pointsCourbe, presentationAlerte } from "@/app/features/production/grossissements/suivi.logic";
import type { LotGrossissementRecord, SuiviLot } from "@/app/features/production/grossissements/types/grossissement.types";
import { Squelette } from "@/components/Chargement";

const MESURES_ENV: { cle: string; libelle: string; unite: string }[] = [
	{ cle: "temperature_eau", libelle: "Température de l'eau", unite: "°C" },
	{ cle: "temperature_air", libelle: "Température de l'air", unite: "°C" },
	{ cle: "oxygene", libelle: "Oxygène", unite: "mg/L" },
	{ cle: "ph", libelle: "pH", unite: "" },
	{ cle: "nitrite", libelle: "Nitrite", unite: "mg/L" },
	{ cle: "nitrate", libelle: "Nitrate", unite: "mg/L" },
	{ cle: "ammoniac", libelle: "Ammoniac", unite: "mg/L" },
];

/**
 * Onglet Dashboard : suivi de cycle du lot (`lots-grossissement/{id}/suivi/`,
 * CONTEXTE_PHASE4_PAGE_SUIVI.md). Lecture seule, aucune valeur recalculée.
 * Rechargé quand le lot change (pesée, correction, annulation, clôture, évacuation).
 */
export function GrossissementDashboard({ lot }: { lot: LotGrossissementRecord }) {
	const [suivi, setSuivi] = useState<SuiviLot | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const explications = useExplicationsAlertes(lot.id);
	const peutExporter = useCan("lots_grossissement", "exporter_cycle");
	const [exportEnCours, setExportEnCours] = useState(false);
	const [erreurExport, setErreurExport] = useState("");

	// Export Excel du cycle : exceljs n'est chargé qu'au clic (import dynamique).
	async function exporter(donnees: SuiviLot) {
		setExportEnCours(true);
		setErreurExport("");
		try {
			const { telechargerCycle } = await import("@/app/features/production/grossissements/exportExcel");
			await telechargerCycle(donnees, todayIso());
		} catch {
			setErreurExport("Impossible de générer le fichier Excel.");
		} finally {
			setExportEnCours(false);
		}
	}

	// Clé de rechargement : ce qui change après une action sur le lot.
	const version = `${lot.id}|${lot.date_derniere_pesee ?? ""}|${lot.poids_moyen_actuel ?? ""}|${lot.statut}|${lot.evacue_le ?? ""}`;

	const charger = useCallback(() => {
		setIsLoading(true);
		setError("");
		getSuivi(lot.id)
			.then(setSuivi)
			.catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Impossible de charger le suivi du lot."))
			.finally(() => setIsLoading(false));
	}, [lot.id]);

	useEffect(() => {
		void Promise.resolve().then(charger);
	}, [charger, version]);

	if (error) {
		return (
			<section className="grossissement-dashboard" aria-label="Dashboard du grossissement">
				<p className="form-error" role="alert">{error}</p>
				<button className="button button-ghost" type="button" onClick={charger}>Réessayer</button>
			</section>
		);
	}
	if (isLoading && !suivi) {
		return <Squelette variante="section" label="Chargement du suivi du lot…" />;
	}
	if (!suivi) return null;

	const cloture = suivi.lot.statut === "CLOTURE";
	const prochaine = suivi.calendrier.prochaine_pesee;
	const env = suivi.parametres_environnementaux;
	// L'alerte expliquée doit toujours figurer dans le suivi (elle a pu disparaître au rechargement).
	const alerteExpliquee = suivi.alertes.find((alerte) => alerte.code === explications.codeChoisi);

	return (
		<section className="grossissement-dashboard" aria-label="Dashboard du grossissement">
			{peutExporter && (
				<div className="suivi-export">
					<button
						className="button button-ghost button-excel"
						type="button"
						disabled={exportEnCours}
						onClick={() => void exporter(suivi)}
					>
						{exportEnCours ? "Préparation…" : "Exporter (Excel)"}
					</button>
					{erreurExport && <p className="form-error" role="alert">{erreurExport}</p>}
				</div>
			)}
			{cloture && (
				<p className="helper-text suivi-bandeau" role="status">
					Cycle clôturé : les valeurs restent consultables.
					{suivi.lot.evacuation_requise && " Bassin non évacué : l'action « Évacuer le bassin » est en haut de la fiche."}
				</p>
			)}
			{/* Ordre du backend conservé : déjà trié du plus grave au moins grave. */}
			{suivi.alertes.map((alerte) => {
				const p = presentationAlerte(alerte.niveau);
				return (
					<div key={alerte.code} className="suivi-alerte">
						<p className={p.classe} role={p.role}>
							<span aria-hidden="true">{p.icone} </span>
							<strong>{p.libelle} :</strong> {alerte.message}
						</p>
						<button
							className="button button-ghost button-petit"
							type="button"
							aria-label={`Expliquer l'alerte ${alerte.message}`}
							disabled={explications.enCours}
							onClick={() => explications.expliquer(alerte.code)}
						>
							Expliquer
						</button>
					</div>
				);
			})}
			{alerteExpliquee && (
				<AssistantIaAlerte
					key={explications.ouverture}
					alerte={alerteExpliquee}
					etat={explications.etat(alerteExpliquee.code)}
					enCours={explications.enCours}
					onRegenerer={() => explications.expliquer(alerteExpliquee.code, true)}
				/>
			)}

			<div className="stats-grid suivi-stats">
				{cartesSuivi(suivi).map((carte) => (
					<StatCard
						key={carte.cle}
						label={carte.libelle}
						value={carte.valeur === null ? "—" : `${formatDecimal(carte.valeur)}${carte.unite ? ` ${carte.unite}` : ""}`}
						detail={
							carte.secondaire === null
								? carte.nature
								: carte.cle === "biomasse"
									? `${carte.secondaire.toLocaleString("fr-FR")} ${carte.libelleSecondaire} · ${carte.nature}`
									: carte.cle === "poids_moyen"
										? `jour ${carte.secondaire} · ${carte.nature}`
										: `${formatDecimal(carte.secondaire)} ${carte.libelleSecondaire}`
						}
					/>
				))}
			</div>

			<dl className="treatment-meta">
				<div>
					<dt>Jour de cycle</dt>
					<dd>{suivi.lot.jour_de_cycle ?? "—"}</dd>
				</div>
				<div>
					<dt>Effectif vivant</dt>
					<dd>{suivi.lot.effectif_vivant_actuel?.toLocaleString("fr-FR") ?? "—"}</dd>
				</div>
				{!cloture && (
					<div>
						<dt>Prochaine pesée</dt>
						<dd>
							{prochaine ? `n° ${prochaine.numero}, le ${formatDate(prochaine.date_prevue)} (J${prochaine.jour_cible})` : "—"}{" "}
							{prochaine?.en_retard && <span className="badge badge-amber">{prochaine.jours_de_retard} j de retard</span>}
						</dd>
					</div>
				)}
				<div>
					<dt>Seuil de vente</dt>
					<dd>
						{suivi.seuil.poids_vente_g === null ? "—" : `${formatDecimal(suivi.seuil.poids_vente_g, 0)} g`}{" "}
						{suivi.seuil.fin_cycle_possible && <span className="badge badge-green">Fin de cycle possible</span>}
					</dd>
				</div>
			</dl>

			{suivi.nombre_pesees === 0 && (
				<p className="list-empty-state">
					Aucune pesée enregistrée.{prochaine ? ` Première pesée prévue le ${formatDate(prochaine.date_prevue)}.` : ""}
				</p>
			)}

			<div className="suivi-charts">
				<CourbeSuivi
					titre="Poids moyen"
					unite="g"
					nature="mesuré sur échantillon"
					avecInitial
					ligne={pointsCourbe(suivi, "poids_moyen", { avecInitial: true })}
					libelleLigne="Poids moyen mesuré sur échantillon"
					seuil={suivi.seuil.poids_vente_g}
				/>
				<CourbeSuivi
					titre="Biomasse"
					unite="kg"
					nature="estimée"
					avecInitial
					ligne={pointsCourbe(suivi, "biomasse_kg", { avecInitial: true })}
					libelleLigne="Biomasse estimée à partir du poids moyen"
				/>
				<CourbeSuivi
					titre="GMQ"
					unite="g/j"
					nature="calculé"
					avecInitial={false}
					barres={pointsCourbe(suivi, "gmq_periode", { avecInitial: false })}
					libelleBarres="GMQ de la période (depuis la pesée précédente)"
					ligne={pointsCourbe(suivi, "gmq_cumule", { avecInitial: false })}
					libelleLigne="GMQ cumulé (depuis la mise en place)"
				/>
				<CourbeSuivi
					titre="ICA"
					unite=""
					nature="calculé"
					avecInitial={false}
					barres={pointsCourbe(suivi, "ic_periode", { avecInitial: false })}
					libelleBarres="ICA de la période"
					ligne={pointsCourbe(suivi, "ic_cumule", { avecInitial: false })}
					libelleLigne="ICA cumulé (kg d'aliment par kg de gain)"
				/>
			</div>

			<section className="panel grossissement-chart-panel" aria-label="Derniers paramètres environnementaux">
				<h3 className="suivi-chart-title">
					Derniers paramètres environnementaux{" "}
					{env?.date_heure_prelevement && <small>({formatDate(String(env.date_heure_prelevement))})</small>}
				</h3>
				{env ? (
					<dl className="treatment-meta">
						{MESURES_ENV.map(({ cle, libelle, unite }) => (
							<div key={cle}>
								<dt>{libelle}</dt>
								<dd>{env[cle] === null || env[cle] === undefined ? "—" : `${formatDecimal(env[cle] as number)}${unite ? ` ${unite}` : ""}`}</dd>
							</div>
						))}
					</dl>
				) : (
					<p className="list-empty-state">Aucun prélèvement pour ce bassin.</p>
				)}
			</section>

			{suivi.autres_lots_du_bassin.length > 0 && (
				<p className="helper-text">
					Autre(s) lot(s) en cours dans ce bassin :{" "}
					{suivi.autres_lots_du_bassin.map((autre, index) => (
						<span key={autre.id}>
							{index > 0 && ", "}
							<Link href={`/production/grossissement/${autre.id}`}>{autre.code}</Link>
						</span>
					))}
				</p>
			)}

			<p className="grossissement-dashboard-note">
				À venir : homogénéité des poids (courbe de Gauss) et sexage.
			</p>
		</section>
	);
}

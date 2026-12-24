"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouteur } from "@/lib/useRouteur";
import { DataTable } from "@/components/DataTable";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import { useCan } from "@/lib/currentUser";
import { dernierAppelSeul } from "@/lib/dernierAppel";
import { formatDate, formatDecimal, todayIso } from "@/lib/formatters";
import {
	cloturerTraitement,
	getApercuCloture,
} from "@/app/features/production/traitement/services/traitementApi";
import type {
	ApercuClotureTraitement,
	TraitementDetailData,
} from "@/app/features/production/traitement/types/traitement.types";
import { Squelette } from "@/components/Chargement";

function nombre(valeur: number) {
	return valeur.toLocaleString("fr-FR");
}

/** Tableau en lecture seule de l'aperçu (guide § 4.2) : rien n'est recalculé côté client. */
function ApercuTable({ apercu }: { apercu: ApercuClotureTraitement }) {
	return (
		<DataTable
			className="treatment-journal-table"
			headers={[
				"Lot",
				"Espèce",
				"Bassin",
				"Ouverture",
				"Clôture",
				"Durée (j)",
				"Effectif initial",
				"Effectif final",
				"Morts et pertes",
				"Taux de survie",
			]}
			rows={[[
				apercu.reference_lot,
				apercu.espece,
				apercu.reference_bassin,
				formatDate(apercu.date_ouverture),
				formatDate(apercu.date_cloture),
				nombre(apercu.duree_jours),
				nombre(apercu.effectif_initial),
				nombre(apercu.effectif_final),
				nombre(apercu.morts_et_pertes),
				apercu.taux_survie === null ? "—" : `${formatDecimal(apercu.taux_survie)} %`,
			]]}
		/>
	);
}

type LigneBilan = { libelle: string; valeur: string; style?: "total" | "resultat" };

function BlocBilan({ titre, lignes }: { titre: string; lignes: LigneBilan[] }) {
	return (
		<section className="closure-bilan-bloc" aria-label={titre}>
			<h4>{titre}</h4>
			<dl>
				{lignes.map(({ libelle, valeur, style }) => (
					<div key={libelle} className={style ? `is-${style}` : undefined}>
						<dt>{libelle}</dt>
						<dd>{valeur}</dd>
					</div>
				))}
			</dl>
		</section>
	);
}

/** Aperçu dans la boîte de validation, en style bilan : libellé à gauche, valeur alignée à droite. */
function ApercuBilan({ apercu }: { apercu: ApercuClotureTraitement }) {
	return (
		<div className="closure-bilan">
			<BlocBilan
				titre="Lot et période"
				lignes={[
					{ libelle: "Lot", valeur: apercu.reference_lot },
					{ libelle: "Espèce", valeur: apercu.espece },
					{ libelle: "Bassin", valeur: apercu.reference_bassin },
					{ libelle: "Ouverture", valeur: formatDate(apercu.date_ouverture) },
					{ libelle: "Clôture", valeur: formatDate(apercu.date_cloture) },
					{ libelle: "Durée", valeur: `${nombre(apercu.duree_jours)} j` },
				]}
			/>
			<BlocBilan
				titre="Effectifs"
				lignes={[
					{ libelle: "Effectif initial", valeur: nombre(apercu.effectif_initial) },
					{ libelle: "Morts et pertes", valeur: `− ${nombre(apercu.morts_et_pertes)}` },
					{ libelle: "Effectif final", valeur: nombre(apercu.effectif_final), style: "total" },
					{
						libelle: "Taux de survie",
						valeur: apercu.taux_survie === null ? "—" : `${formatDecimal(apercu.taux_survie)} %`,
						style: "resultat",
					},
				]}
			/>
		</div>
	);
}

type Etape = "ferme" | "validation" | "mise-en-stock";

/**
 * Récapitulatif et clôture du traitement : aperçu en lecture pour tous ; « Clôturer » pour A et D.
 * « OK » envoie la clôture, puis le dialogue « Mettre en stock maintenant ? » enchaîne (ou non)
 * vers la mise en stock préremplie avec le lot.
 */
export function ClotureSection({
	traitement,
	onCloture,
}: {
	traitement: TraitementDetailData;
	onCloture: () => void;
}) {
	const router = useRouteur();
	const peutCloturer = useCan("traitement", "cloturer");
	const estCloture = traitement.statut === "CLOTUREE";

	const [recap, setRecap] = useState<ApercuClotureTraitement | null>(null);
	const [erreurRecap, setErreurRecap] = useState("");
	const [etape, setEtape] = useState<Etape>("ferme");
	const [dateCloture, setDateCloture] = useState(todayIso);
	const [apercu, setApercu] = useState<ApercuClotureTraitement | null>(null);
	const [chargementApercu, setChargementApercu] = useState(false);
	const [envoi, setEnvoi] = useState(false);
	const [erreurs, setErreurs] = useState<string[]>([]);
	const [erreurDate, setErreurDate] = useState<string[]>([]);
	const [message, setMessage] = useState("");

	const apercuDernier = useMemo(() => dernierAppelSeul(getApercuCloture), []);

	// Récapitulatif : à la date du jour pour un traitement en cours, à la vraie date de clôture sinon.
	useEffect(() => {
		let actif = true;
		getApercuCloture(traitement.id).then(
			(resultat) => {
				if (actif) {
					setRecap(resultat);
					setErreurRecap("");
				}
			},
			(erreur: unknown) => {
				if (actif) {
					setErreurRecap(erreur instanceof Error ? erreur.message : "Impossible de charger le récapitulatif.");
				}
			},
		);
		return () => {
			actif = false;
		};
	}, [traitement.id, traitement.statut]);

	// Boîte de validation : l'aperçu suit la date choisie ; seule la dernière réponse compte.
	useEffect(() => {
		if (etape !== "validation" || !dateCloture) {
			return;
		}
		let actif = true;
		apercuDernier(traitement.id, dateCloture).then(
			(resultat) => {
				if (actif && resultat) {
					setApercu(resultat);
					setErreurs([]);
					setChargementApercu(false);
				}
			},
			(erreur: unknown) => {
				if (actif) {
					setApercu(null);
					setErreurs(erreur instanceof ApiError ? messagesHorsChamps(erreur, []) : ["Impossible de charger l'aperçu."]);
					setChargementApercu(false);
				}
			},
		);
		return () => {
			actif = false;
		};
	}, [etape, dateCloture, traitement.id, apercuDernier]);

	function ouvrir() {
		setDateCloture(todayIso());
		setApercu(null);
		setErreurs([]);
		setErreurDate([]);
		setMessage("");
		setChargementApercu(true);
		setEtape("validation");
	}

	async function valider() {
		setEnvoi(true);
		setErreurs([]);
		setErreurDate([]);
		try {
			const resultat = await cloturerTraitement(traitement.id, dateCloture);
			setMessage(resultat.message);
			setEtape("mise-en-stock");
		} catch (erreur) {
			if (erreur instanceof ApiError) {
				setErreurDate(erreur.fieldErrors.date_cloture ?? []);
				setErreurs(messagesHorsChamps(erreur, ["date_cloture"]));
			} else {
				setErreurs(["Impossible de clôturer ce traitement."]);
			}
		} finally {
			setEnvoi(false);
		}
	}

	function refuserMiseEnStock() {
		setEtape("ferme");
		onCloture();
	}

	const okDesactive = envoi || chargementApercu || !apercu?.cloturable;

	return (
		<section className="treatment-closure" aria-labelledby="treatment-closure-title">
			<h2 id="treatment-closure-title">Récapitulatif du traitement</h2>
			{erreurRecap && <p className="form-error" role="alert">{erreurRecap}</p>}
			{recap ? <ApercuTable apercu={recap} /> : !erreurRecap && <Squelette variante="section" label="Chargement du récapitulatif…" />}
			{estCloture ? (
				<p className="helper-text">
					<span className="badge badge-amber">Clôturé</span> Les hapas restent bloqués jusqu&apos;à la mise en stock.
				</p>
			) : (
				recap && <p className="helper-text">Valeurs à la date du jour, avant clôture.</p>
			)}
			{message && <p className="form-success" role="status">{message}</p>}
			{!estCloture && peutCloturer && (
				<div className="form-actions">
					<button className="button button-primary" type="button" onClick={ouvrir}>
						Clôturer
					</button>
				</div>
			)}

			{etape === "validation" && (
				<div className="treatment-confirmation-backdrop">
					<section
						className="treatment-confirmation-dialog closure-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="confirm-treatment-closure-title"
					>
						<h3 id="confirm-treatment-closure-title">Clôturer le traitement du lot {traitement.reference_lot}</h3>
						<label className="closure-date">
							Date de clôture
							<input
								type="date"
								value={dateCloture}
								max={todayIso()}
								min={traitement.date_ouverture.slice(0, 10)}
								onChange={(event) => {
									setChargementApercu(true);
									setDateCloture(event.target.value);
								}}
								required
							/>
						</label>
						{erreurDate.map((texte) => (
							<p key={texte} className="form-error" role="alert">{texte}</p>
						))}
						{chargementApercu && !apercu && <p className="helper-text" role="status">Calcul de l&apos;aperçu…</p>}
						{apercu && <ApercuBilan apercu={apercu} />}
						{/* Retour 3 : avertissement seulement ; « OK » dépend de `cloturable`, pas de lui. */}
						{apercu?.cloture_anticipee && apercu.avertissement && (
							<p className="form-warning" role="status">{apercu.avertissement}</p>
						)}
						{apercu && !apercu.cloturable && apercu.raison_refus && (
							<p className="form-error" role="alert">{apercu.raison_refus}</p>
						)}
						{erreurs.map((texte) => (
							<p key={texte} className="form-error" role="alert">{texte}</p>
						))}
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setEtape("ferme")} disabled={envoi}>
								Annuler
							</button>
							<button className="button button-primary" type="button" onClick={() => void valider()} disabled={okDesactive}>
								{envoi ? "Clôture…" : "OK"}
							</button>
						</div>
					</section>
				</div>
			)}

			{etape === "mise-en-stock" && (
				<div className="treatment-confirmation-backdrop">
					<section
						className="treatment-confirmation-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="treatment-stock-title"
						aria-describedby="treatment-stock-description"
					>
						<h3 id="treatment-stock-title">Mettre en stock maintenant ?</h3>
						<p id="treatment-stock-description">
							{message} Sans mise en stock, le lot reste en traitement et ses hapas sont bloqués : aucune mortalité ni perte ne peut y être saisie.
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={refuserMiseEnStock}>
								Non
							</button>
							<button
								className="button button-primary"
								type="button"
								onClick={() => router.push(`/production/stock/nouveau?lot=${traitement.id_lot}`)}
							>
								Oui
							</button>
						</div>
					</section>
				</div>
			)}
		</section>
	);
}

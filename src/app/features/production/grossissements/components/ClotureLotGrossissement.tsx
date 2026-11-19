"use client";

import { useState } from "react";
import { ApiError } from "@/lib/apiErrors";
import { useCan } from "@/lib/currentUser";
import { formatDecimal } from "@/lib/formatters";
import {
	cloturerLot,
	evacuer,
	getApercuClotureLot,
} from "@/app/features/production/grossissements/services/grossissementApi";
import type {
	ApercuClotureLot,
	LotGrossissementRecord,
} from "@/app/features/production/grossissements/types/grossissement.types";
import { Squelette } from "@/components/Chargement";

function formatDate(value: string | null) {
	if (!value) return "—";
	const [annee, mois, jour] = value.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : value;
}

function nombre(valeur: number | null) {
	return valeur === null ? "—" : valeur.toLocaleString("fr-FR");
}

function grammes(valeur: number | null) {
	return valeur === null ? "—" : `${formatDecimal(valeur)} g`;
}

function messageErreur(error: unknown, defaut: string) {
	if (error instanceof ApiError) {
		const champs = Object.values(error.fieldErrors).flat();
		return [error.generalMessage, ...champs].filter(Boolean).join(" ") || error.message;
	}
	return error instanceof Error ? error.message : defaut;
}

/**
 * Clôture du lot et évacuation du bassin (guide § 4.7, A et D) :
 * « Clôturer le lot » → aperçu en lecture seule (`raison_refus` si refus) → « Valider »
 * → « Évacuer le bassin ? ». « Évacuer le bassin » reste sur la fiche tant que `evacuation_requise`.
 */
export function ClotureLotGrossissement({
	lot,
	onLotChanged,
	onMessage,
}: {
	lot: LotGrossissementRecord;
	onLotChanged: (lot: LotGrossissementRecord) => void;
	onMessage: (message: string) => void;
}) {
	const peutCloturer = useCan("lots_grossissement", "cloturer");
	const peutEvacuer = useCan("lots_grossissement", "evacuer");

	const [apercu, setApercu] = useState<ApercuClotureLot | null>(null);
	const [isClotureOpen, setIsClotureOpen] = useState(false);
	const [isEvacuationOpen, setIsEvacuationOpen] = useState(false);
	const [observation, setObservation] = useState("");
	const [error, setError] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);

	function ouvrirCloture() {
		setIsClotureOpen(true);
		setApercu(null);
		setError("");
		setObservation("");
		setIsLoading(true);
		getApercuClotureLot(lot.id)
			.then(setApercu)
			.catch((loadError: unknown) => setError(messageErreur(loadError, "Impossible de charger l'aperçu de clôture.")))
			.finally(() => setIsLoading(false));
	}

	function valider() {
		setIsSubmitting(true);
		setError("");
		cloturerLot(lot.id, observation)
			.then((resultat) => {
				const { message, ...cloture } = resultat;
				onLotChanged(cloture);
				onMessage(message);
				setIsClotureOpen(false);
				if (cloture.evacuation_requise && peutEvacuer) setIsEvacuationOpen(true);
			})
			.catch((submitError: unknown) => setError(messageErreur(submitError, "Impossible de clôturer le lot.")))
			.finally(() => setIsSubmitting(false));
	}

	function confirmerEvacuation() {
		setIsSubmitting(true);
		setError("");
		evacuer(lot.id)
			.then((resultat) => {
				const { message, ...evacue } = resultat;
				onLotChanged(evacue);
				onMessage(message);
				setIsEvacuationOpen(false);
			})
			.catch((submitError: unknown) => setError(messageErreur(submitError, "Impossible d'évacuer le bassin.")))
			.finally(() => setIsSubmitting(false));
	}

	const actif = lot.statut === "ACTIF";
	const evacuationAFaire = lot.statut === "CLOTURE" && lot.evacuation_requise;

	return (
		<>
			<div className="lot-actions">
				{actif && peutCloturer && (
					<button className="button button-primary" type="button" onClick={ouvrirCloture}>
						Clôturer le lot
					</button>
				)}
				{evacuationAFaire && peutEvacuer && (
					<button
						className="button button-danger"
						type="button"
						onClick={() => {
							setError("");
							setIsEvacuationOpen(true);
						}}
					>
						Évacuer le bassin
					</button>
				)}
			</div>

			{isClotureOpen && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isSubmitting && setIsClotureOpen(false)}>
					<div
						className="user-dialog closure-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="cloture-lot-title"
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id="cloture-lot-title">Clôturer le lot {lot.code}</h2>
						{isLoading && <Squelette variante="section" label="Chargement de l'aperçu…" />}
						{apercu && (
							<>
								<div className="closure-bilan">
									<section className="closure-bilan-bloc" aria-label="Cycle">
										<h4>Cycle</h4>
										<dl>
											<div><dt>Lot</dt><dd>{apercu.code}</dd></div>
											<div><dt>Mise en place</dt><dd>{formatDate(lot.date_mise_en_place)}</dd></div>
											<div><dt>Clôture</dt><dd>{formatDate(apercu.date_cloture)}</dd></div>
											<div><dt>Dernière pesée</dt><dd>{formatDate(apercu.date_derniere_pesee)}</dd></div>
										</dl>
									</section>
									<section className="closure-bilan-bloc" aria-label="Résultats">
										<h4>Résultats</h4>
										<dl>
											<div><dt>Effectif initial</dt><dd>{nombre(apercu.effectif_initial)}</dd></div>
											<div className="is-total"><dt>Effectif final</dt><dd>{nombre(apercu.effectif_final)}</dd></div>
											<div><dt>Poids moyen initial</dt><dd>{grammes(apercu.poids_moyen_initial)}</dd></div>
											<div><dt>Poids moyen final</dt><dd>{grammes(apercu.poids_moyen_final)}</dd></div>
											<div><dt>Seuil de vente</dt><dd>{grammes(apercu.seuil_poids_vente_g)}</dd></div>
											<div className="is-resultat">
												<dt>Écart de poids</dt>
												<dd>{apercu.ecart_poids_pourcentage === null ? "—" : `${formatDecimal(apercu.ecart_poids_pourcentage)} %`}</dd>
											</div>
										</dl>
									</section>
								</div>
								{!apercu.cloturable && apercu.raison_refus && (
									<p className="form-error" role="alert">{apercu.raison_refus}</p>
								)}
								{apercu.cloturable && (
									<label>
										Observation
										<textarea rows={3} value={observation} onChange={(event) => setObservation(event.target.value)} />
									</label>
								)}
							</>
						)}
						{error && <p className="form-error" role="alert">{error}</p>}
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setIsClotureOpen(false)} disabled={isSubmitting}>
								Annuler
							</button>
							<button
								className="button button-primary"
								type="button"
								onClick={valider}
								disabled={isSubmitting || !apercu?.cloturable}
							>
								{isSubmitting ? "Clôture..." : "Valider"}
							</button>
						</div>
					</div>
				</div>
			)}

			{isEvacuationOpen && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isSubmitting && setIsEvacuationOpen(false)}>
					<div
						className="user-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="evacuation-title"
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id="evacuation-title">Évacuer le bassin ?</h2>
						<p className="helper-text">
							L&apos;effectif final du lot sort du bassin {lot.reference_bassin}. Si vous répondez « Non », l&apos;action reste
							disponible sur la fiche.
						</p>
						{error && <p className="form-error" role="alert">{error}</p>}
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setIsEvacuationOpen(false)} disabled={isSubmitting}>
								Non
							</button>
							<button className="button button-danger" type="button" onClick={confirmerEvacuation} disabled={isSubmitting}>
								{isSubmitting ? "Évacuation..." : "Oui, évacuer"}
							</button>
						</div>
					</div>
				</div>
			)}
		</>
	);
}

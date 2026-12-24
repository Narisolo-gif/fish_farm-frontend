"use client";

import { useEffect, useState } from "react";
import { useCan } from "@/lib/currentUser";
import { ApiError } from "@/lib/apiErrors";
import { Squelette } from "@/components/Chargement";
import {
	apercuClotureStock,
	cloturerStock,
	type ApercuClotureStock,
} from "@/app/features/production/stocks/services/stockApi";

function nombre(valeur: number) {
	return valeur.toLocaleString("fr-FR");
}

/** Aperçu reçu pour un rechargement donné : un ancien aperçu n'est pas affiché. */
type ApercuRecu = { cle: string; apercu: ApercuClotureStock | null; erreur: string };

/**
 * Clôture manuelle d'un lot 100 % vente (guide § 4.3, retour 6). Piloté par `apercu-cloture/`
 * (tous les rôles) : stock restant par hapa ; le bouton (A, D) reste désactivé, raison affichée,
 * tant que les hapas vente ne sont pas vides.
 */
export function ClotureStockVente({
	stockId,
	rechargement,
	ouvrirConfirmation = false,
	onCloture,
}: {
	stockId: number;
	/** Change après une vente ou une annulation : l'aperçu est relu. */
	rechargement: number;
	/** Arrivée depuis une vente qui a vidé le lot : ouvrir la confirmation dès que possible. */
	ouvrirConfirmation?: boolean;
	onCloture: () => void;
}) {
	const peutCloturer = useCan("stocks", "cloturer");
	const cle = `${stockId}|${rechargement}`;
	const [recu, setRecu] = useState<ApercuRecu | null>(null);
	const [confirmation, setConfirmation] = useState(false);
	const [demandeInitiale, setDemandeInitiale] = useState(ouvrirConfirmation);
	const [erreur, setErreur] = useState("");
	const [message, setMessage] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);

	useEffect(() => {
		let actif = true;
		apercuClotureStock(stockId)
			.then((apercu) => {
				if (actif) setRecu({ cle, apercu, erreur: "" });
			})
			.catch((error: unknown) => {
				if (actif) {
					setRecu({
						cle,
						apercu: null,
						erreur: error instanceof Error ? error.message : "Impossible de lire l'aperçu de clôture.",
					});
				}
			});
		return () => {
			actif = false;
		};
	}, [stockId, cle]);

	const courant = recu && recu.cle === cle ? recu : null;
	const apercu = courant?.apercu ?? null;
	const dejaCloture = apercu?.stade === "CLOTUREE";
	const dialogueOuvert = (confirmation || demandeInitiale) && peutCloturer && Boolean(apercu?.cloturable) && !dejaCloture;

	function fermer() {
		setConfirmation(false);
		setDemandeInitiale(false);
	}

	function cloturer() {
		setIsSubmitting(true);
		setErreur("");
		cloturerStock(stockId)
			.then((resultat) => {
				fermer();
				setMessage(`Lot ${resultat.reference_lot} clôturé.`);
				onCloture();
			})
			.catch((error: unknown) => {
				fermer();
				if (error instanceof ApiError) {
					const messages = error.fieldErrors.id_lot ?? error.fieldErrors.detail ?? [];
					setErreur(messages.length > 0 ? messages.join(" ") : error.message);
				} else {
					setErreur("Impossible de clôturer le lot.");
				}
			})
			.finally(() => setIsSubmitting(false));
	}

	return (
		<section className="cloture-vente" aria-label="Clôture du lot">
			<div className="cloture-vente-entete">
				<div>
					<h3>Clôture du lot (100 % vente)</h3>
					<p>Le lot se clôture à la main une fois tous ses hapas « Vente » vides.</p>
				</div>
				{peutCloturer && !dejaCloture && (
					<button
						type="button"
						className="button button-primary"
						disabled={!apercu?.cloturable || isSubmitting}
						title={apercu && !apercu.cloturable ? apercu.raison_refus : undefined}
						onClick={() => {
							setMessage("");
							setConfirmation(true);
						}}
					>
						Clôturer le lot
					</button>
				)}
			</div>

			{message && <p className="form-success" role="status">{message}</p>}
			{erreur && <p className="form-error" role="alert">{erreur}</p>}

			{!courant ? (
				<Squelette variante="section" label="Lecture du stock restant…" />
			) : courant.erreur ? (
				<p className="form-error" role="alert">{courant.erreur}</p>
			) : apercu && dejaCloture ? (
				<p className="helper-text">Le lot est clôturé.</p>
			) : apercu ? (
				<>
					{apercu.lignes.length > 0 ? (
						<dl className="cloture-vente-lignes">
							{apercu.lignes.map((ligne) => (
								<div key={ligne.id_hapa}>
									<dt>{ligne.nom_hapa}</dt>
									<dd>{nombre(ligne.effectif)}</dd>
								</div>
							))}
							<div className="is-total">
								<dt>Stock restant</dt>
								<dd>{nombre(apercu.effectif_restant)}</dd>
							</div>
						</dl>
					) : (
						<p className="helper-text">Tous les hapas « Vente » sont vides.</p>
					)}
					{!apercu.cloturable && apercu.raison_refus && (
						<p className="cloture-vente-refus" role="status">{apercu.raison_refus}</p>
					)}
				</>
			) : null}

			{dialogueOuvert && apercu && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isSubmitting && fermer()}>
					<div
						className="user-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="cloture-vente-titre"
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id="cloture-vente-titre">Clôturer le lot ?</h2>
						<p className="helper-text">
							Tous les hapas « Vente » sont vides. Le lot passera au stade « Clôturé » : aucune vente ni saisie ne sera
							plus possible sur ce stock.
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={fermer} disabled={isSubmitting}>
								Annuler
							</button>
							<button className="button button-primary" type="button" onClick={cloturer} disabled={isSubmitting}>
								{isSubmitting ? "Clôture…" : "Clôturer le lot"}
							</button>
						</div>
					</div>
				</div>
			)}
		</section>
	);
}

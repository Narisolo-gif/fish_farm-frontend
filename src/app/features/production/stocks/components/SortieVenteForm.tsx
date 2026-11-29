"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouteur } from "@/lib/useRouteur";
import { Button } from "@/components/ui";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import { todayIso } from "@/lib/formatters";
import { Squelette } from "@/components/Chargement";
import { getOptionsSortie } from "@/app/features/production/grossissements/services/sortieGrossissementApi";
import { libelleCourt } from "@/app/features/production/grossissements/sortie.logic";
import type { StockRecord } from "@/app/features/production/stocks/services/stockApi";
import { apercuVente, enregistrerVente } from "@/app/features/production/stocks/services/sortieStockApi";
import type { ApercuVente } from "@/app/features/production/stocks/types/sortieStock.types";
import { dateSortieVente, stocksVendables, venteLignes } from "@/app/features/production/stocks/vente.logic";

const CHAMPS_AFFICHES = ["id_lot", "date_sortie", "lignes", "observation"];

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

function nombre(valeur: number) {
	return valeur.toLocaleString("fr-FR");
}

/** Aperçu reçu pour un lot et une date : un aperçu d'un autre lot ou d'une autre date n'est pas affiché. */
type ApercuRecu = { cle: string; apercu: ApercuVente | null; erreur: string };

/**
 * Sortie vente (guide § 4.3, maquette retour 6) : quantités vendues depuis les hapas « vente » d'un lot.
 * L'aperçu (`apercu-vente/`) donne l'effectif vivant de chaque hapa ; vente partielle permise.
 * Après une vente qui vide un lot 100 % vente, on propose de passer à sa clôture.
 */
export function SortieVenteForm({ initialStockId }: { initialStockId?: string } = {}) {
	const router = useRouteur();
	const [stocks, setStocks] = useState<StockRecord[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");

	const [stockId, setStockId] = useState(initialStockId ?? "");
	const [dateVente, setDateVente] = useState(todayIso);
	const [saisies, setSaisies] = useState<Record<number, string>>({});
	const [observation, setObservation] = useState("");
	const [apercuRecu, setApercuRecu] = useState<ApercuRecu | null>(null);

	const [erreurs, setErreurs] = useState<string[]>([]);
	const [champErreurs, setChampErreurs] = useState<Record<string, string[]>>({});
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [proposerCloture, setProposerCloture] = useState(false);

	useEffect(() => {
		let actif = true;
		getOptionsSortie()
			.then((options) => {
				if (actif) setStocks(stocksVendables(options.stocks, options.lots));
			})
			.catch((error: unknown) => {
				if (actif) setLoadError(error instanceof Error ? error.message : "Impossible de charger les lots en stock.");
			})
			.finally(() => {
				if (actif) setIsLoading(false);
			});
		return () => {
			actif = false;
		};
	}, []);

	const stock = stocks.find((item) => String(item.id) === stockId) ?? null;
	const stockDemandeIndisponible = !isLoading && Boolean(initialStockId) && stockId === initialStockId && !stock;
	const lotId = stock?.id_lot ?? null;
	const cle = lotId !== null && dateVente ? `${lotId}|${dateVente}` : "";

	useEffect(() => {
		if (!cle || lotId === null) return;
		let actif = true;
		apercuVente(lotId, dateVente)
			.then((apercu) => {
				if (actif) setApercuRecu({ cle, apercu, erreur: "" });
			})
			.catch((error: unknown) => {
				if (!actif) return;
				const message =
					error instanceof ApiError
						? [...(error.fieldErrors.date ?? []), ...(error.fieldErrors.id_lot ?? [])].join(" ") || error.message
						: "Impossible de lire les hapas « Vente » du lot.";
				setApercuRecu({ cle, apercu: null, erreur: message });
			});
		return () => {
			actif = false;
		};
	}, [cle, lotId, dateVente]);

	const apercuCourant = apercuRecu && apercuRecu.cle === cle ? apercuRecu : null;
	const lignesApercu = apercuCourant?.apercu?.lignes ?? [];
	const calcul = venteLignes(lignesApercu, saisies);

	function changerSaisie(idHapa: number, valeur: string) {
		setSaisies((courant) => ({ ...courant, [idHapa]: valeur }));
		setChampErreurs((courant) => ({ ...courant, lignes: [] }));
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!stock || !calcul.valide) return;
		setIsSubmitting(true);
		setErreurs([]);
		setChampErreurs({});
		const dateSortie = dateSortieVente(dateVente, todayIso());
		enregistrerVente({
			id_lot: stock.id_lot,
			lignes: calcul.corps,
			...(dateSortie ? { date_sortie: dateSortie } : {}),
			...(observation.trim() ? { observation: observation.trim() } : {}),
		})
			.then(async () => {
				// Lot 100 % vente : si plus aucun hapa vente n'a de poisson, proposer la clôture.
				if (stock.finalite === "VENTE") {
					const reste = await apercuVente(stock.id_lot).catch(() => null);
					if (reste && reste.lignes.length === 0) {
						setProposerCloture(true);
						setIsSubmitting(false);
						return;
					}
				}
				router.push(`/production/stock/${stock.id}?onglet=historique-sortie`);
			})
			.catch((error: unknown) => {
				if (error instanceof ApiError) {
					setChampErreurs(error.fieldErrors);
					setErreurs(messagesHorsChamps(error, CHAMPS_AFFICHES));
				} else {
					setErreurs(["Impossible d'enregistrer la sortie vente."]);
				}
				setIsSubmitting(false);
			});
	}

	if (isLoading) return <Squelette variante="formulaire" label="Chargement des lots en stock…" />;
	if (loadError) return <p className="form-error" role="alert">{loadError}</p>;

	return (
		<form className="form-card wide sortie-vente" onSubmit={handleSubmit}>
			{erreurs.map((texte) => (
				<p key={texte} className="form-error" role="alert">{texte}</p>
			))}
			{stockDemandeIndisponible && (
				<p className="form-error" role="alert">
					Ce stock ne peut pas être vendu : il n&apos;a aucun hapa « Vente », ou le lot est clôturé.
				</p>
			)}

			<div className="form-grid">
				<label>
					Lot en stock
					<select
						value={stock ? stockId : ""}
						title={stock ? `${stock.reference_lot} — ${stock.reference_bassin}` : undefined}
						onChange={(event) => {
							setStockId(event.target.value);
							setSaisies({});
							setChampErreurs({});
						}}
						required
					>
						<option value="" disabled>Sélectionner un lot en stock</option>
						{stocks.map((item) => (
							<option key={item.id} value={item.id} title={`${item.reference_lot} — ${item.reference_bassin}`}>
								{libelleCourt(item.reference_lot)} — {item.reference_bassin}
								{item.finalite === "MIXTE" ? " (Mixte)" : ""}
							</option>
						))}
					</select>
					<small className="field-hint">Seuls les lots qui ont au moins un hapa « Vente » sont proposés.</small>
					<FieldError messages={champErreurs.id_lot} />
				</label>
				<label>
					Date de la vente
					<input
						type="date"
						value={dateVente}
						min={stock ? stock.date_mise_en_stock.slice(0, 10) : undefined}
						max={todayIso()}
						onChange={(event) => {
							setDateVente(event.target.value);
							setChampErreurs((courant) => ({ ...courant, date_sortie: [] }));
						}}
						required
					/>
					<FieldError messages={champErreurs.date_sortie} />
				</label>
			</div>
			{stocks.length === 0 && (
				<p className="list-empty-state">Aucun lot en stock n&apos;a de hapa « Vente ».</p>
			)}

			{stock && (
				<fieldset className="stock-hapas-section">
					<legend>Hapas « Vente » du lot</legend>
					{!apercuCourant ? (
						<Squelette variante="section" label="Lecture des hapas « Vente »…" />
					) : apercuCourant.erreur ? (
						<p className="form-error" role="alert">{apercuCourant.erreur}</p>
					) : calcul.lignes.length === 0 ? (
						<p className="list-empty-state">Aucun poisson dans les hapas « Vente » de ce lot à cette date.</p>
					) : (
						<>
							<table className="stock-destination-table vente-table">
								<thead>
									<tr>
										<th scope="col">Hapa</th>
										<th scope="col">Lot</th>
										<th scope="col">Effectif vivant</th>
										<th scope="col">Quantité vendue</th>
										<th scope="col">Après la vente</th>
									</tr>
								</thead>
								<tbody>
									{calcul.lignes.map((ligne) => (
										<tr key={ligne.id_hapa}>
											<th scope="row">{ligne.nom_hapa}</th>
											<td className="vente-lot">{stock.reference_lot}</td>
											<td>{nombre(ligne.effectif)}</td>
											<td>
												<div className="vente-quantite">
													<input
														type="number"
														min="0"
														max={ligne.effectif}
														step="1"
														aria-label={`Quantité vendue du hapa ${ligne.nom_hapa}`}
														aria-invalid={ligne.erreur ? true : undefined}
														value={saisies[ligne.id_hapa] ?? ""}
														onChange={(event) => changerSaisie(ligne.id_hapa, event.target.value)}
													/>
													<button
														type="button"
														className="button button-ghost"
														onClick={() => changerSaisie(ligne.id_hapa, String(ligne.effectif))}
													>
														Tout
													</button>
												</div>
												{ligne.erreur && <small className="form-error">{ligne.erreur}</small>}
											</td>
											<td className={ligne.libere ? "vente-etat is-libere" : "vente-etat"}>{ligne.etat}</td>
										</tr>
									))}
								</tbody>
							</table>
							<p className="helper-text">
								Modifiez les quantités ou cliquez sur « Tout » : le résumé et l&apos;état des hapas changent.
							</p>
						</>
					)}
					<FieldError messages={champErreurs.lignes} />
				</fieldset>
			)}

			{stock && calcul.lignes.length > 0 && (
				<div className="resume-cartes" aria-live="polite">
					<div className="resume-carte is-vente">
						<span>Total vendu</span>
						<strong>{nombre(calcul.total)}</strong>
					</div>
					<div className="resume-carte">
						<span>Hapas libérés après la vente</span>
						<strong>
							{calcul.liberes} / {calcul.lignes.length}
						</strong>
					</div>
				</div>
			)}

			<label>
				Observation (facultative)
				<textarea
					rows={3}
					value={observation}
					onChange={(event) => setObservation(event.target.value)}
					placeholder="Ex. : vente au marché"
				/>
				<FieldError messages={champErreurs.observation} />
			</label>

			<div className="form-actions">
				<Button
					variant="ghost"
					href={`/production/grossissement/nouveau${initialStockId ? `?stock=${encodeURIComponent(initialStockId)}` : ""}`}
				>
					Retour
				</Button>
				<button className="button button-vente" type="submit" disabled={isSubmitting || !stock || !calcul.valide}>
					{isSubmitting ? "Enregistrement…" : "Valider la sortie vente"}
				</button>
			</div>

			{proposerCloture && stock && (
				<div className="user-dialog-backdrop" role="presentation">
					<div className="user-dialog" role="dialog" aria-modal="true" aria-labelledby="vente-cloture-titre">
						<h2 id="vente-cloture-titre">Sortie vente enregistrée</h2>
						<p className="helper-text">
							Tous les hapas « Vente » du lot {stock.reference_lot} sont vides. Ce lot étant entièrement destiné à la
							vente, il peut maintenant être clôturé.
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => router.push("/production/stock")}>
								Plus tard
							</button>
							<button
								className="button button-primary"
								type="button"
								onClick={() => router.push(`/production/stock/${stock.id}?onglet=historique-sortie&cloture=1`)}
							>
								Passer à la clôture
							</button>
						</div>
					</div>
				</div>
			)}
		</form>
	);
}

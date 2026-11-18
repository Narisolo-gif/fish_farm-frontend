"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import { dernierAppelSeul } from "@/lib/dernierAppel";
import { formatDecimal, todayIso } from "@/lib/formatters";
import {
	echantillonNonConforme,
	nettoyerPayload,
	stocksSortables,
} from "@/app/features/production/grossissements/sortie.logic";
import {
	apercuSortie,
	creerLotGrossissement,
	getOptionsSortie,
	type ApercuSortie,
	type BassinGrossissement,
} from "@/app/features/production/grossissements/services/sortieGrossissementApi";
import type { StockRecord } from "@/app/features/production/stocks/services/stockApi";

const CHAMPS_AFFICHES = [
	"id_lot",
	"id_bassin_destination",
	"date_pesee_initiale",
	"pourcentage_echantillon",
	"nombre_poissons_peses",
	"poids_total_g",
	"code",
	"date_mise_en_place",
	"effectif_entrant",
	"justification_ecart",
	"observation",
];

/** Aperçu à chaque changement, sans laisser un ancien aperçu écraser le plus récent. */
const apercuDernier = dernierAppelSeul(apercuSortie);

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

function nombre(valeur: number | null | undefined) {
	return valeur === null || valeur === undefined ? "—" : valeur.toLocaleString("fr-FR");
}

function Ligne({ libelle, valeur, style }: { libelle: string; valeur: string; style?: "total" | "resultat" }) {
	return (
		<div className={style ? `is-${style}` : undefined}>
			<dt>{libelle}</dt>
			<dd>{valeur}</dd>
		</div>
	);
}

/**
 * Sortie du stock et création du lot de grossissement (guide § 4.7) : un écran en trois blocs,
 * sans brouillon. L'aperçu (`apercu-sortie/`) calcule tout ; « Valider » crée le lot.
 */
export function SortieGrossissementForm({ initialStockId }: { initialStockId?: string } = {}) {
	const router = useRouter();
	const [stocks, setStocks] = useState<StockRecord[]>([]);
	const [bassins, setBassins] = useState<BassinGrossissement[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");

	const [stockId, setStockId] = useState(initialStockId ?? "");
	const [valeurs, setValeurs] = useState<Record<string, string>>(() => ({
		id_bassin_destination: "",
		date_pesee_initiale: todayIso(),
		pourcentage_echantillon: "10",
		nombre_poissons_peses: "",
		poids_total_g: "",
		date_mise_en_place: todayIso(),
		justification_ecart: "",
		observation: "",
	}));
	// `code` et `effectif_entrant` suivent l'aperçu tant que l'utilisateur ne les a pas saisis.
	const [code, setCode] = useState<string | null>(null);
	const [effectifEntrant, setEffectifEntrant] = useState<string | null>(null);

	const [apercu, setApercu] = useState<ApercuSortie | null>(null);
	const [apercuErreurs, setApercuErreurs] = useState<Record<string, string[]>>({});
	const [erreurs, setErreurs] = useState<string[]>([]);
	const [champErreurs, setChampErreurs] = useState<Record<string, string[]>>({});
	const [confirmation, setConfirmation] = useState<{ message: string; lignes: unknown[] } | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);

	useEffect(() => {
		let actif = true;
		getOptionsSortie()
			.then((options) => {
				if (!actif) return;
				setStocks(stocksSortables(options.stocks, options.lots));
				setBassins(options.bassins);
			})
			.catch((error: unknown) => {
				if (actif) setLoadError(error instanceof Error ? error.message : "Impossible de charger les stocks et bassins.");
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

	const payload = useMemo(
		() =>
			stock
				? nettoyerPayload({
						...valeurs,
						id_lot: String(stock.id_lot),
						code: code ?? "",
						effectif_entrant: effectifEntrant ?? (apercu ? String(apercu.quantite_sortie) : ""),
					})
				: null,
		[stock, valeurs, code, effectifEntrant, apercu],
	);
	const cle = payload && payload.id_bassin_destination ? JSON.stringify(payload) : "";

	useEffect(() => {
		if (!cle) return;
		const minuterie = setTimeout(() => {
			apercuDernier(JSON.parse(cle))
				.then((resultat) => {
					if (resultat === undefined) return;
					setApercu(resultat);
					setApercuErreurs({});
				})
				.catch((error: unknown) => {
					setApercuErreurs(error instanceof ApiError ? error.fieldErrors : {});
				});
		}, 300);
		return () => clearTimeout(minuterie);
	}, [cle]);

	function changer(champ: string, valeur: string) {
		setValeurs((courant) => ({ ...courant, [champ]: valeur }));
	}

	function creer(confirmer: boolean) {
		if (!payload) return;
		setIsSubmitting(true);
		setErreurs([]);
		setChampErreurs({});
		creerLotGrossissement(payload, { confirmer })
			.then((lot) => router.push(`/production/grossissement/${lot.id}`))
			.catch((error: unknown) => {
				const nonConforme = echantillonNonConforme(error);
				if (nonConforme) {
					setConfirmation(nonConforme);
				} else if (error instanceof ApiError) {
					setChampErreurs(error.fieldErrors);
					setErreurs(messagesHorsChamps(error, CHAMPS_AFFICHES));
				} else {
					setErreurs(["Impossible de créer le lot de grossissement."]);
				}
				setIsSubmitting(false);
			});
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setConfirmation(null);
		creer(false);
	}

	const err = (champ: string) => champErreurs[champ] ?? apercuErreurs[champ];

	if (isLoading) return <p role="status">Chargement des stocks et bassins de grossissement...</p>;
	if (loadError) return <p className="form-error" role="alert">{loadError}</p>;

	return (
		<form className="form-card wide" onSubmit={handleSubmit}>
			{erreurs.map((texte) => (
				<p key={texte} className="form-error" role="alert">{texte}</p>
			))}
			{stockDemandeIndisponible && (
				<p className="form-error" role="alert">
					Ce stock ne peut pas sortir : sa finalité n&apos;est pas le grossissement, ou le lot est déjà sorti.
				</p>
			)}

			<fieldset className="stock-hapas-section">
				<legend>1. Sortie du stock</legend>
				<div className="form-grid">
					<label>
						Lot en stock
						<select
							value={stock ? stockId : ""}
							onChange={(event) => {
								setStockId(event.target.value);
								setApercu(null);
								setCode(null);
								setEffectifEntrant(null);
							}}
							required
						>
							<option value="" disabled>Sélectionner un lot en stock</option>
							{stocks.map((item) => (
								<option key={item.id} value={item.id}>
									{item.reference_lot} — {item.reference_bassin}
								</option>
							))}
						</select>
						<FieldError messages={err("id_lot")} />
					</label>
					<label>
						Bassin de grossissement
						<select
							value={valeurs.id_bassin_destination}
							onChange={(event) => changer("id_bassin_destination", event.target.value)}
							required
						>
							<option value="" disabled>Sélectionner un bassin actif</option>
							{bassins.map((bassin) => (
								<option key={bassin.id} value={bassin.id}>{bassin.reference}</option>
							))}
						</select>
						<FieldError messages={err("id_bassin_destination")} />
					</label>
				</div>
				{apercu && (
					<p className="helper-text" role="status">
						Sortie totale de <strong>{nombre(apercu.quantite_sortie)}</strong> poissons depuis{" "}
						{apercu.reference_bassin_source} :{" "}
						{apercu.lignes.map((ligne) => `${ligne.nom_hapa} (${nombre(ligne.quantite)})`).join(", ")}.
					</p>
				)}
			</fieldset>

			<fieldset className="stock-hapas-section">
				<legend>2. Pesée initiale</legend>
				<div className="form-grid">
					<label>
						Date de la pesée
						<input
							type="date"
							value={valeurs.date_pesee_initiale}
							max={valeurs.date_mise_en_place || todayIso()}
							onChange={(event) => changer("date_pesee_initiale", event.target.value)}
							required
						/>
						<FieldError messages={err("date_pesee_initiale")} />
					</label>
					<label>
						Échantillon (%)
						<input
							type="number"
							min="0.01"
							step="0.01"
							value={valeurs.pourcentage_echantillon}
							onChange={(event) => changer("pourcentage_echantillon", event.target.value)}
						/>
						{apercu?.taille_echantillon_cible != null && (
							<small className="field-hint">Cible : {nombre(apercu.taille_echantillon_cible)} poissons.</small>
						)}
						<FieldError messages={err("pourcentage_echantillon")} />
					</label>
					<label>
						Poissons pesés
						<input
							type="number"
							min="1"
							step="1"
							value={valeurs.nombre_poissons_peses}
							onChange={(event) => changer("nombre_poissons_peses", event.target.value)}
							required
						/>
						<FieldError messages={err("nombre_poissons_peses")} />
					</label>
					<label>
						Poids total (g)
						<input
							type="number"
							min="0.01"
							step="0.01"
							value={valeurs.poids_total_g}
							onChange={(event) => changer("poids_total_g", event.target.value)}
							required
						/>
						<FieldError messages={err("poids_total_g")} />
					</label>
				</div>
			</fieldset>

			<fieldset className="stock-hapas-section">
				<legend>3. Lot de grossissement</legend>
				<div className="form-grid">
					<label>
						Code du lot
						<input
							type="text"
							value={code ?? apercu?.code_propose ?? ""}
							onChange={(event) => setCode(event.target.value)}
							placeholder="Proposé par le système"
						/>
						<FieldError messages={err("code")} />
					</label>
					<label>
						Date de mise en place
						<input
							type="date"
							value={valeurs.date_mise_en_place}
							max={todayIso()}
							onChange={(event) => changer("date_mise_en_place", event.target.value)}
							required
						/>
						<FieldError messages={err("date_mise_en_place")} />
					</label>
					<label>
						Effectif entrant
						<input
							type="number"
							min="0"
							step="1"
							value={effectifEntrant ?? (apercu ? String(apercu.quantite_sortie) : "")}
							onChange={(event) => setEffectifEntrant(event.target.value)}
							required
						/>
						<FieldError messages={err("effectif_entrant")} />
					</label>
				</div>
				{apercu?.justification_requise && (
					<label>
						Justification de l&apos;écart ({nombre(apercu.ecart_effectif)})
						<textarea
							value={valeurs.justification_ecart}
							onChange={(event) => changer("justification_ecart", event.target.value)}
							required
						/>
						<FieldError messages={err("justification_ecart")} />
					</label>
				)}
				<label>
					Observation
					<textarea
						rows={3}
						value={valeurs.observation}
						onChange={(event) => changer("observation", event.target.value)}
						placeholder="Ajouter une observation"
					/>
					<FieldError messages={err("observation")} />
				</label>
			</fieldset>

			{apercu && (
				<div className="closure-bilan">
					<section className="closure-bilan-bloc" aria-label="Sortie">
						<h4>Sortie</h4>
						<dl>
							<Ligne libelle="Lot d'origine" valeur={apercu.reference_lot_origine} />
							<Ligne libelle="Espèce" valeur={apercu.espece} />
							<Ligne libelle="Bassin source" valeur={apercu.reference_bassin_source} />
							<Ligne libelle="Bassin destination" valeur={apercu.reference_bassin_destination} />
							<Ligne libelle="Effectif sortant" valeur={nombre(apercu.quantite_sortie)} />
							<Ligne libelle="Effectif entrant" valeur={nombre(apercu.effectif_entrant)} style="total" />
							<Ligne libelle="Écart" valeur={nombre(apercu.ecart_effectif)} />
						</dl>
					</section>
					<section className="closure-bilan-bloc" aria-label="Pesée initiale">
						<h4>Pesée initiale</h4>
						<dl>
							<Ligne libelle="Échantillon cible" valeur={nombre(apercu.taille_echantillon_cible)} />
							<Ligne libelle="Poissons pesés" valeur={nombre(apercu.nombre_poissons_peses)} />
							<Ligne
								libelle="Poids total"
								valeur={apercu.poids_total_g === null ? "—" : `${formatDecimal(apercu.poids_total_g)} g`}
							/>
							<Ligne
								libelle="Poids moyen initial"
								valeur={apercu.poids_moyen_initial === null ? "—" : `${formatDecimal(apercu.poids_moyen_initial)} g`}
								style="resultat"
							/>
							<Ligne
								libelle="Échantillon"
								valeur={
									apercu.echantillon_conforme === null ? "—" : apercu.echantillon_conforme ? "conforme" : "sous la cible"
								}
							/>
						</dl>
					</section>
				</div>
			)}

			<div className="form-actions">
				<Button variant="ghost" href="/production/grossissement">Annuler</Button>
				<button className="button button-primary" type="submit" disabled={isSubmitting || !payload || !cle}>
					{isSubmitting ? "Validation..." : "Valider"}
				</button>
			</div>

			{confirmation && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isSubmitting && setConfirmation(null)}>
					<div
						className="user-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="echantillon-dialog-title"
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id="echantillon-dialog-title">Échantillon sous la cible</h2>
						<p className="helper-text">
							{apercu
								? `${nombre(apercu.nombre_poissons_peses)} poissons pesés pour une cible de ${nombre(apercu.taille_echantillon_cible)}.`
								: confirmation.message}{" "}
							Confirmer quand même la pesée initiale et créer le lot ?
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setConfirmation(null)} disabled={isSubmitting}>
								Revenir au formulaire
							</button>
							<button className="button button-primary" type="button" onClick={() => creer(true)} disabled={isSubmitting}>
								{isSubmitting ? "Validation..." : "Confirmer et créer le lot"}
							</button>
						</div>
					</div>
				</div>
			)}
		</form>
	);
}

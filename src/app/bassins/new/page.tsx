"use client";

import { type FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { Breadcrumb, PageHeader } from "@/components/PageHeader";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import { accepteHapas, corpsBassin } from "@/app/features/production/shared/bassins/bassin.logic";
import { creerBassin } from "@/app/features/production/shared/bassins/services/bassinApi";
import { CATEGORIES_BASSIN } from "@/app/features/production/shared/bassins/types/bassin.types";

type HapaInput = { id: number; nom: string; capacity: string };

const CHAMPS_AFFICHES = ["reference", "categorie", "capacity", "hapas"];

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

/** Création d'un bassin et de ses hapas (A, D). Hapas seulement pour stocks, traitement et reproduction. */
export default function NewBasinPage() {
	const router = useRouter();
	const [reference, setReference] = useState("");
	const [categorie, setCategorie] = useState("");
	const [capacity, setCapacity] = useState("");
	const [hapas, setHapas] = useState<HapaInput[]>([]);
	const [erreurs, setErreurs] = useState<string[]>([]);
	const [champErreurs, setChampErreurs] = useState<Record<string, string[]>>({});
	const [loading, setLoading] = useState(false);
	const nextHapaId = useRef(0);
	const avecHapas = accepteHapas(categorie);

	function addHapa() {
		nextHapaId.current += 1;
		setHapas((courants) => [...courants, { id: nextHapaId.current, nom: "", capacity: "" }]);
	}

	function updateHapa(id: number, champ: "nom" | "capacity", valeur: string) {
		setHapas((courants) => courants.map((hapa) => (hapa.id === id ? { ...hapa, [champ]: valeur } : hapa)));
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErreurs([]);
		setChampErreurs({});
		setLoading(true);
		try {
			const bassin = await creerBassin(corpsBassin({ reference, categorie, capacity, hapas }));
			router.push(`/bassins/${bassin.id}`);
		} catch (error) {
			if (error instanceof ApiError) {
				setChampErreurs(error.fieldErrors);
				setErreurs(messagesHorsChamps(error, CHAMPS_AFFICHES));
			} else {
				setErreurs(["Impossible d'enregistrer le bassin."]);
			}
			setLoading(false);
		}
	}

	return (
		<div className="page">
			<Breadcrumb items={["Bassins", "Nouveau"]} />
			<PageHeader title="Nouveau bassin" description="Ajoutez un bassin et, selon sa catégorie, ses hapas." />
			<form className="form-card wide" onSubmit={handleSubmit}>
				{erreurs.map((texte) => (
					<p key={texte} className="form-error" role="alert">{texte}</p>
				))}
				<div className="form-grid">
					<label>
						Référence
						<input
							type="text"
							value={reference}
							onChange={(event) => setReference(event.target.value)}
							placeholder="Ex. PM-STOCK-001"
							required
						/>
						<FieldError messages={champErreurs.reference} />
					</label>
					<label>
						Catégorie
						<select value={categorie} onChange={(event) => setCategorie(event.target.value)} required>
							<option value="" disabled>Sélectionner une catégorie</option>
							{CATEGORIES_BASSIN.map((item) => (
								<option key={item.value} value={item.value}>{item.label}</option>
							))}
						</select>
						<FieldError messages={champErreurs.categorie} />
					</label>
					<label>
						Capacité
						<input
							type="number"
							min="1"
							step="1"
							value={capacity}
							onChange={(event) => setCapacity(event.target.value)}
							required
						/>
						<FieldError messages={champErreurs.capacity} />
					</label>
				</div>

				{categorie && !avecHapas && (
					<p className="helper-text">Un bassin de cette catégorie n&apos;a pas de hapa.</p>
				)}
				{avecHapas && (
					<div className="subsection">
						<div className="subsection-heading">
							<strong>Hapas (facultatif, ajoutables plus tard depuis la fiche)</strong>
							<button type="button" className="button button-ghost" onClick={addHapa}>
								+ Ajouter un hapa
							</button>
						</div>
						{hapas.length > 0 && (
							<div className="happa-list">
								{hapas.map((hapa, index) => (
									<div className="happa-input" key={hapa.id}>
										<span>{String(index + 1).padStart(2, "0")}</span>
										<input
											type="text"
											aria-label={`Nom du hapa ${index + 1}`}
											placeholder="Nom du hapa"
											value={hapa.nom}
											onChange={(event) => updateHapa(hapa.id, "nom", event.target.value)}
											required
										/>
										<input
											type="number"
											min="1"
											step="1"
											aria-label={`Capacité du hapa ${index + 1} (facultative)`}
											placeholder="Capacité (facultative)"
											value={hapa.capacity}
											onChange={(event) => updateHapa(hapa.id, "capacity", event.target.value)}
										/>
										<button
											type="button"
											aria-label={`Retirer le hapa ${index + 1}`}
											onClick={() => setHapas((courants) => courants.filter((item) => item.id !== hapa.id))}
										>
											×
										</button>
									</div>
								))}
							</div>
						)}
						<FieldError messages={champErreurs.hapas} />
					</div>
				)}

				<div className="form-actions">
					<Button variant="ghost" href="/bassins">Annuler</Button>
					<button type="submit" className="button button-primary" disabled={loading}>
						{loading ? "Enregistrement..." : "Enregistrer le bassin"}
					</button>
				</div>
			</form>
		</div>
	);
}

"use client";

import { type FormEvent, useState } from "react";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import { todayIso } from "@/lib/formatters";
import type { ProvendePayload } from "@/app/features/production/shared/provende-ui/services/provendeApi";
import type { Provende, TypeProvende } from "@/app/features/production/shared/provende-ui/types/provende.types";

export const TYPE_PROVENDE_LABELS: Record<string, string> = {
	TRAITEMENT: "Traitement",
	DEMARRAGE: "Démarrage",
	CROISSANCE: "Croissance",
	FINITION: "Finition",
	GENITEURS: "Géniteurs",
};

const CHAMPS_AFFICHES = ["type_provende", "reference", "date_creation", "remarques"];

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

/** Formulaire du catalogue : création (date du jour par défaut) ou modification d'une provende. */
export function ProvendeForm({
	types,
	provende,
	onSubmit,
	onCancel,
}: {
	types: TypeProvende[];
	provende?: Provende | null;
	onSubmit: (payload: ProvendePayload) => Promise<unknown>;
	onCancel: () => void;
}) {
	const [type, setType] = useState(provende ? String(provende.type_provende) : "");
	const [reference, setReference] = useState(provende?.reference ?? "");
	const [dateCreation, setDateCreation] = useState(provende?.date_creation ?? todayIso());
	const [remarques, setRemarques] = useState(provende?.remarques ?? "");
	const [erreurs, setErreurs] = useState<string[]>([]);
	const [champErreurs, setChampErreurs] = useState<Record<string, string[]>>({});
	const [isSubmitting, setIsSubmitting] = useState(false);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErreurs([]);
		setChampErreurs({});
		setIsSubmitting(true);
		try {
			await onSubmit({
				type_provende: Number(type),
				reference: reference.trim(),
				date_creation: dateCreation,
				remarques: remarques.trim(),
			});
		} catch (error) {
			if (error instanceof ApiError) {
				setChampErreurs(error.fieldErrors);
				setErreurs(messagesHorsChamps(error, CHAMPS_AFFICHES));
			} else {
				setErreurs(["Impossible d'enregistrer la provende."]);
			}
			setIsSubmitting(false);
		}
	}

	return (
		<form className="form-card wide" onSubmit={handleSubmit}>
			{provende && <h3>Modifier la provende {provende.reference}</h3>}
			{erreurs.map((texte) => (
				<p key={texte} className="form-error" role="alert">{texte}</p>
			))}
			<div className="form-grid">
				<label>
					Type
					<select value={type} onChange={(event) => setType(event.target.value)} required>
						<option value="" disabled>Sélectionner un type</option>
						{types.map((item) => (
							<option key={item.id} value={item.id}>{TYPE_PROVENDE_LABELS[item.type] ?? item.type}</option>
						))}
					</select>
					<FieldError messages={champErreurs.type_provende} />
				</label>
				<label>
					Référence
					<input
						type="text"
						value={reference}
						onChange={(event) => setReference(event.target.value)}
						placeholder="Ex. CR-2026-01"
						required
					/>
					<FieldError messages={champErreurs.reference} />
				</label>
				<label>
					Date de création
					<input
						type="date"
						value={dateCreation}
						max={todayIso()}
						onChange={(event) => setDateCreation(event.target.value)}
						required
					/>
					<small className="field-hint">Aucune distribution ne peut précéder cette date.</small>
					<FieldError messages={champErreurs.date_creation} />
				</label>
			</div>
			<label>
				Remarques
				<textarea rows={3} value={remarques} onChange={(event) => setRemarques(event.target.value)} />
				<FieldError messages={champErreurs.remarques} />
			</label>
			<div className="form-actions">
				<button className="button button-ghost" type="button" onClick={onCancel} disabled={isSubmitting}>
					Annuler
				</button>
				<button className="button button-primary" type="submit" disabled={isSubmitting}>
					{isSubmitting ? "Enregistrement..." : provende ? "Enregistrer les modifications" : "Créer la provende"}
				</button>
			</div>
		</form>
	);
}

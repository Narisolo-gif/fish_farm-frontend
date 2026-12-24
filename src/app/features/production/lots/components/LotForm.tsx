"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouteur } from "@/lib/useRouteur";
import { ApiError } from "@/lib/apiClient";
import {
	createLot,
	type EclosionDisponible,
	getAvailableEclosions,
	getLot,
	updateLot,
} from "@/app/features/production/lots/services/lotApi";
import {
	LOT_PARCOURS_LABELS,
	canEditLot,
	getLotEclosionContributions,
	getStadeLabel,
	LOT_ESPECE_LABELS,
	type LotParcours,
	type LotRecord,
} from "@/app/features/production/lots/types/lot.types";
import { Squelette } from "@/components/Chargement";
import { formatDate } from "@/lib/formatters";

type LotFormProps =
	| { mode: "create"; initialEclosionId?: string }
	| { mode: "edit"; lotId: string };

export function LotForm(props: LotFormProps) {
	const router = useRouteur();
	const isEdit = props.mode === "edit";
	const lotId = props.mode === "edit" ? props.lotId : "";
	const initialEclosionId = props.mode === "create" ? props.initialEclosionId ?? "" : "";

	const [eclosions, setEclosions] = useState<EclosionDisponible[]>([]);
	const [lot, setLot] = useState<LotRecord | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");

	const [selectedEclosionIds, setSelectedEclosionIds] = useState<number[]>([]);
	const [quantitiesByEclosion, setQuantitiesByEclosion] = useState<Record<number, string>>({});
	const [reference, setReference] = useState("");
	const [dateCreation, setDateCreation] = useState(() => toLocalDateTimeValue(new Date()));
	const [parcours, setParcours] = useState<LotParcours>("TRAITEMENT_REQUIS");
	const [observations, setObservations] = useState("");

	const [saveError, setSaveError] = useState("");
	const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
	const [isSubmitting, setIsSubmitting] = useState(false);

	useEffect(() => {
		let isActive = true;

		async function load() {
			try {
				if (isEdit) {
					const loadedLot = await getLot(lotId);
					if (!isActive) return;
					setLot(loadedLot);
					setReference(loadedLot.reference);
					setDateCreation(toLocalDateTimeValue(new Date(loadedLot.date_creation)));
					setParcours(loadedLot.parcours_production);
					setObservations(loadedLot.observations ?? "");
				} else {
					const available = await getAvailableEclosions();
					if (!isActive) return;
					setEclosions(available);
					const initialEclosion = available.find((item) => String(item.id) === initialEclosionId);
					if (initialEclosion) {
						setSelectedEclosionIds([initialEclosion.id]);
						setQuantitiesByEclosion({
							[initialEclosion.id]: String(initialEclosion.quantite_alevins_disponible),
						});
					}
				}
			} catch (error) {
				if (isActive) {
					setLoadError(error instanceof Error ? error.message : "Impossible de charger les données.");
				}
			} finally {
				if (isActive) setIsLoading(false);
			}
		}

		void load();
		return () => {
			isActive = false;
		};
	}, [isEdit, lotId, initialEclosionId]);

	const selectedEclosions = eclosions.filter((eclosion) => selectedEclosionIds.includes(eclosion.id));
	const selectedEspece = selectedEclosions[0]?.espece;
	const selectableEclosions = selectedEspece
		? eclosions.filter((eclosion) => eclosion.espece === selectedEspece)
		: eclosions;
	const totalInitial = selectedEclosions.reduce(
		(total, eclosion) => total + (Number(quantitiesByEclosion[eclosion.id]) || 0),
		0,
	);
	const hasInvalidQuantity = selectedEclosions.some((eclosion) => {
		const quantity = Number(quantitiesByEclosion[eclosion.id]);
		return !Number.isSafeInteger(quantity) || quantity <= 0 || quantity > eclosion.quantite_alevins_disponible;
	});
	const isLocked = isEdit && lot !== null && !canEditLot(lot);
	const cancelHref = isEdit ? `/production/lots/${lotId}` : "/production/lots";
	const lotOrigins = lot ? getLotEclosionContributions(lot) : [];
	const especeLotLabel = isEdit
		? LOT_ESPECE_LABELS[lot?.espece ?? ""] ?? lot?.espece ?? ""
		: selectedEspece ? LOT_ESPECE_LABELS[selectedEspece] : "—";

	function toggleEclosion(eclosionId: number, checked: boolean) {
		setSelectedEclosionIds((current) => {
			if (checked) return current.includes(eclosionId) ? current : [...current, eclosionId];
			return current.filter((id) => id !== eclosionId);
		});
		setQuantitiesByEclosion((current) => {
			if (checked) return { ...current, [eclosionId]: "" };
			const next = { ...current };
			delete next[eclosionId];
			return next;
		});
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setSaveError("");
		setFieldErrors({});

		const date = new Date(dateCreation);
		if (!reference.trim() || Number.isNaN(date.getTime())) {
			setSaveError("Vérifiez les champs obligatoires.");
			return;
		}
		if (!isEdit && selectedEclosions.length === 0) {
			setSaveError("Sélectionnez au moins une éclosion.");
			return;
		}
		if (!isEdit && hasInvalidQuantity) {
			setSaveError("Saisissez, pour chaque éclosion, une quantité entière positive qui ne dépasse pas le disponible.");
			return;
		}

		setIsSubmitting(true);
		try {
			const common = {
				reference: reference.trim(),
				date_creation: date.toISOString(),
				observations: observations.trim(),
			};
			const saved = isEdit
				? await updateLot(lotId, common)
				: await createLot({
						...common,
						eclosions: selectedEclosions.map((eclosion) => ({
							id_eclosion: eclosion.id,
							quantite_alevins: Number(quantitiesByEclosion[eclosion.id]),
						})),
						parcours_production: parcours,
					});
			router.push(`/production/lots/${saved.id}`);
		} catch (error) {
			if (error instanceof ApiError) {
				setFieldErrors(error.fieldErrors);
				setSaveError(error.generalMessage || (Object.keys(error.fieldErrors).length ? "" : error.message));
			} else {
				setSaveError(error instanceof Error ? error.message : "Impossible d'enregistrer ce lot.");
			}
			setIsSubmitting(false);
		}
	}

	if (isLoading) {
		return <Squelette variante="formulaire" label="Chargement…" />;
	}

	if (loadError) {
		return <p className="form-error" role="alert">{loadError}</p>;
	}

	const noEclosion = !isEdit && eclosions.length === 0;
	const disabled = isSubmitting || isLocked;

	return (
		<form className="form-card wide reproduction-entry-form" onSubmit={handleSubmit}>
			<h2>{isEdit ? `Modifier le lot ${lot?.reference ?? ""}` : "Nouveau lot"}</h2>
			{isLocked && (
				<p className="form-error" role="alert">Un lot clôturé ne peut plus être modifié.</p>
			)}
			{noEclosion && (
				<p className="form-error" role="status">
					Aucune éclosion active ne possède encore d&apos;alevins disponibles.
				</p>
			)}
			<div className="form-grid">
				{isEdit && (
					<label>
						Éclosions d&apos;origine
						<input
							type="text"
							value={lotOrigins.map((origin) =>
								`${origin.reference_eclosion} · ${origin.quantite_alevins.toLocaleString("fr-FR")} alevins`,
							).join(", ")}
							disabled
							readOnly
						/>
					</label>
				)}
				<label>
					Espèce du lot
					<input type="text" value={especeLotLabel} disabled readOnly />
				</label>
				<label>
					Référence du lot
					<input
						type="text"
						maxLength={100}
						value={reference}
						onChange={(event) => setReference(event.target.value)}
						required
						disabled={disabled}
					/>
					<FieldError messages={fieldErrors.reference} />
				</label>
				<label>
					Date de création
					<input
						type="datetime-local"
						value={dateCreation}
						onChange={(event) => setDateCreation(event.target.value)}
						required
						disabled={disabled}
					/>
					<FieldError messages={fieldErrors.date_creation} />
				</label>
				<label>
					Parcours de production
					<select
						value={parcours}
						onChange={(event) => setParcours(event.target.value as LotParcours)}
						disabled={disabled || isEdit}
					>
						{Object.entries(LOT_PARCOURS_LABELS).map(([value, label]) => (
							<option key={value} value={value}>{label}</option>
						))}
					</select>
					{isEdit && <small className="helper-text">Le parcours ne peut plus changer après la création.</small>}
					<FieldError messages={fieldErrors.parcours_production} />
				</label>
				<label>
					Quantité initiale
					<input
						type="text"
						value={
							isEdit
								? lot?.quantite_initiale.toLocaleString("fr-FR") ?? ""
								: selectedEclosions.length > 0 ? totalInitial.toLocaleString("fr-FR") : "—"
						}
						disabled
						readOnly
					/>
					<small className="helper-text">
						{isEdit
							? "Effectif initial défini à la création du lot."
							: "Somme des quantités prélevées dans les éclosions sélectionnées."}
					</small>
				</label>
				{isEdit && lot && (
					<label>
						Stade actuel
						<input type="text" value={getStadeLabel(lot.stade)} disabled readOnly />
					</label>
				)}
			</div>
			{!isEdit && (
				<fieldset className="stock-hapas-section lot-eclosions-section">
					<legend>Origines des alevins</legend>
					<p className="helper-text">
						Sélectionnez une ou plusieurs éclosions de même espèce, puis indiquez la quantité prélevée dans chacune.
						Après la première sélection, seules les éclosions de cette espèce sont proposées.
					</p>
					<div className="lot-eclosions-list">
						{selectableEclosions.map((eclosion) => {
							const isSelected = selectedEclosionIds.includes(eclosion.id);
							return (
								<div className="lot-eclosion-row" key={eclosion.id}>
									<label className="lot-eclosion-selection">
										<input
											type="checkbox"
											checked={isSelected}
											onChange={(event) => toggleEclosion(eclosion.id, event.target.checked)}
											disabled={disabled}
										/>
										<span className="lot-eclosion-details">
											<strong>{eclosion.reference}</strong>
											<small>{LOT_ESPECE_LABELS[eclosion.espece]} · {formatDate(eclosion.date_eclosion)}</small>
											<small>Disponible : {eclosion.quantite_alevins_disponible.toLocaleString("fr-FR")} alevins</small>
										</span>
									</label>
									{isSelected && (
										<label className="lot-eclosion-quantity">
											Quantité prélevée
											<input
												type="number"
												min="1"
												max={eclosion.quantite_alevins_disponible}
												step="1"
												value={quantitiesByEclosion[eclosion.id] ?? ""}
												onChange={(event) =>
													setQuantitiesByEclosion((current) => ({
														...current,
														[eclosion.id]: event.target.value,
													}))
												}
												aria-invalid={
													quantitiesByEclosion[eclosion.id] !== undefined &&
													(!Number.isSafeInteger(Number(quantitiesByEclosion[eclosion.id])) ||
														Number(quantitiesByEclosion[eclosion.id]) <= 0 ||
														Number(quantitiesByEclosion[eclosion.id]) > eclosion.quantite_alevins_disponible)
												}
												disabled={disabled}
											/>
										</label>
									)}
								</div>
							);
						})}
					</div>
					<FieldError messages={fieldErrors.eclosions ?? fieldErrors.id_eclosion} />
				</fieldset>
			)}
			<label>
				Observations
				<textarea value={observations} onChange={(event) => setObservations(event.target.value)} disabled={disabled} />
				<FieldError messages={fieldErrors.observations} />
			</label>
			{saveError && <p className="form-error" role="alert">{saveError}</p>}
			<div className="form-actions">
				<button className="button button-ghost" type="button" onClick={() => router.push(cancelHref)} disabled={isSubmitting}>
					Annuler
				</button>
				<button className="button button-primary" type="submit" disabled={disabled || noEclosion}>
					{isSubmitting ? "Enregistrement…" : isEdit ? "Enregistrer les modifications" : "Créer le lot"}
				</button>
			</div>
		</form>
	);
}

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

function toLocalDateTimeValue(date: Date) {
	const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
	return local.toISOString().slice(0, 16);
}

import { ActionIcon } from "@/components/ActionIcon";
import { DataTable } from "@/components/DataTable";
import type {
	EnvironmentalBasin,
	EnvironmentalMeasurement,
} from "@/app/features/production/shared/environnement/types/environment.types";

function displayValue(value: number | string, unit = "") {
	return `${Number(value).toLocaleString("fr-FR")}${unit}`;
}

function dateHeure(value: string) {
	return new Date(value).toLocaleString("fr-FR", { timeZone: "Indian/Antananarivo", dateStyle: "short", timeStyle: "short" });
}

/** Mesures environnementales ; « Modifier » et « Supprimer » seulement si l'appelant les fournit (A, D). */
export function EnvironmentalParametersTable({
	measurements,
	basins,
	onEdit,
	onDelete,
}: {
	measurements: EnvironmentalMeasurement[];
	basins: EnvironmentalBasin[];
	onEdit?: (measurement: EnvironmentalMeasurement) => void;
	onDelete?: (measurement: EnvironmentalMeasurement) => void;
}) {
	const basinReferences = new Map(basins.map((basin) => [basin.id, basin.reference]));
	const avecActions = Boolean(onEdit || onDelete);

	return (
		<DataTable
			className={`ecloserie-table${avecActions ? " table-with-actions" : ""}`}
			headers={[
				"Bassin",
				"Date et heure",
				"Temp. eau",
				"Temp. air",
				"Oxygène",
				"pH",
				"Nitrites",
				"Nitrates",
				"Ammoniac",
				...(avecActions ? ["Actions"] : []),
			]}
			rows={measurements.map((measurement) => [
				basinReferences.get(measurement.bassin) ?? `Bassin ${measurement.bassin}`,
				dateHeure(measurement.date_heure_prelevement),
				displayValue(measurement.temperature_eau, " °C"),
				displayValue(measurement.temperature_air, " °C"),
				displayValue(measurement.oxygene, " mg/L"),
				displayValue(measurement.ph),
				displayValue(measurement.nitrite, " mg/L"),
				displayValue(measurement.nitrate, " mg/L"),
				displayValue(measurement.ammoniac, " mg/L"),
				...(avecActions
					? [
							<div key={`${measurement.id}-actions`} className="lot-actions">
								{onEdit && (
									<button
										type="button"
										className="button button-ghost icon-button"
										onClick={() => onEdit(measurement)}
										aria-label={`Modifier le prélèvement du ${dateHeure(measurement.date_heure_prelevement)}`}
										title="Modifier"
									>
										<ActionIcon name="edit" />
									</button>
								)}
								{onDelete && (
									<button
										type="button"
										className="button button-danger icon-button"
										onClick={() => onDelete(measurement)}
										aria-label={`Supprimer le prélèvement du ${dateHeure(measurement.date_heure_prelevement)}`}
										title="Supprimer"
									>
										<ActionIcon name="delete" />
									</button>
								)}
							</div>,
						]
					: []),
			])}
		/>
	);
}

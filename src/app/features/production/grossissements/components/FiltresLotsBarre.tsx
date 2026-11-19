"use client";

import { ListSearch } from "@/components/ListSearch";
import type { FiltresLots } from "@/app/features/production/grossissements/services/grossissementApi";
import { ESPECE_LABELS } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";

/** Barre commune du suivi et de l'historique : recherche, espèce, période (mise en place ou clôture). */
export function FiltresLotsBarre({
	recherche,
	onRecherche,
	filtres,
	onFiltre,
	libelleDates,
	labelRecherche,
	placeholder,
	total,
}: {
	recherche: string;
	onRecherche: (valeur: string) => void;
	filtres: FiltresLots;
	onFiltre: (champ: keyof FiltresLots, valeur: string) => void;
	libelleDates: string;
	labelRecherche: string;
	placeholder: string;
	total: number;
}) {
	return (
		<div className="list-toolbar lots-toolbar">
			<ListSearch value={recherche} onChange={onRecherche} placeholder={placeholder} label={labelRecherche} />
			<label className="journal-filter">
				<span>Espèce</span>
				<select value={filtres.espece ?? ""} onChange={(event) => onFiltre("espece", event.target.value)}>
					<option value="">Toutes</option>
					{Object.entries(ESPECE_LABELS).map(([code, libelle]) => (
						<option key={code} value={code}>{libelle}</option>
					))}
				</select>
			</label>
			<label className="journal-filter">
				<span>{libelleDates} du</span>
				<input
					type="date"
					value={filtres.date_min ?? ""}
					max={filtres.date_max || undefined}
					onChange={(event) => onFiltre("date_min", event.target.value)}
				/>
			</label>
			<label className="journal-filter">
				<span>au</span>
				<input
					type="date"
					value={filtres.date_max ?? ""}
					min={filtres.date_min || undefined}
					onChange={(event) => onFiltre("date_max", event.target.value)}
				/>
			</label>
			<span className="list-result-count" aria-live="polite">
				{total} lot{total > 1 ? "s" : ""}
			</span>
		</div>
	);
}

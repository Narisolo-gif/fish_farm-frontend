import { GrossissementLotsList } from "@/app/features/production/grossissements/components/GrossissementLotsList";

/** Historique : lots dont le cycle de grossissement est clôturé. */
export default function GrossissementHistoriquePage() {
	return <GrossissementLotsList statut="CLOTURE" />;
}

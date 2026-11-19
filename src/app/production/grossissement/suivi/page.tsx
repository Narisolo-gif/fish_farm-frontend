import { GrossissementLotsList } from "@/app/features/production/grossissements/components/GrossissementLotsList";

/** Suivi : lots en cours de grossissement ; chaque ligne ouvre la fiche du lot. */
export default function GrossissementSuiviPage() {
	return <GrossissementLotsList statut="ACTIF" />;
}

/** Dernière pesée validée (date puis id décroissants) : seule elle peut être corrigée ou annulée. */
export function dernierePeseeValide<P extends { id: number; date: string; statut: string }>(pesees: P[]): P | null {
	return (
		pesees
			.filter((pesee) => pesee.statut === "VALIDEE")
			.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)[0] ?? null
	);
}

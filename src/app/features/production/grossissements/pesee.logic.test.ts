import { describe, expect, it } from "vitest";
import { dernierePeseeValide } from "./pesee.logic";

describe("dernierePeseeValide", () => {
	it("la plus récente pesée validée (date puis id), les annulées sont ignorées", () => {
		const pesees = [
			{ id: 1, date: "2026-11-01", statut: "VALIDEE" },
			{ id: 3, date: "2026-11-15", statut: "ANNULEE" },
			{ id: 2, date: "2026-11-10", statut: "VALIDEE" },
			{ id: 4, date: "2026-11-10", statut: "VALIDEE" },
		];
		expect(dernierePeseeValide(pesees)?.id).toBe(4);
	});

	it("null sans pesée validée", () => {
		expect(dernierePeseeValide([{ id: 1, date: "2026-11-01", statut: "ANNULEE" }])).toBeNull();
		expect(dernierePeseeValide([])).toBeNull();
	});
});

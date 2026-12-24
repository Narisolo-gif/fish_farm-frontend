import { describe, expect, it } from "vitest";
import { peutModifierCompte, rolesAttribuables } from "./comptes.logic";

const roles = [
	{ id: 1, libelle: "Administrateur" },
	{ id: 2, libelle: "Directeur" },
	{ id: 3, libelle: "Gestionnaire" },
	{ id: 4, libelle: "Employé" },
];

describe("rolesAttribuables", () => {
	it("Administrateur : tous les rôles", () => {
		expect(rolesAttribuables("Administrateur", roles)).toEqual(roles);
	});

	it("Gestionnaire : tous sauf Administrateur", () => {
		expect(rolesAttribuables("Gestionnaire", roles).map((r) => r.libelle)).toEqual(["Directeur", "Gestionnaire", "Employé"]);
	});

	it("Directeur, Employé, inconnu : aucun", () => {
		expect(rolesAttribuables("Directeur", roles)).toEqual([]);
		expect(rolesAttribuables("Employé", roles)).toEqual([]);
		expect(rolesAttribuables(null, roles)).toEqual([]);
	});
});

describe("peutModifierCompte", () => {
	it("seul l'Administrateur agit sur un compte Administrateur", () => {
		expect(peutModifierCompte("Gestionnaire", "Administrateur")).toBe(false);
		expect(peutModifierCompte("Administrateur", "Administrateur")).toBe(true);
	});

	it("la Gestionnaire gère les autres comptes ; le Directeur lit seulement", () => {
		expect(peutModifierCompte("Gestionnaire", "Employé")).toBe(true);
		expect(peutModifierCompte("Gestionnaire", null)).toBe(true);
		expect(peutModifierCompte("Directeur", "Employé")).toBe(false);
	});
});

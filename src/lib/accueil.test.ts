import { describe, expect, it } from "vitest";
import { pageAccueil } from "./accueil";

describe("pageAccueil", () => {
	it.each([
		["Administrateur", false, "/utilisateurs"],
		["Gestionnaire", false, "/utilisateurs"],
		["Directeur", false, "/production/lots"],
		["Employé", false, "/production/lots"],
		["Directeur", true, "/change-password"],
		[null, false, "/production/lots"],
	] as const)("%s (mot de passe à changer : %s) → %s", (role, mdp, attendu) => {
		expect(pageAccueil(role, mdp)).toBe(attendu);
	});
});

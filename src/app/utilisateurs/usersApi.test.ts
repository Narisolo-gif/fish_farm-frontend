import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/apiMock";
import { ApiError } from "@/lib/apiErrors";
import { changerStatut, creerUtilisateur, getRoles, getUtilisateurs, modifierUtilisateur, reinitialiserMotDePasse } from "./usersApi";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("usersApi", () => {
	it("getUtilisateurs : GET /api/users/ ; getRoles : GET /api/roles/", async () => {
		const { appels } = mockApi(() => ({ body: { results: [] } }));
		await getUtilisateurs();
		await getRoles();
		expect(appels[0].url).toMatch(/\/api\/users\/$/);
		expect(appels[1].url).toMatch(/\/api\/roles\/$/);
	});

	it("creerUtilisateur : POST avec role_id et statut (champs lus par le backend), renvoie le mot de passe temporaire", async () => {
		const { appels } = mockApi(() => ({ status: 201, body: { id: 5, mot_de_passe_temporaire: "Tmp-123" } }));
		const corps = { username: "marie", first_name: "Marie", last_name: "R", email: "m@f.local", role_id: 4, statut: "ACTIF" as const };
		const cree = await creerUtilisateur(corps);
		expect(appels[0].url).toMatch(/\/api\/users\/$/);
		expect(appels[0].method).toBe("POST");
		expect(appels[0].body).toEqual(corps);
		expect(cree.mot_de_passe_temporaire).toBe("Tmp-123");
	});

	it("modifierUtilisateur : PATCH /api/users/{id}/ avec role_id", async () => {
		const { appels } = mockApi(() => ({ body: { id: 5 } }));
		await modifierUtilisateur(5, { first_name: "Marie", last_name: "R", email: "m@f.local", role_id: 2, statut: "ACTIF" });
		expect(appels[0].url).toMatch(/\/api\/users\/5\/$/);
		expect(appels[0].method).toBe("PATCH");
		expect(appels[0].body).toEqual({ first_name: "Marie", last_name: "R", email: "m@f.local", role_id: 2, statut: "ACTIF" });
	});

	it("changerStatut : PATCH {statut}", async () => {
		const { appels } = mockApi(() => ({ body: { id: 5 } }));
		await changerStatut(5, "INACTIF");
		expect(appels[0].body).toEqual({ statut: "INACTIF" });
	});

	it("reinitialiserMotDePasse : POST …/reset-password/, renvoie le mot de passe temporaire", async () => {
		const { appels } = mockApi(() => ({ body: { detail: "ok", mot_de_passe_temporaire: "Tmp-456" } }));
		const reponse = await reinitialiserMotDePasse(5);
		expect(appels[0].url).toMatch(/\/api\/users\/5\/reset-password\/$/);
		expect(appels[0].method).toBe("POST");
		expect(reponse.mot_de_passe_temporaire).toBe("Tmp-456");
	});

	it("un 403 (rôle Administrateur demandé par la Gestionnaire) remonte en ApiError", async () => {
		mockApi(() => ({ status: 403, body: { detail: "Seul l'Administrateur peut attribuer ce rôle ou modifier un compte Administrateur." } }));
		const erreur = await modifierUtilisateur(1, { role_id: 1 }).catch((e: unknown) => e);
		expect(erreur).toBeInstanceOf(ApiError);
		expect((erreur as ApiError).status).toBe(403);
	});
});

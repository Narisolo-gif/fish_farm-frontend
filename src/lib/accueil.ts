/** Page d'arrivée après connexion (voir docs/INTEGRATION.md, « Accès aux écrans par rôle »). */
export function pageAccueil(
	role: string | null,
	mustChangePassword: boolean,
): "/change-password" | "/admin" | "/production" {
	if (mustChangePassword) {
		return "/change-password";
	}
	return role === "Administrateur" ? "/admin" : "/production";
}

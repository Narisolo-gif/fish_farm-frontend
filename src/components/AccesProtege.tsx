"use client";

import { useEffect } from "react";
import { useRouteur } from "@/lib/useRouteur";
import { peutOuvrir } from "@/lib/acces";
import { MESSAGE_403, MESSAGE_GENERIQUE } from "@/lib/apiErrors";
import { urlConnexion } from "@/lib/connexion";
import { useCurrentUser } from "@/lib/currentUser";
import { getAccessToken } from "@/lib/session";

/**
 * Affiche l'écran seulement si le rôle courant a le droit API de cet écran (voir `acces.ts`).
 * En cas de refus, les enfants ne sont pas rendus : aucun appel d'API ne part.
 */
export function AccesProtege({ chemin, children }: { chemin: string; children: React.ReactNode }) {
	const router = useRouteur();
	const { user, loading } = useCurrentUser();
	const deconnecte = !loading && !user && !getAccessToken();

	useEffect(() => {
		if (deconnecte) {
			router.replace(urlConnexion("non-connecte", chemin));
		}
	}, [chemin, deconnecte, router]);

	if (loading || deconnecte) {
		return null;
	}
	if (!user) {
		return <p className="form-error" role="alert">{MESSAGE_GENERIQUE}</p>;
	}
	if (!peutOuvrir(user.role?.libelle, chemin)) {
		return <p className="form-error" role="alert">{MESSAGE_403}</p>;
	}
	return children;
}

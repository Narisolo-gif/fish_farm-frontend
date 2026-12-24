import { ConnexionForm } from "@/app/login/ConnexionForm";

/**
 * Connexion. `?raison=` affiche l'invitation à se (re)connecter (session expirée, non connecté,
 * déconnexion) ; `?suite=` est la page à retrouver après connexion, si le rôle y a droit.
 */
export default async function LoginPage({
	searchParams,
}: {
	searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
	const { raison, suite } = await searchParams;
	return (
		<ConnexionForm
			raison={typeof raison === "string" ? raison : undefined}
			suite={typeof suite === "string" ? suite : undefined}
		/>
	);
}

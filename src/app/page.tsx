import { redirect } from "next/navigation";

/** Entrée de l'application : la connexion (une session encore valide y renvoie vers l'accueil du rôle). */
export default function RacinePage() {
	redirect("/login");
}

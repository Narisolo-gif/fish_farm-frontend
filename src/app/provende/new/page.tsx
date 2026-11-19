"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Breadcrumb, PageHeader } from "@/components/PageHeader";
import { ProvendeForm } from "@/app/features/production/shared/provende-ui/components/ProvendeForm";
import { creerProvende, getTypesProvende } from "@/app/features/production/shared/provende-ui/services/provendeApi";
import type { TypeProvende } from "@/app/features/production/shared/provende-ui/types/provende.types";
import { Squelette } from "@/components/Chargement";

/** Nouvelle provende du catalogue (A, D) : type, référence unique, date de création (aujourd'hui par défaut), remarques. */
export default function NouvelleProvendePage() {
	const router = useRouter();
	const [types, setTypes] = useState<TypeProvende[]>([]);
	const [error, setError] = useState("");
	const [isLoading, setIsLoading] = useState(true);

	useEffect(() => {
		let actif = true;
		getTypesProvende()
			.then((liste) => {
				if (actif) setTypes(liste);
			})
			.catch((loadError: unknown) => {
				if (actif) setError(loadError instanceof Error ? loadError.message : "Impossible de charger les types de provende.");
			})
			.finally(() => {
				if (actif) setIsLoading(false);
			});
		return () => {
			actif = false;
		};
	}, []);

	return (
		<div className="page">
			<Breadcrumb items={["Provenderies", "Nouvelle provende"]} />
			<PageHeader title="Nouvelle provende" description="Ajoutez une provende au catalogue." />
			{error && <p className="form-error" role="alert">{error}</p>}
			{isLoading ? (
				<Squelette variante="formulaire" label="Chargement des types de provende…" />
			) : (
				<ProvendeForm
					types={types}
					onCancel={() => router.push("/provende")}
					onSubmit={async (payload) => {
						await creerProvende(payload);
						router.push("/provende");
					}}
				/>
			)}
		</div>
	);
}

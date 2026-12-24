import { PageHeader } from "@/components/PageHeader";
import { NewEclosionForm } from "@/app/features/production/ecloserie/components/NewEclosionForm";

export default function NewEclosionPage() {
	return (
		<div className="page">
			<PageHeader
				title="Enregistrer une éclosion"
				description="Renseignez les résultats de l'éclosion."
			/>
			<NewEclosionForm />
		</div>
	);
}
import { Breadcrumb, PageHeader } from "@/components/PageHeader";
import { StockForm } from "@/app/features/production/stocks/components/StockForm";

export default async function NewStockPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    // `?lot=` : arrivée depuis la clôture d'un traitement (« Mettre en stock maintenant ? » → Oui).
    const { lot } = await searchParams;

    return (
        <div className="page">
            <Breadcrumb items={["Lot stockage", "Nouveau"]} />
            <PageHeader
                eyebrow="Production"
                title="Mettre en stock"
                description="Répartissez l'effectif du lot sur les hapas d'un bassin de stock."
            />
            <StockForm initialLotId={typeof lot === "string" ? lot : undefined} />
        </div>
    );
}

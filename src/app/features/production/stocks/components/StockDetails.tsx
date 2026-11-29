"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { StockDetailHeader } from "@/app/features/production/stocks/components/StockDetailHeader";
import { getStockDetail, type StockRecord } from "@/app/features/production/stocks/services/stockApi";
import { getLot } from "@/app/features/production/lots/services/lotApi";
import type { StockSection } from "@/app/features/production/stocks/types/stock.types";
import { Squelette } from "@/components/Chargement";

const MortalitePerteJournal = dynamic(
    () =>
        import("@/app/features/production/shared/mortalite-ui/components/MortalitePerteJournal").then(
            (module) => module.MortalitePerteJournal,
        ),
    { loading: () => <Squelette variante="section" label="Chargement de la mortalité…" /> },
);

const ConsommationProvendeJournal = dynamic(
    () =>
        import("@/app/features/production/shared/provende-ui/components/ConsommationProvendeJournal").then(
            (module) => module.ConsommationProvendeJournal,
        ),
    { loading: () => <Squelette variante="section" label="Chargement de la provende…" /> },
);

const PlanHapasSection = dynamic(
    () =>
        import("@/app/features/production/shared/plan-ui/components/PlanHapasSection").then(
            (module) => module.PlanHapasSection,
        ),
    { loading: () => <Squelette variante="section" label="Chargement du plan…" /> },
);

const ParamEnvSection = dynamic(
    () => import("@/app/features/production/traitement/components/ParamEnvSection").then((module) => module.ParamEnvSection),
    { loading: () => <Squelette variante="section" label="Chargement des paramètres environnementaux…" /> },
);

const StockExitHistorySection = dynamic(
    () => import("@/app/features/production/stocks/components/StockExitHistorySection").then((module) => module.StockExitHistorySection),
    { loading: () => <Squelette variante="section" label="Chargement de l'historique de sortie…" /> },
);

const SECTIONS: readonly StockSection[] = ["mortalite", "provende", "plan", "environnement", "historique-sortie"];

function sectionValide(section: string | undefined): StockSection {
    return SECTIONS.find((item) => item === section) ?? "mortalite";
}

export function StockDetail({
    lotStockageId,
    initialSection,
    ouvrirCloture = false,
}: {
    lotStockageId: string;
    /** Onglet ouvert à l'arrivée (`?onglet=`), « mortalite » par défaut. */
    initialSection?: string;
    /** Arrivée depuis une vente qui a vidé un lot 100 % vente (`?cloture=1`). */
    ouvrirCloture?: boolean;
}) {
    const [activeSection, setActiveSection] = useState<StockSection>(() => sectionValide(initialSection));
    const [visitedSections, setVisitedSections] = useState<StockSection[]>(() => [sectionValide(initialSection)]);
    const [stock, setStock] = useState<StockRecord | null>(null);
    const [lotStade, setLotStade] = useState<string | null>(null);
    const [stockError, setStockError] = useState("");
    // Incrémenté après l'annulation d'une sortie : le stade du lot a pu changer.
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let isActive = true;

        async function loadStock() {
            try {
                const detail = await getStockDetail(lotStockageId);
                const lot = await getLot(detail.id_lot);
                if (isActive) {
                    setStock(detail);
                    setLotStade(lot.stade);
                }
            } catch (loadError) {
                if (isActive) {
                    setStockError(
                        loadError instanceof Error ? loadError.message : "Impossible de charger la mise en stock.",
                    );
                }
            }
        }

        void loadStock();
        return () => {
            isActive = false;
        };
    }, [lotStockageId, reloadKey]);

    // Une fois le lot sorti vers le grossissement, le journal passe en lecture seule.
    const isStockReadOnly = lotStade !== null && lotStade !== "EN_STOCK";

    function selectSection(section: StockSection) {
        setActiveSection(section);
        setVisitedSections((visited) => visited.includes(section) ? visited : [...visited, section]);
    }

    return (
        <div className="page">
            <StockDetailHeader
                stock={stock}
                lotStade={lotStade}
                activeFeature={activeSection}
                onFeatureChange={selectSection}
            />
            {visitedSections.includes("mortalite") && (
                <div hidden={activeSection !== "mortalite"}>
                    {stockError ? (
                        <p className="form-error" role="alert">{stockError}</p>
                    ) : stock ? (
                        <MortalitePerteJournal
                            bassinId={stock.id_bassin}
                            bassinCategorie="STOCKS"
                            hapas={stock.hapas.map((hapa) => ({ id: hapa.id_hapa, nom: hapa.nom_hapa }))}
                            restrictToHapas
                            lotId={stock.id_lot}
                            readOnly={isStockReadOnly}
                            readOnlyReason="Le lot n'est plus en stock : le journal est en lecture seule."
                        />
                    ) : (
                        <Squelette variante="section" label="Chargement de la mortalité…" />
                    )}
                </div>
            )}
            {visitedSections.includes("provende") && (
                <div hidden={activeSection !== "provende"}>
                    {stockError ? (
                        <p className="form-error" role="alert">{stockError}</p>
                    ) : stock ? (
                        <ConsommationProvendeJournal
                            bassinId={stock.id_bassin}
                            bassinReference={stock.reference_bassin}
                            bassinCategorie="STOCKS"
                            hapas={stock.hapas.map((hapa) => ({ id: hapa.id_hapa, nom: hapa.nom_hapa }))}
                            restrictToHapas
                            dateMin={stock.date_mise_en_stock.slice(0, 10)}
                        />
                    ) : (
                        <Squelette variante="section" label="Chargement de la provende…" />
                    )}
                </div>
            )}
            {/* Monté à chaque ouverture : l'effectif reflète les saisies faites dans les autres onglets. */}
            {activeSection === "plan" && (
                <div>
                    {stockError ? (
                        <p className="form-error" role="alert">{stockError}</p>
                    ) : stock ? (
                        <PlanHapasSection
                            bassinId={stock.id_bassin}
                            hapas={stock.hapas.map((hapa) => ({ id: hapa.id_hapa, nom: hapa.nom_hapa }))}
                        />
                    ) : (
                        <Squelette variante="section" label="Chargement du plan…" />
                    )}
                </div>
            )}
            {visitedSections.includes("environnement") && (
                <div hidden={activeSection !== "environnement"}>
                    <ParamEnvSection basinId={stock?.id_bassin ?? null} />
                </div>
            )}
            {visitedSections.includes("historique-sortie") && (
                <div hidden={activeSection !== "historique-sortie"}>
                    {stockError ? (
                        <p className="form-error" role="alert">{stockError}</p>
                    ) : stock ? (
                        <StockExitHistorySection
                            stockId={stock.id}
                            lotId={stock.id_lot}
                            finalite={stock.finalite}
                            lotStade={lotStade}
                            ouvrirCloture={ouvrirCloture}
                            onLotChanged={() => setReloadKey((key) => key + 1)}
                        />
                    ) : (
                        <Squelette variante="section" label="Chargement de l'historique de sortie…" />
                    )}
                </div>
            )}
        </div>
    );
}
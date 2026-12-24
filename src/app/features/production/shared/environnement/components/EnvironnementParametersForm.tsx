"use client";

import { type FormEvent, useState } from "react";
import type {
  EnvironmentalBasin,
  EnvironmentalMeasurement,
  EnvironmentalMeasurementInput,
} from "@/app/features/production/shared/environnement/types/environment.types";
import {
  OPTIONS_AMMONIAC,
  OPTIONS_NITRATE,
  OPTIONS_NITRITE,
  OPTIONS_PH,
  depuisDateTimeLocale,
  optionsAvecValeur,
  versDateTimeLocale,
} from "@/app/features/production/shared/environnement/environnement.logic";

function nombreOuNull(valeur: number | string | undefined) {
  return valeur === undefined || valeur === "" ? null : Number(valeur);
}

export function EnvironnementParametersForm({
  basins,
  initialBasinId,
  mesure,
  isSubmitting,
  onCancel,
  onSubmit,
}: {
  basins: EnvironmentalBasin[];
  initialBasinId: string;
  /** Mesure à modifier (A, D) : formulaire prérempli, bassin figé. */
  mesure?: EnvironmentalMeasurement | null;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (measurement: EnvironmentalMeasurementInput) => void;
}) {
  const [sampledAt, setSampledAt] = useState(mesure ? versDateTimeLocale(mesure.date_heure_prelevement) : "");
  const [basin, setBasin] = useState(mesure ? String(mesure.bassin) : initialBasinId === "all" ? "" : initialBasinId);
  const [oxygenRate, setOxygenRate] = useState(mesure ? String(Number(mesure.oxygene)) : "");
  const [airTemperature, setAirTemperature] = useState(mesure ? String(Number(mesure.temperature_air)) : "");
  const [waterTemperature, setWaterTemperature] = useState(mesure ? String(Number(mesure.temperature_eau)) : "");
  const [ph, setPh] = useState<number | null>(nombreOuNull(mesure?.ph));
  const [nitrate, setNitrate] = useState<number | null>(nombreOuNull(mesure?.nitrate));
  const [nitrite, setNitrite] = useState<number | null>(nombreOuNull(mesure?.nitrite));
  const [ammonia, setAmmonia] = useState<number | null>(nombreOuNull(mesure?.ammoniac));
  const [measurementError, setMeasurementError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ph === null || nitrate === null || nitrite === null || ammonia === null) {
      setMeasurementError("Sélectionnez une valeur pour chaque paramètre environnemental.");
      return;
    }

    setMeasurementError("");
    onSubmit({
      bassin: Number(basin),
      date_heure_prelevement: depuisDateTimeLocale(sampledAt),
      oxygene: Number(oxygenRate),
      temperature_air: Number(airTemperature),
      temperature_eau: Number(waterTemperature),
      ph,
      nitrate,
      nitrite,
      ammoniac: ammonia,
    });
  }

  return (
    <form className="form-card wide environment-parameters-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <label>
          Date et heure du prélèvement
          <input
            type="datetime-local"
            value={sampledAt}
            onChange={(event) => setSampledAt(event.target.value)}
            required
          />
        </label>
        <label>
          Bassin
          <select
            value={basin}
            onChange={(event) => setBasin(event.target.value)}
            required
            disabled={basins.length === 0 || Boolean(mesure)}
          >
            <option value="" disabled>Sélectionner un bassin</option>
            {basins.map((item) => (
              <option key={item.id} value={item.id}>{item.reference}</option>
            ))}
          </select>
        </label>
        <label>
          Taux d&apos;oxygène (mg/L)
          <input
            type="number"
            inputMode="decimal"
            step="any"
            value={oxygenRate}
            onChange={(event) => setOxygenRate(event.target.value)}
            required
          />
        </label>
        <label>
          Température de l&apos;air (°C)
          <input
            type="number"
            inputMode="decimal"
            step="any"
            value={airTemperature}
            onChange={(event) => setAirTemperature(event.target.value)}
            required
          />
        </label>
        <label>
          Température de l&apos;eau (°C)
          <input
            type="number"
            inputMode="decimal"
            step="any"
            value={waterTemperature}
            onChange={(event) => setWaterTemperature(event.target.value)}
            required
          />
        </label>
      </div>

      <div className="environment-measurement-groups">
        <MeasurementCheckboxGroup label="pH" options={optionsAvecValeur(OPTIONS_PH, ph)} selected={ph} onChange={setPh} decimales={1} />
        <MeasurementCheckboxGroup label="Taux de nitrate (mg/L)" options={optionsAvecValeur(OPTIONS_NITRATE, nitrate)} selected={nitrate} onChange={setNitrate} />
        <MeasurementCheckboxGroup label="Taux de nitrite (mg/L)" options={optionsAvecValeur(OPTIONS_NITRITE, nitrite)} selected={nitrite} onChange={setNitrite} />
        <MeasurementCheckboxGroup label="Ammoniac (mg/L)" options={optionsAvecValeur(OPTIONS_AMMONIAC, ammonia)} selected={ammonia} onChange={setAmmonia} />
      </div>

      {measurementError && <p className="form-error" role="alert">{measurementError}</p>}

      <div className="form-actions">
        <button className="button button-ghost" type="button" onClick={onCancel} disabled={isSubmitting}>
          Annuler
        </button>
        <button className="button button-primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Enregistrement…" : mesure ? "Enregistrer les modifications" : "Enregistrer le prélèvement"}
        </button>
      </div>
    </form>
  );
}

function MeasurementCheckboxGroup({
  label,
  options,
  selected,
  onChange,
  decimales = 0,
}: {
  label: string;
  options: number[];
  selected: number | null;
  onChange: (value: number | null) => void;
  /** Décimales affichées au minimum (pH : « 7,0 » comme sur le nuancier). */
  decimales?: number;
}) {
  function toggleOption(option: number) {
    onChange(selected === option ? null : option);
  }

  return (
    <fieldset className="environment-measurement-group" aria-required="true">
      <legend>{label}</legend>
      <div className="environment-checkbox-options">
        {options.map((option) => (
          <label className="environment-checkbox-option" key={option}>
            <span className="environment-color-placeholder" aria-hidden="true" />
            <input
              type="checkbox"
              checked={selected === option}
              disabled={selected !== null && selected !== option}
              onChange={() => toggleOption(option)}
            />
            <span>{option.toLocaleString("fr-FR", { minimumFractionDigits: decimales })}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
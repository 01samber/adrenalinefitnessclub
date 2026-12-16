import {
  OKOK_FIELDS,
  type OkokDraft,
  type OkokRatings,
  formatOkokFigure,
  okokStatusClass,
  readOkokRatings,
} from "@/types/okok";

interface OkokDetailsProps {
  values: Partial<Record<keyof OkokDraft, string | number | null>>;
  ratings?: unknown;
  editable?: boolean;
  onChange?: (key: keyof OkokDraft, value: string) => void;
}

export function OkokDetails({ values, ratings, editable = false, onChange }: OkokDetailsProps) {
  const status = readOkokRatings(ratings);
  const rows = OKOK_FIELDS.filter((field) => {
    if (editable) return true;
    return formatOkokFigure(values[field.key], field.digits) != null;
  });

  if (!rows.length) {
    return <p className="text-sm text-afc-soft-grey">No OKOK figures saved on this reading.</p>;
  }

  return (
    <div>
      {rows.map((field) => {
        const figure = editable ? (values[field.key] ?? "") : formatOkokFigure(values[field.key], field.digits);
        const rating = status[field.rating];
        return (
          <div key={field.key} className="flex items-start justify-between gap-4 border-b border-white/10 py-3 last:border-b-0">
            <p className="max-w-[14rem] text-sm text-afc-light-grey sm:max-w-none">{field.label}</p>
            <div className="min-w-[6.5rem] text-right">
              {editable ? (
                <input
                  aria-label={field.label}
                  inputMode="decimal"
                  value={String(figure ?? "")}
                  onChange={(event) => onChange?.(field.key, event.target.value)}
                  className="w-full bg-transparent text-right text-lg font-semibold text-afc-white outline-none"
                />
              ) : (
                <p className="text-lg font-semibold text-afc-white">{figure}</p>
              )}
              {rating ? <p className={`text-sm ${okokStatusClass(rating)}`}>{rating}</p> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function measurementToOkokValues(item: {
  weightKg?: string | number | null;
  bmi?: string | number | null;
  bodyFatPercentage?: string | number | null;
  bodyFatKg?: string | number | null;
  skeletalMusclePercentage?: string | number | null;
  skeletalMuscleKg?: string | number | null;
  musclePercentage?: string | number | null;
  muscleKg?: string | number | null;
  waterPercentage?: string | number | null;
  waterLiters?: string | number | null;
  waterKg?: string | number | null;
  visceralFatKg?: string | number | null;
  basalMetabolicRate?: string | number | null;
}) {
  return {
    weightKg: item.weightKg,
    bmi: item.bmi,
    bodyFatPercentage: item.bodyFatPercentage,
    bodyFatKg: item.bodyFatKg,
    skeletalMusclePercentage: item.skeletalMusclePercentage,
    skeletalMuscleKg: item.skeletalMuscleKg,
    musclePercentage: item.musclePercentage,
    muscleKg: item.muscleKg,
    waterPercentage: item.waterPercentage,
    waterKg: item.waterKg ?? item.waterLiters,
    visceralFatKg: item.visceralFatKg,
    basalMetabolicRate: item.basalMetabolicRate,
  };
}

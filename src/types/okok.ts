export const OKOK_FIELDS = [
  { key: "weightKg", label: "Weight(Kg)", rating: "weight", digits: 2 },
  { key: "bmi", label: "BMI", rating: "bmi", digits: 1 },
  { key: "bodyFatPercentage", label: "Fat(%)", rating: "fat", digits: 1 },
  { key: "bodyFatKg", label: "Body fat weight(Kg)", rating: "bodyFatWeight", digits: 1 },
  { key: "skeletalMusclePercentage", label: "Skeletal muscle mass percentage(%)", rating: "skeletalMusclePercentage", digits: 1 },
  { key: "skeletalMuscleKg", label: "Skeletal muscle weight(Kg)", rating: "skeletalMuscleWeight", digits: 1 },
  { key: "musclePercentage", label: "Muscle Percent(%)", rating: "musclePercentage", digits: 1 },
  { key: "muscleKg", label: "Muscle weight(Kg)", rating: "muscleWeight", digits: 1 },
  { key: "waterPercentage", label: "Water(%)", rating: "waterPercentage", digits: 1 },
  { key: "waterKg", label: "Weight of water(Kg)", rating: "waterWeight", digits: 1 },
  { key: "visceralFatKg", label: "V-fat", rating: "visceralFat", digits: 1 },
  { key: "basalMetabolicRate", label: "Basal metabolism(kcal)", rating: "metabolism", digits: 1 },
] as const;

export type OkokFieldKey = (typeof OKOK_FIELDS)[number]["key"];
export type OkokRatingKey = (typeof OKOK_FIELDS)[number]["rating"];

export type OkokRatings = Record<OkokRatingKey, string | null>;

export type OkokDraft = Record<OkokFieldKey, string>;

export const EMPTY_OKOK_RATINGS: OkokRatings = {
  weight: null,
  bmi: null,
  fat: null,
  bodyFatWeight: null,
  skeletalMusclePercentage: null,
  skeletalMuscleWeight: null,
  musclePercentage: null,
  muscleWeight: null,
  waterPercentage: null,
  waterWeight: null,
  visceralFat: null,
  metabolism: null,
};

export const EMPTY_OKOK_DRAFT: OkokDraft = {
  weightKg: "",
  bmi: "",
  bodyFatPercentage: "",
  bodyFatKg: "",
  skeletalMusclePercentage: "",
  skeletalMuscleKg: "",
  musclePercentage: "",
  muscleKg: "",
  waterPercentage: "",
  waterKg: "",
  visceralFatKg: "",
  basalMetabolicRate: "",
};

export function readOkokRatings(value: unknown): OkokRatings {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const ratings = { ...EMPTY_OKOK_RATINGS };
  for (const field of OKOK_FIELDS) {
    const item = source[field.rating];
    ratings[field.rating] = typeof item === "string" && item.trim() ? item.trim().slice(0, 40) : null;
  }
  return ratings;
}

export function formatOkokFigure(value: string | number | null | undefined, digits: number) {
  if (value == null || value === "") return null;
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return null;
  return numeric.toFixed(digits);
}

export function okokStatusClass(status: string | null | undefined) {
  const word = status?.trim().toLowerCase() ?? "";
  if (!word) return "text-afc-soft-grey";
  if (word === "high" || word === "low" || word === "alert") return "text-afc-gold";
  return "text-afc-green";
}

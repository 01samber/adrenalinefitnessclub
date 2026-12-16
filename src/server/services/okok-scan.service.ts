import { ValidationError } from "@/lib/api-errors";

export interface OkokReading {
  weightKg: number | null;
  bodyFatPercentage: number | null;
  musclePercentage: number | null;
  waterPercentage: number | null;
  boneMassKg: number | null;
  visceralFatKg: number | null;
  proteinPercentage: number | null;
  subcutaneousFatPercentage: number | null;
  skeletalMusclePercentage: number | null;
  basalMetabolicRate: number | null;
  metabolicAge: number | null;
}

const EMPTY_READING: OkokReading = {
  weightKg: null,
  bodyFatPercentage: null,
  musclePercentage: null,
  waterPercentage: null,
  boneMassKg: null,
  visceralFatKg: null,
  proteinPercentage: null,
  subcutaneousFatPercentage: null,
  skeletalMusclePercentage: null,
  basalMetabolicRate: null,
  metabolicAge: null,
};

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const numeric = Number(value.replace(/[^\d.-]/g, ""));
    return Number.isFinite(numeric) ? numeric : null;
  }
  return null;
}

export async function readOkokScreenshot(image: Buffer, mimeType: string): Promise<OkokReading> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ValidationError(
      "Add a Gemini API key so an OKOK screenshot can be read into the scale labels",
    );
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: [
                  "Read this OKOK International scale screenshot.",
                  "Return JSON only with these keys, using a number or null when the screen does not show that figure:",
                  "weightKg, bodyFatPercentage, musclePercentage, waterPercentage, boneMassKg,",
                  "visceralFat, proteinPercentage, subcutaneousFatPercentage, skeletalMusclePercentage,",
                  "basalMetabolicRate, bodyAge.",
                  "Use the numbers next to those OKOK labels. Do not invent a number that is not on the screen.",
                ].join(" "),
              },
              {
                inline_data: {
                  mime_type: mimeType || "image/jpeg",
                  data: image.toString("base64"),
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0,
        },
      }),
    },
  );

  if (!response.ok) {
    throw new ValidationError("The OKOK screenshot could not be read. Try a clearer photo of the scale screen.");
  }

  const payload = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new ValidationError("The OKOK screenshot could not be read. Try a clearer photo of the scale screen.");
  }

  return {
    ...EMPTY_READING,
    weightKg: asNumber(parsed.weightKg),
    bodyFatPercentage: asNumber(parsed.bodyFatPercentage),
    musclePercentage: asNumber(parsed.musclePercentage),
    waterPercentage: asNumber(parsed.waterPercentage),
    boneMassKg: asNumber(parsed.boneMassKg),
    visceralFatKg: asNumber(parsed.visceralFat),
    proteinPercentage: asNumber(parsed.proteinPercentage),
    subcutaneousFatPercentage: asNumber(parsed.subcutaneousFatPercentage),
    skeletalMusclePercentage: asNumber(parsed.skeletalMusclePercentage),
    basalMetabolicRate: asNumber(parsed.basalMetabolicRate),
    metabolicAge: asNumber(parsed.bodyAge),
  };
}

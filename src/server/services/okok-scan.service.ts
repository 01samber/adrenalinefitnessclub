import { ValidationError } from "@/lib/api-errors";
import {
  EMPTY_OKOK_RATINGS,
  type OkokRatings,
} from "@/types/okok";

export interface OkokReading {
  weightKg: number | null;
  bmi: number | null;
  bodyFatPercentage: number | null;
  bodyFatKg: number | null;
  skeletalMusclePercentage: number | null;
  skeletalMuscleKg: number | null;
  musclePercentage: number | null;
  muscleKg: number | null;
  waterPercentage: number | null;
  waterKg: number | null;
  visceralFatKg: number | null;
  basalMetabolicRate: number | null;
  ratings: OkokRatings;
}

const EMPTY_READING: OkokReading = {
  weightKg: null,
  bmi: null,
  bodyFatPercentage: null,
  bodyFatKg: null,
  skeletalMusclePercentage: null,
  skeletalMuscleKg: null,
  musclePercentage: null,
  muscleKg: null,
  waterPercentage: null,
  waterKg: null,
  visceralFatKg: null,
  basalMetabolicRate: null,
  ratings: { ...EMPTY_OKOK_RATINGS },
};

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const numeric = Number(value.replace(/[^\d.-]/g, ""));
    return Number.isFinite(numeric) ? numeric : null;
  }
  return null;
}

function asStatus(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || text.length > 40 || /^\d/.test(text)) return null;
  return text;
}

const PROMPT = [
  "Read this OKOK International Details screenshot. Phone screenshots are valid, including ones with a status bar or an ad covering the bottom.",
  "Return JSON only. Use a number or null, and the status word printed under that number (Healthy, High, Perfect, Low) or null.",
  "Keys:",
  "weightKg and weightStatus for Weight(Kg),",
  "bmi and bmiStatus for BMI,",
  "bodyFatPercentage and fatStatus for Fat(%),",
  "bodyFatKg and bodyFatWeightStatus for Body fat weight(Kg),",
  "skeletalMusclePercentage and skeletalMusclePercentageStatus for Skeletal muscle mass percentage(%),",
  "skeletalMuscleKg and skeletalMuscleWeightStatus for Skeletal muscle weight(Kg),",
  "musclePercentage and musclePercentageStatus for Muscle Percent(%),",
  "muscleKg and muscleWeightStatus for Muscle weight(Kg),",
  "waterPercentage and waterPercentageStatus for Water(%),",
  "waterKg and waterWeightStatus for Weight of water(Kg),",
  "visceralFat and visceralFatStatus for V-fat,",
  "basalMetabolicRate and metabolismStatus for Basal metabolism(kcal), BMR, or the kcal row.",
  "Do not invent a number or a status that is not on the screen.",
].join(" ");

const MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];

function parseModelJson(text: string): Record<string, unknown> {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  const body = start >= 0 && end > start ? trimmed.slice(start, end + 1) : trimmed;
  return JSON.parse(body) as Record<string, unknown>;
}

async function requestReading(model: string, image: Buffer, mimeType: string, apiKey: string) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: PROMPT },
              {
                inlineData: {
                  mimeType: mimeType || "image/jpeg",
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

  const raw = await response.text();
  return { ok: response.ok, status: response.status, raw };
}

export async function readOkokScreenshot(image: Buffer, mimeType: string): Promise<OkokReading> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ValidationError(
      "Add a Gemini API key so an OKOK screenshot can be read into the scale labels",
    );
  }

  let lastStatus = 0;
  let lastError = "";
  let parsed: Record<string, unknown> | null = null;
  for (let attempt = 0; attempt < 2 && !parsed; attempt += 1) {
    for (const model of MODELS) {
      const result = await requestReading(model, image, mimeType, apiKey);
      lastStatus = result.status;
      if (!result.ok) {
        lastError = result.raw.replace(/AIza[0-9A-Za-z_-]+/g, "[key]").slice(0, 300);
        console.error("[OKOK scan]", model, result.status, lastError);
        const retryable = result.status === 404 || result.status === 400 || result.status === 429 || result.status === 500 || result.status === 503;
        if (retryable) continue;
        break;
      }
      try {
        const payload = JSON.parse(result.raw) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
        parsed = parseModelJson(text);
        break;
      } catch {
        console.error("[OKOK scan] unreadable response", model);
      }
    }
    if (!parsed && attempt === 0 && (lastStatus === 429 || lastStatus === 503 || lastStatus === 500)) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }

  if (!parsed) {
    const keyProblem = lastStatus === 400 || lastStatus === 403 || /api key|permission|unregistered/i.test(lastError);
    throw new ValidationError(
      keyProblem
        ? "The screenshot reader could not use the Gemini key. Check the key in Google AI Studio, then try the same screenshot again."
        : "The OKOK screenshot could not be read. Try the Details screen again.",
    );
  }

  return {
    ...EMPTY_READING,
    weightKg: asNumber(parsed.weightKg),
    bmi: asNumber(parsed.bmi),
    bodyFatPercentage: asNumber(parsed.bodyFatPercentage),
    bodyFatKg: asNumber(parsed.bodyFatKg),
    skeletalMusclePercentage: asNumber(parsed.skeletalMusclePercentage),
    skeletalMuscleKg: asNumber(parsed.skeletalMuscleKg),
    musclePercentage: asNumber(parsed.musclePercentage),
    muscleKg: asNumber(parsed.muscleKg),
    waterPercentage: asNumber(parsed.waterPercentage),
    waterKg: asNumber(parsed.waterKg),
    visceralFatKg: asNumber(parsed.visceralFat),
    basalMetabolicRate: asNumber(parsed.basalMetabolicRate),
    ratings: {
      weight: asStatus(parsed.weightStatus),
      bmi: asStatus(parsed.bmiStatus),
      fat: asStatus(parsed.fatStatus),
      bodyFatWeight: asStatus(parsed.bodyFatWeightStatus),
      skeletalMusclePercentage: asStatus(parsed.skeletalMusclePercentageStatus),
      skeletalMuscleWeight: asStatus(parsed.skeletalMuscleWeightStatus),
      musclePercentage: asStatus(parsed.musclePercentageStatus),
      muscleWeight: asStatus(parsed.muscleWeightStatus),
      waterPercentage: asStatus(parsed.waterPercentageStatus),
      waterWeight: asStatus(parsed.waterWeightStatus),
      visceralFat: asStatus(parsed.visceralFatStatus),
      metabolism: asStatus(parsed.metabolismStatus),
    },
  };
}

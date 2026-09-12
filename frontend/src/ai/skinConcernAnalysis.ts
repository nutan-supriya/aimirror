import type { CameraCapture } from "../components/Camera";

type Landmark = CameraCapture["landmarks"][number];
type ConcernLevel = "low" | "moderate" | "high" | "unavailable";

export type SkinConcernName =
  | "under-eye-darkness"
  | "visible-spots"
  | "redness"
  | "texture"
  | "fine-lines"
  | "shine"
  | "uneven-tone";

export interface SkinConcernResult {
  concern: SkinConcernName;
  level: ConcernLevel;
  score: number;
  confidence: number;
  observation: string;
}

export interface VisibleSkinAnalysisResult {
  concerns: SkinConcernResult[];
  overallConfidence: number;
  lightingReliability: "good" | "limited";
  sampledPixelCount: number;
  warnings: string[];
  method: "local-computer-vision-heuristic";
}

interface PixelSample {
  r: number;
  g: number;
  b: number;
  luminance: number;
  saturation: number;
  gradient: number;
}

interface RegionDefinition {
  name: string;
  indexes: number[];
  radiusScale: number;
}

const SKIN_REGIONS: RegionDefinition[] = [
  { name: "forehead", indexes: [10, 109, 151, 338], radiusScale: 0.018 },
  { name: "left-cheek", indexes: [50, 101, 123, 205], radiusScale: 0.022 },
  { name: "right-cheek", indexes: [280, 330, 352, 425], radiusScale: 0.022 },
  { name: "nose", indexes: [1, 4, 195], radiusScale: 0.014 },
  { name: "chin", indexes: [18, 175], radiusScale: 0.016 },
];

const UNDER_EYE_REGIONS: RegionDefinition[] = [
  { name: "left-under-eye", indexes: [145, 153, 154], radiusScale: 0.012 },
  { name: "right-under-eye", indexes: [374, 380, 381], radiusScale: 0.012 },
];

export async function analyzeVisibleSkin(
  capture: CameraCapture
): Promise<VisibleSkinAnalysisResult> {
  if (capture.landmarks.length < 455) {
    throw new Error("Visible skin analysis requires a complete landmark capture.");
  }

  const image = await loadImage(capture.dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    throw new Error("Visible skin analysis is not supported by this browser.");
  }

  context.drawImage(image, 0, 0);
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  const faceWidth = pixelDistance(
    capture.landmarks[234],
    capture.landmarks[454],
    canvas.width,
    canvas.height
  );

  const skinSamples = sampleRegions(
    imageData,
    capture.landmarks,
    SKIN_REGIONS,
    faceWidth
  );
  const underEyeSamples = sampleRegions(
    imageData,
    capture.landmarks,
    UNDER_EYE_REGIONS,
    faceWidth
  );
  const allSkin = [...skinSamples.values()].flat();
  const allUnderEye = [...underEyeSamples.values()].flat();

  if (allSkin.length < 250 || allUnderEye.length < 40) {
    throw new Error("Not enough reliable facial pixels were available for skin analysis.");
  }

  const faceBrightness = average(allSkin.map((pixel) => pixel.luminance)) / 2.55;
  const sceneDifference = Math.abs(faceBrightness - capture.quality.brightness);
  const lightingLimited = faceBrightness < 35 || faceBrightness > 82 || sceneDifference > 16;
  const baseConfidence = Math.round(
    clamp(
      90 - sceneDifference * 1.4 - (capture.quality.sharpness < 45 ? 20 : 0),
      35,
      90
    )
  );
  const confidence = lightingLimited ? Math.min(50, baseConfidence) : baseConfidence;
  const warnings: string[] = [];

  if (lightingLimited) {
    warnings.push("Lighting limits the reliability of visible skin observations. Use soft frontal light.");
  }
  warnings.push("Makeup, facial hair, reflections and camera processing can affect these observations.");

  const cheekSamples = [
    ...(skinSamples.get("left-cheek") ?? []),
    ...(skinSamples.get("right-cheek") ?? []),
  ];
  const foreheadSamples = skinSamples.get("forehead") ?? [];
  const noseSamples = skinSamples.get("nose") ?? [];
  const chinSamples = skinSamples.get("chin") ?? [];
  const comparisonSkin = [...cheekSamples, ...foreheadSamples];

  const underEyeScore = scoreUnderEyes(allUnderEye, cheekSamples);
  const spotsScore = scoreVisibleSpots(comparisonSkin);
  const rednessScore = scoreRedness([...cheekSamples, ...noseSamples]);
  const textureScore = scoreTexture([...cheekSamples, ...foreheadSamples, ...chinSamples]);
  const fineLinesScore = scoreFineLines([...allUnderEye, ...foreheadSamples]);
  const shineScore = scoreShine([...foreheadSamples, ...noseSamples, ...chinSamples]);
  const unevenToneScore = scoreUnevenTone(skinSamples);

  const concerns: SkinConcernResult[] = [
    createConcern("under-eye-darkness", underEyeScore, confidence, lightingLimited),
    createConcern("visible-spots", spotsScore, confidence, lightingLimited),
    createConcern("redness", rednessScore, confidence, lightingLimited),
    createConcern("texture", textureScore, confidence, lightingLimited),
    createConcern("fine-lines", fineLinesScore, confidence, lightingLimited),
    createConcern("shine", shineScore, confidence, lightingLimited),
    createConcern("uneven-tone", unevenToneScore, confidence, lightingLimited),
  ];

  return {
    concerns,
    overallConfidence: confidence,
    lightingReliability: lightingLimited ? "limited" : "good",
    sampledPixelCount: allSkin.length + allUnderEye.length,
    warnings,
    method: "local-computer-vision-heuristic",
  };
}

function sampleRegions(
  image: ImageData,
  landmarks: Landmark[],
  definitions: RegionDefinition[],
  faceWidth: number
) {
  const output = new Map<string, PixelSample[]>();

  for (const definition of definitions) {
    const samples: PixelSample[] = [];
    const radius = Math.max(3, Math.round(faceWidth * definition.radiusScale));

    for (const index of definition.indexes) {
      collectCircle(image, landmarks[index], radius, samples);
    }

    output.set(definition.name, samples);
  }

  return output;
}

function collectCircle(
  image: ImageData,
  point: Landmark,
  radius: number,
  output: PixelSample[]
) {
  const centerX = Math.round(point.x * image.width);
  const centerY = Math.round(point.y * image.height);

  for (let y = -radius; y <= radius; y += 2) {
    for (let x = -radius; x <= radius; x += 2) {
      if (x * x + y * y > radius * radius) continue;

      const pixelX = centerX + x;
      const pixelY = centerY + y;
      if (pixelX < 1 || pixelY < 1 || pixelX >= image.width - 1 || pixelY >= image.height - 1) continue;

      const offset = (pixelY * image.width + pixelX) * 4;
      const r = image.data[offset];
      const g = image.data[offset + 1];
      const b = image.data[offset + 2];
      const luminance = r * 0.299 + g * 0.587 + b * 0.114;
      const saturation = Math.max(r, g, b) - Math.min(r, g, b);

      if (luminance < 25 || luminance > 245 || saturation > 145) continue;

      const horizontal = Math.abs(luminanceAt(image, pixelX + 1, pixelY) - luminanceAt(image, pixelX - 1, pixelY));
      const vertical = Math.abs(luminanceAt(image, pixelX, pixelY + 1) - luminanceAt(image, pixelX, pixelY - 1));
      output.push({ r, g, b, luminance, saturation, gradient: (horizontal + vertical) / 2 });
    }
  }
}

function scoreUnderEyes(underEyes: PixelSample[], cheeks: PixelSample[]) {
  const cheekLight = average(cheeks.map((pixel) => pixel.luminance));
  const eyeLight = average(underEyes.map((pixel) => pixel.luminance));
  return clamp(((cheekLight - eyeLight) / Math.max(1, cheekLight)) * 260, 0, 100);
}

function scoreVisibleSpots(samples: PixelSample[]) {
  const luminances = samples.map((pixel) => pixel.luminance);
  const median = percentile(luminances, 0.5);
  const outliers = luminances.filter((value) => Math.abs(value - median) > 28).length;
  return clamp((outliers / luminances.length) * 300, 0, 100);
}

function scoreRedness(samples: PixelSample[]) {
  const redness = average(samples.map((pixel) => pixel.r - (pixel.g + pixel.b) / 2));
  return clamp((redness - 8) * 2.4, 0, 100);
}

function scoreTexture(samples: PixelSample[]) {
  return clamp((average(samples.map((pixel) => pixel.gradient)) - 3) * 5, 0, 100);
}

function scoreFineLines(samples: PixelSample[]) {
  const strongEdges = samples.filter((pixel) => pixel.gradient > 17).length;
  return clamp((strongEdges / samples.length) * 220, 0, 100);
}

function scoreShine(samples: PixelSample[]) {
  const baseline = percentile(samples.map((pixel) => pixel.luminance), 0.6);
  const highlights = samples.filter(
    (pixel) => pixel.luminance > baseline + 28 && pixel.saturation < 45
  ).length;
  return clamp((highlights / samples.length) * 350, 0, 100);
}

function scoreUnevenTone(regions: Map<string, PixelSample[]>) {
  const means = [...regions.values()]
    .filter((samples) => samples.length > 0)
    .map((samples) => average(samples.map((pixel) => pixel.luminance)));
  return clamp(standardDeviation(means) * 4, 0, 100);
}

function createConcern(
  concern: SkinConcernName,
  rawScore: number,
  confidence: number,
  unavailable: boolean
): SkinConcernResult {
  const score = Math.round(rawScore);
  const level: ConcernLevel = unavailable
    ? "unavailable"
    : score < 34
      ? "low"
      : score < 67
        ? "moderate"
        : "high";

  const labels: Record<SkinConcernName, string> = {
    "under-eye-darkness": "Under-eye darkness appearance",
    "visible-spots": "Visible spot variation",
    redness: "Visible redness appearance",
    texture: "Surface texture variation",
    "fine-lines": "Fine-line visibility",
    shine: "Surface shine",
    "uneven-tone": "Tone unevenness",
  };

  return {
    concern,
    level,
    score,
    confidence: unavailable ? Math.min(50, confidence) : confidence,
    observation: unavailable
      ? `${labels[concern]} is unavailable because lighting quality is insufficient.`
      : `${labels[concern]} appears ${level}.`,
  };
}

function luminanceAt(image: ImageData, x: number, y: number) {
  const offset = (y * image.width + x) * 4;
  return image.data[offset] * 0.299 + image.data[offset + 1] * 0.587 + image.data[offset + 2] * 0.114;
}

function pixelDistance(first: Landmark, second: Landmark, width: number, height: number) {
  return Math.hypot((second.x - first.x) * width, (second.y - first.y) * height);
}

function average(values: number[]) {
  return values.reduce((total, value) => total + value, 0) / Math.max(1, values.length);
}

function standardDeviation(values: number[]) {
  const mean = average(values);
  return Math.sqrt(average(values.map((value) => (value - mean) ** 2)));
}

function percentile(values: number[], position: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * position))] ?? 0;
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value));
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The captured photograph could not be loaded."));
    image.src = source;
  });
}

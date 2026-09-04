import type { CameraCapture, FaceLandmark } from "../components/Camera";

export interface SkinAnalysisResult {
  retakeRecommended: boolean;
  lightingReliability: "high" | "medium" | "low";
  sampleConsistency: number;
  averageRgb: { r: number; g: number; b: number };
  hexColor: string;
  brightness: number;
  toneCategory: "fair" | "light" | "medium" | "tan" | "deep";
  undertone: "warm" | "cool" | "neutral";
  confidence: number;
  sampledPixelCount: number;
  warnings: string[];
  method: "computer-vision-heuristic";
}

type RgbSample = { r: number; g: number; b: number; brightness: number };

// Stable skin regions that avoid the eyes, lips, nostrils, and image background.
const SAMPLE_LANDMARKS = [50, 101, 123, 205, 280, 330, 352, 425, 151];

export async function analyzeSkin(capture: CameraCapture): Promise<SkinAnalysisResult> {
  if (capture.landmarks.length < 455) {
    throw new Error("Skin analysis needs a complete 478-point face landmark capture.");
  }

  const image = await loadImage(capture.dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    throw new Error("Skin analysis is not supported by this browser.");
  }

  context.drawImage(image, 0, 0);

  const faceWidth = landmarkDistance(
    capture.landmarks[234],
    capture.landmarks[454],
    canvas.width,
    canvas.height
  );
  const radius = Math.max(3, Math.round(faceWidth * 0.025));
  const samples: RgbSample[] = [];

  for (const index of SAMPLE_LANDMARKS) {
    const point = capture.landmarks[index];
    collectRegionSamples(context, point, radius, canvas.width, canvas.height, samples);
  }

  if (samples.length < 80) {
    throw new Error("Not enough reliable skin pixels were found. Retake the photo in soft, even light.");
  }

  const filtered = trimByBrightness(samples, 0.12);
  const averageRgb = {
    r: robustChannelAverage(filtered.map((sample) => sample.r)),
    g: robustChannelAverage(filtered.map((sample) => sample.g)),
    b: robustChannelAverage(filtered.map((sample) => sample.b)),
  };
  const brightness = Math.round(
    (averageRgb.r * 0.299 + averageRgb.g * 0.587 + averageRgb.b * 0.114) / 2.55
  );

  const warnings: string[] = [];
  const luminanceSpread = standardDeviation(
    filtered.map((sample) => sample.brightness)
  );
  const sceneDifference = Math.abs(capture.quality.brightness - brightness);
  const sampleConsistency = Math.max(
    0,
    Math.min(100, Math.round(100 - luminanceSpread * 1.3))
  );

  let lightingReliability: SkinAnalysisResult["lightingReliability"] = "high";

if (
  brightness < 35 ||
  brightness > 82 ||
  sceneDifference > 15 ||
  luminanceSpread > 42
) {
  lightingReliability = "low";
} else if (
  brightness < 42 ||
  brightness > 75 ||
  sceneDifference > 8 ||
  luminanceSpread > 28
) {
  lightingReliability = "medium";
}

if (brightness < 35) {
  warnings.push(
    "The sampled face is underexposed. Retake in soft, even frontal light."
  );
} else if (brightness > 82) {
  warnings.push(
    "The sampled face is overexposed. Move away from direct light."
  );
}

if (sceneDifference > 8) {
  warnings.push(
    "Facial lighting differs from the overall image, which may shift the tone result."
  );
}

if (luminanceSpread > 38) {
  warnings.push(
    "Uneven facial lighting reduced undertone confidence."
  );
}

  const reliabilityCap = lightingReliability === "high"
    ? 92
    : lightingReliability === "medium"
      ? 70
      : 45;
  const sharpnessCap = capture.quality.sharpness < 35 ? 55 : 92;
  const confidence = Math.max(
    20,
    Math.min(sampleConsistency, reliabilityCap, sharpnessCap)
  );
  const retakeRecommended =
    lightingReliability === "low" ||
    sampleConsistency < 55 ||
    capture.quality.sharpness < 25;

  return {
    retakeRecommended,
    lightingReliability,
    sampleConsistency,
    averageRgb,
    hexColor: rgbToHex(averageRgb),
    brightness,
    toneCategory: classifyTone(brightness),
    undertone: classifyUndertone(averageRgb),
    confidence,
    sampledPixelCount: filtered.length,
    warnings,
    method: "computer-vision-heuristic",
  };
}

function collectRegionSamples(
  context: CanvasRenderingContext2D,
  point: FaceLandmark,
  radius: number,
  width: number,
  height: number,
  output: RgbSample[]
) {
  const centerX = Math.round(point.x * width);
  const centerY = Math.round(point.y * height);
  const startX = Math.max(0, centerX - radius);
  const startY = Math.max(0, centerY - radius);
  const regionWidth = Math.min(width - startX, radius * 2 + 1);
  const regionHeight = Math.min(height - startY, radius * 2 + 1);

  if (regionWidth <= 0 || regionHeight <= 0) return;

  const pixels = context.getImageData(startX, startY, regionWidth, regionHeight).data;

  for (let y = 0; y < regionHeight; y += 2) {
    for (let x = 0; x < regionWidth; x += 2) {
      const relativeX = x + startX - centerX;
      const relativeY = y + startY - centerY;
      if (relativeX ** 2 + relativeY ** 2 > radius ** 2) continue;

      const offset = (y * regionWidth + x) * 4;
      const r = pixels[offset];
      const g = pixels[offset + 1];
      const b = pixels[offset + 2];
      const alpha = pixels[offset + 3];
      const pixelBrightness = r * 0.299 + g * 0.587 + b * 0.114;
      const saturation = Math.max(r, g, b) - Math.min(r, g, b);

      if (alpha < 250 || pixelBrightness < 35 || pixelBrightness > 235 || saturation > 125) {
        continue;
      }

      output.push({ r, g, b, brightness: pixelBrightness });
    }
  }
}

function trimByBrightness(samples: RgbSample[], fraction: number) {
  const sorted = [...samples].sort((a, b) => a.brightness - b.brightness);
  const trimCount = Math.floor(sorted.length * fraction);
  return sorted.slice(trimCount, sorted.length - trimCount);
}

function robustChannelAverage(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const trimCount = Math.floor(sorted.length * 0.1);
  const trimmed = sorted.slice(trimCount, sorted.length - trimCount);
  return Math.round(trimmed.reduce((total, value) => total + value, 0) / trimmed.length);
}

function classifyTone(brightness: number): SkinAnalysisResult["toneCategory"] {
  if (brightness >= 78) return "fair";
  if (brightness >= 66) return "light";
  if (brightness >= 51) return "medium";
  if (brightness >= 37) return "tan";
  return "deep";
}

function classifyUndertone(rgb: SkinAnalysisResult["averageRgb"]): SkinAnalysisResult["undertone"] {
  const redBlue = rgb.r - rgb.b;
  const greenBlue = rgb.g - rgb.b;

  if (redBlue >= 22 && greenBlue >= 7) return "warm";
  if (redBlue <= 12 || greenBlue <= 2) return "cool";
  return "neutral";
}

function landmarkDistance(
  first: FaceLandmark,
  second: FaceLandmark,
  width: number,
  height: number
) {
  return Math.hypot((second.x - first.x) * width, (second.y - first.y) * height);
}

function standardDeviation(values: number[]) {
  const average = values.reduce((total, value) => total + value, 0) / values.length;
  const variance = values.reduce((total, value) => total + (value - average) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function rgbToHex({ r, g, b }: SkinAnalysisResult["averageRgb"]) {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The captured photograph could not be loaded."));
    image.src = source;
  });
}

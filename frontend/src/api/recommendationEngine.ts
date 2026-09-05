import type { FaceGeometryResult } from "./faceGeometryAnalysis";
import type { VisibleSkinAnalysisResult } from "./skinConcernAnalysis";
import type { SkinAnalysisResult } from "./skinAnalysis";

export type RecommendationCategory = "makeup" | "hair" | "salon-service" | "home-care";
export type RecommendationPriority = "primary" | "secondary";

export interface BeautyRecommendation {
  id: string;
  category: RecommendationCategory;
  title: string;
  reason: string;
  priority: RecommendationPriority;
  caution?: string;
}

export interface RecommendationResult {
  recommendations: BeautyRecommendation[];
  withheld: string[];
  generatedFrom: string[];
  disclaimer: string;
  method: "explainable-rules-v1";
}

interface RecommendationInput {
  skin: SkinAnalysisResult;
  face: FaceGeometryResult;
  visibleSkin: VisibleSkinAnalysisResult;
}

export function createBeautyRecommendations({
  skin,
  face,
  visibleSkin,
}: RecommendationInput): RecommendationResult {
  const recommendations: BeautyRecommendation[] = [];
  const withheld: string[] = [];
  const generatedFrom = [
    `Face shape: ${face.estimatedShape}`,
    `Face geometry confidence: ${face.confidence}%`,
    `Visible-skin confidence: ${visibleSkin.overallConfidence}%`,
  ];

  const shadeMatchingAllowed =
    !skin.retakeRecommended &&
    skin.lightingReliability !== "low" &&
    skin.confidence >= 55;

  if (shadeMatchingAllowed) {
    generatedFrom.push(`Tone: ${skin.toneCategory}`);
    generatedFrom.push(`Undertone: ${skin.undertone}`);
    recommendations.push(...makeupRecommendations(skin));
  } else {
    withheld.push(
      "Foundation and exact colour matching were withheld because skin-tone lighting reliability was insufficient."
    );
  }

  if (face.confidence >= 50 && face.poseQuality === "good") {
    recommendations.push(...hairRecommendations(face.estimatedShape));
  } else {
    withheld.push(
      "Face-shape styling recommendations were withheld because the pose or geometry confidence was insufficient."
    );
  }

  if (
    visibleSkin.lightingReliability === "good" &&
    visibleSkin.overallConfidence >= 55
  ) {
    recommendations.push(...skinAppearanceRecommendations(visibleSkin));
  } else {
    withheld.push(
      "Skin-appearance service recommendations were withheld because lighting reliability was limited."
    );
  }

  return {
    recommendations: deduplicate(recommendations),
    withheld,
    generatedFrom,
    disclaimer:
      "Suggestions are cosmetic and educational. Patch-test products and consult a qualified professional for persistent irritation or skin concerns.",
    method: "explainable-rules-v1",
  };
}

function makeupRecommendations(skin: SkinAnalysisResult): BeautyRecommendation[] {
  const undertoneGuidance = {
    warm: {
      base: "golden, honey or warm-beige undertones",
      blush: "peach, coral or warm terracotta",
      lip: "warm nude, brick, coral or caramel",
    },
    cool: {
      base: "rose, cool-beige or neutral-pink undertones",
      blush: "rose, mauve or cool berry",
      lip: "rose nude, berry, plum or blue-based red",
    },
    neutral: {
      base: "neutral beige or balanced undertones",
      blush: "soft rose, muted peach or neutral mauve",
      lip: "balanced nude, rosewood, berry or classic red",
    },
  }[skin.undertone];

  return [
    {
      id: "makeup-base-undertone",
      category: "makeup",
      title: `Explore ${undertoneGuidance.base}`,
      reason: `The captured skin sample indicated a ${skin.undertone} undertone with ${skin.confidence}% confidence.`,
      priority: "primary",
      caution: "Confirm foundation on the jawline in neutral daylight before purchase.",
    },
    {
      id: "makeup-blush-family",
      category: "makeup",
      title: `Try ${undertoneGuidance.blush} blush shades`,
      reason: `These colour families generally harmonize with a ${skin.undertone} undertone.`,
      priority: "secondary",
    },
    {
      id: "makeup-lip-family",
      category: "makeup",
      title: `Try ${undertoneGuidance.lip} lip colours`,
      reason: `These shades provide a useful starting palette for a ${skin.toneCategory}, ${skin.undertone} complexion estimate.`,
      priority: "secondary",
    },
  ];
}

function hairRecommendations(
  shape: FaceGeometryResult["estimatedShape"]
): BeautyRecommendation[] {
  const guidance: Record<FaceGeometryResult["estimatedShape"], BeautyRecommendation> = {
    oval: {
      id: "hair-oval-balance",
      category: "hair",
      title: "Explore balanced layers or a soft face frame",
      reason: "Oval proportions typically support balanced volume across the forehead, cheeks and jaw.",
      priority: "primary",
    },
    round: {
      id: "hair-round-length",
      category: "hair",
      title: "Explore vertical volume and longer face-framing layers",
      reason: "Vertical lines can add visual length to round facial proportions.",
      priority: "primary",
    },
    square: {
      id: "hair-square-softness",
      category: "hair",
      title: "Explore soft layers, waves or rounded framing",
      reason: "Soft movement can visually balance a broader, angular jaw proportion.",
      priority: "primary",
    },
    heart: {
      id: "hair-heart-balance",
      category: "hair",
      title: "Explore chin-level volume or a soft side fringe",
      reason: "Chin-level fullness can visually balance a wider forehead and narrower jaw.",
      priority: "primary",
    },
    oblong: {
      id: "hair-oblong-width",
      category: "hair",
      title: "Explore side volume, curtain fringe or shoulder-length movement",
      reason: "Horizontal volume can add visual balance to longer facial proportions.",
      priority: "primary",
    },
  };

  return [guidance[shape]];
}

function skinAppearanceRecommendations(
  analysis: VisibleSkinAnalysisResult
): BeautyRecommendation[] {
  const recommendations: BeautyRecommendation[] = [];
  const levels = new Map(
    analysis.concerns.map((result) => [result.concern, result.level])
  );

  if (isElevated(levels.get("shine"))) {
    recommendations.push({
      id: "care-shine-lightweight",
      category: "home-care",
      title: "Consider lightweight, non-greasy hydration",
      reason: "Surface shine appeared moderate or high in the captured facial regions.",
      priority: "secondary",
    });
  }

  if (isElevated(levels.get("texture")) || isElevated(levels.get("uneven-tone"))) {
    recommendations.push({
      id: "service-hydration-consultation",
      category: "salon-service",
      title: "Consider a professional hydration and texture consultation",
      reason: "Visible texture or tone variation appeared elevated in this photograph.",
      priority: "primary",
      caution: "A professional should review sensitivity and contraindications before treatment.",
    });
  }

  if (isElevated(levels.get("under-eye-darkness"))) {
    recommendations.push({
      id: "makeup-under-eye-correction",
      category: "makeup",
      title: "Explore a lightweight under-eye colour corrector",
      reason: "The under-eye region appeared darker than the cheek reference regions.",
      priority: "secondary",
      caution: "Choose the corrector shade in person and avoid applying products too close to the eye.",
    });
  }

  if (isElevated(levels.get("redness"))) {
    recommendations.push({
      id: "care-gentle-routine",
      category: "home-care",
      title: "Prefer a gentle, fragrance-conscious routine",
      reason: "Visible redness appeared elevated in this image.",
      priority: "primary",
      caution: "Persistent, painful or worsening redness should be assessed by a qualified clinician.",
    });
  }

  return recommendations;
}

function isElevated(level: string | undefined) {
  return level === "moderate" || level === "high";
}

function deduplicate(recommendations: BeautyRecommendation[]) {
  return [...new Map(recommendations.map((item) => [item.id, item])).values()];
}

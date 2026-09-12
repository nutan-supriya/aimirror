import type { SkinAnalysisResult } from "../ai/skinAnalysis";
import type { FaceGeometryResult } from "../ai/faceGeometryAnalysis";
import type { VisibleSkinAnalysisResult } from "../ai/skinConcernAnalysis";

export interface RecommendationInput {
  skin: SkinAnalysisResult;
  face: FaceGeometryResult;
  visibleSkin: VisibleSkinAnalysisResult;
}

export interface RecommendationResult {
  recommendations: Array<{ id: string; title: string }>;
}

export async function createBeautyRecommendations(
  payload: RecommendationInput
): Promise<RecommendationResult> {
  const response = await fetch("http://localhost:8000/api/recommendations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("FastAPI Error Response:", response.status, errorText);
    throw new Error(`Server returned ${response.status}: ${errorText}`);
  }

  return response.json();
}
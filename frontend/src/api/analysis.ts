import type { CameraCapture } from "../components/Camera";

export interface AnalysisResult {
  analysis_id: string;
  status: "quality_passed" | "retake_recommended";
  created_at: string;
  image: {
    width: number;
    height: number;
    brightness: number;
    sharpness: number;
    acceptable: boolean;
  };
  observations: string[];
  face_geometry: {
    estimated_shape: "oval" | "round" | "square" | "heart" | "oblong" | "undetermined";
    confidence: number;
    face_length_to_width: number;
    forehead_to_cheekbone: number;
    jaw_to_cheekbone: number;
    symmetry_balance: number;
    pose_quality: "good" | "adjust_pose";
  } | null;
  disclaimer: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export async function submitAnalysis(capture: CameraCapture): Promise<AnalysisResult> {
  const imageResponse = await fetch(capture.dataUrl);
  const imageBlob = await imageResponse.blob();
  const formData = new FormData();
  formData.append("image", imageBlob, `ai-mirror-${Date.now()}.jpg`);
  formData.append("landmarks", JSON.stringify(capture.landmarks));

  const response = await fetch(`${API_BASE_URL}/analyses`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let message = "The analysis service rejected the photograph.";

    try {
      const payload = await response.json() as { detail?: string };
      message = payload.detail ?? message;
    } catch {
      // Keep the safe fallback when the server response is not JSON.
    }

    throw new Error(message);
  }

  return response.json() as Promise<AnalysisResult>;
}

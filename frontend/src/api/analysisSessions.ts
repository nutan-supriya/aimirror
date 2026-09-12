const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

export interface QualityMetrics {
  brightness: number;
  sharpness: number;
  faceCoverage?: number;
  [key: string]: unknown;
}

export interface SkinToneResult {
  toneCategory?: string;
  undertone?: string;
  confidence?: number;
  sampleColor?: string;
  [key: string]: unknown;
}

export interface FaceGeometryResult {
  estimatedShape?: string;
  confidence?: number;
  [key: string]: unknown;
}

export interface VisibleSkinResult {
  overallConfidence?: number;
  concerns?: unknown[];
  [key: string]: unknown;
}

export interface RecommendationsResult {
  items?: string[];
  [key: string]: unknown;
}

export interface AnalysisSessionCreatePayload {
  customer_id: string;
  captured_at: string;
  status?: string;
  photo_quality: QualityMetrics;
  skin_tone: SkinToneResult;
  face_geometry: FaceGeometryResult;
  visible_skin: VisibleSkinResult;
  recommendations: RecommendationsResult;
  algorithm_versions: {
    skin_tone: string;
    face_geometry: string;
    visible_skin: string;
    recommendations: string;
  };
  raw_photo_retained?: boolean;
}

// Activated full interface for the History component
export interface AnalysisSessionResponse {
  id: string;
  customer_id: string;
  captured_at: string;
  status: string;
  photo_quality: QualityMetrics;
  skin_tone: SkinToneResult;
  face_geometry: FaceGeometryResult;
  visible_skin: VisibleSkinResult;
  recommendations: RecommendationsResult;
  algorithm_versions: Record<string, string>;
  raw_photo_retained: boolean;
  created_at: string;
}

export async function createAnalysisSession(
  payload: AnalysisSessionCreatePayload
): Promise<AnalysisSessionResponse> {
  const response = await fetch(`${API_BASE_URL}/analysis-sessions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || "Failed to persist analysis session to database.");
  }

  return response.json();
}

export async function getCustomerSessions(
  customerId: string
): Promise<AnalysisSessionResponse[]> {
  const response = await fetch(`${API_BASE_URL}/analysis-sessions?customer_id=${customerId}`);
  
  if (!response.ok) {
    throw new Error("Failed to fetch customer analysis history.");
  }
  
  return response.json();
}
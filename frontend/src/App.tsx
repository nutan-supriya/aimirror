import { useState } from "react";
import "./App.css";
import type { CustomerResponse } from "./api/customers";
import {saveAnalysisSession,type AnalysisSessionResponse,} from "./api/analysis";
import { CustomerProfileForm } from "./components/CustomerProfileForm";
import Camera from "./components/Camera";
import type { CameraCapture } from "./components/Camera";
import MakeupOverlay from "./components/MakeupOverlay";
import BlushOverlay from "./components/BlushOverlay";
import FaceLandmarker from "./components/FaceLandmarker";
import FaceLandmarkOverlay from "./components/FaceLandmarkOverlay";
import { analyzeSkin, type SkinAnalysisResult } from "./ai/skinAnalysis";
import { analyzeFaceGeometry } from "./ai/faceGeometryAnalysis";
import { analyzeVisibleSkin } from "./ai/skinConcernAnalysis";
import {createBeautyRecommendations,type RecommendationResult,} from "./api/recommendationEngine";
import type { FaceGeometryResult } from "./ai/faceGeometryAnalysis";
import type { VisibleSkinAnalysisResult } from "./ai/skinConcernAnalysis";
import { AnalysisHistory } from "./components/AnalysisHistory";

export function App() {
  const [currentCustomer, setCurrentCustomer] = useState<CustomerResponse | null>(null);

  const [savedSession, setSavedSession] = useState<AnalysisSessionResponse | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [landmarks, setLandmarks] = useState<CameraCapture["landmarks"] | null>(null);
  const [makeupEnabled, setMakeupEnabled] = useState(false);
  
  // New state to control when the camera UI should be hidden
  const [isCameraVisible, setIsCameraVisible] = useState(true);

  const [skinAnalysis, setSkinAnalysis] = useState<SkinAnalysisResult | null>(null);
  const [faceGeometry, setFaceGeometry] = useState<FaceGeometryResult | null>(null);
  const [visibleSkin, setVisibleSkin] = useState<VisibleSkinAnalysisResult | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationResult | null>(null);

  const handleProfileCreated = (customer: CustomerResponse) => {
    setCurrentCustomer(customer);
    setIsCameraVisible(true); // Ensure camera is visible for new customers
  };

  const handleCaptureConfirmed = async (captureData: CameraCapture | null) => {
    if (!captureData) {
      setSkinAnalysis(null);
      setFaceGeometry(null);
      setVisibleSkin(null);
      setRecommendations(null);
      return;
    }

    // Hide the Camera UI to transition to the results dashboard
    setIsCameraVisible(false);

    let skinResult: SkinAnalysisResult;
    let geometryResult: FaceGeometryResult;
    let visibleSkinResult: VisibleSkinAnalysisResult;
    let recommendationResult: RecommendationResult;

    try {
      [skinResult, geometryResult, visibleSkinResult] = await Promise.all([
        analyzeSkin(captureData),
        Promise.resolve(analyzeFaceGeometry(captureData)),
        analyzeVisibleSkin(captureData),
      ]);
      setSkinAnalysis(skinResult);
      setFaceGeometry(geometryResult);
      setVisibleSkin(visibleSkinResult);
      
      recommendationResult = await createBeautyRecommendations({
        skin: skinResult,
        face: geometryResult,
        visibleSkin: visibleSkinResult,
      });
      setRecommendations(recommendationResult);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "Local analysis failed.");
      return;
    }

    if (currentCustomer) {
      setIsSaving(true);
      setSaveError(null);

      try {
        const saved = await saveAnalysisSession({
          customer_id: currentCustomer.id,
          captured_at: new Date().toISOString(),
          status: "completed",
          photo_quality: {
            brightness: captureData.quality?.brightness ?? 0,
            sharpness: captureData.quality?.sharpness ?? 0,
            faceCoverage: captureData.quality?.faceCoverage ?? 0,
          },
          skin_tone: {
            toneCategory: skinResult.toneCategory,
            undertone: skinResult.undertone,
            confidence: skinResult.confidence,
            sampleColor: skinResult.hexColor,
          },
          face_geometry: {
            estimatedShape: geometryResult.estimatedShape,
            confidence: geometryResult.confidence,
          },
          visible_skin: {
            overallConfidence: visibleSkinResult.overallConfidence,
            concerns: visibleSkinResult.concerns,
          },
          recommendations: {
            items: recommendationResult.recommendations.map((item) => item.title),
          },
          algorithm_versions: {
            skin_tone: "heuristic-v1",
            face_geometry: "heuristic-v1",
            visible_skin: "heuristic-v1",
            recommendations: "rules-v1",
          },
          raw_photo_retained: false,
        });

        setSavedSession(saved);
      } catch (err: unknown) {
        console.warn("Backend session persistence failed:", err);
        setSaveError(
          err instanceof Error ? err.message : "Could not synchronize session with salon server."
        );
      } finally {
        setIsSaving(false);
      }
    }
  };

  if (!currentCustomer) {
    return (
      <div className="app-container">
        <CustomerProfileForm onProfileCreated={handleProfileCreated} />
      </div>
    );
  }

  return (
    <div className="app-container">
      <header className="session-header">
        <div>
          <h2>Client: {currentCustomer.name}</h2>
          <small>Phone: {currentCustomer.phone} | Consent: Granted</small>
        </div>
        {savedSession && (
          <div className="saved-badge">
            ✓ Session Saved (ID: {savedSession.id.slice(0, 8)}...)
          </div>
        )}
      </header>

      {saveError && (
        <div className="warning-banner">
          Local analysis ready. Server sync notice: {saveError}
        </div>
      )}

      {/* Conditionally render the camera based on isCameraVisible */}
      {isCameraVisible && (
        <>
          <div className="camera-controls">
            <label>
              <input
                type="checkbox"
                checked={makeupEnabled}
                onChange={(event) => setMakeupEnabled(event.target.checked)}
              />
              Enable makeup preview
            </label>
          </div>

          <div className="camera-wrapper">
            <Camera
              onVideoReady={setVideo}
              landmarks={landmarks}
              onCaptureConfirmed={handleCaptureConfirmed}
            />
            <FaceLandmarker video={video} onLandmarksDetected={setLandmarks} />
            
            <div className="overlay-stack">
              {landmarks && <FaceLandmarkOverlay landmarks={landmarks} video={video} />}
              {landmarks && makeupEnabled && <BlushOverlay landmarks={landmarks} video={video} />}
              {landmarks && makeupEnabled && <MakeupOverlay landmarks={landmarks} video={video} />}
            </div>
          </div>
        </>
      )}

      {/* Results Dashboard appears after processing begins */}
      {!isCameraVisible && (
        <div className="results-dashboard">
          {isSaving && <p className="status-badge pulse">Saving analysis session...</p>}
          
          <div className="metrics-grid">
            {skinAnalysis && (
              <div className="metric-card">
                <h4>Skin Tone</h4>
                <p>{skinAnalysis.toneCategory} <span>({skinAnalysis.undertone})</span></p>
              </div>
            )}
            {faceGeometry && (
              <div className="metric-card">
                <h4>Face Shape</h4>
                <p>{faceGeometry.estimatedShape}</p>
              </div>
            )}
            {visibleSkin && (
              <div className="metric-card">
                <h4>Analysis Confidence</h4>
                <p>{visibleSkin.overallConfidence}%</p>
              </div>
            )}
          </div>

          {recommendations && (
            <div className="recommendations-panel">
              <h3>Beauty Recommendations</h3>
              <ul>
                {recommendations.recommendations.map((recommendation) => (
                  <li key={recommendation.id}>{recommendation.title}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {currentCustomer && (
        <AnalysisHistory customerId={currentCustomer.id} />
      )}
    </div>
  );
}

export default App;
import { useCallback, useState } from "react";

import "./App.css";

import Camera, { type CameraCapture } from "./components/Camera";
import FaceLandmarker from "./components/FaceLandmarker";
import {analyzeSkin,type SkinAnalysisResult,} from "./api/skinAnalysis";
import {analyzeVisibleSkin, type VisibleSkinAnalysisResult,} from "./api/skinConcernAnalysis";
import {analyzeFaceGeometry,type FaceGeometryResult,} from "./api/faceGeometryAnalysis";
import {createBeautyRecommendations,type RecommendationResult,} from "./api/recommendationEngine";

interface FaceLandmark {
  x: number;
  y: number;
  z: number;
}

type TrackingStatus =
  | "idle"
  | "loading"
  | "ready"
  | "tracking"
  | "no-face"
  | "error";

const trackingMessages: Record<TrackingStatus, string> = {
  idle: "Start the camera to begin",
  loading: "Loading AI face model…",
  ready: "AI model ready",
  tracking: "Face detected — makeup is tracking",
  "no-face": "No face detected — look toward the camera",
  error: "Face tracking could not start",
};

function App() {
  const [skinAnalysis, setSkinAnalysis] = useState<SkinAnalysisResult | null>(null);
  const [faceGeometry, setFaceGeometry] = useState<FaceGeometryResult | null>(null);
  const [visibleSkinAnalysis, setVisibleSkinAnalysis] = useState<VisibleSkinAnalysisResult | null>(null);
  const [recommendationResult, setRecommendationResult] = useState<RecommendationResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [makeupEnabled,setMakeupEnabled,] = useState(false);
  
  const [videoElement, setVideoElement] =
    useState<HTMLVideoElement | null>(null);

  const [landmarks, setLandmarks] =
    useState<FaceLandmark[] | null>(null);

  const [lipstickColor, setLipstickColor] =
    useState("rgba(220, 40, 80, 0.75)");

  const [blushColor, setBlushColor] =
    useState("#ef6f8f");

  const [blushIntensity, setBlushIntensity] =
    useState(0.45);

  const [trackingStatus, setTrackingStatus] =
    useState<TrackingStatus>("idle");

  const [trackingError, setTrackingError] =
    useState<string | null>(null);

  const [confirmedCapture, setConfirmedCapture] =
    useState<CameraCapture | null>(null);

  const handleVideoReady = useCallback((video: HTMLVideoElement | null) => {
    setVideoElement(video);

    if (!video) {
      setLandmarks(null);
      setTrackingStatus("idle");
      setTrackingError(null);
    }
  }, []);

  const handleLandmarksDetected = useCallback(
    (detectedLandmarks: FaceLandmark[] | null) => {
      setLandmarks(detectedLandmarks);
    },
    []
  );

  const handleStatusChange = useCallback((status: TrackingStatus) => {
    setTrackingStatus(status);
  }, []);

  const handleTrackingError = useCallback((message: string | null) => {
    setTrackingError(message);
  }, []);

  const handleCaptureConfirmed =
  useCallback(
    async (
      capture: CameraCapture | null
    ) => {
      setConfirmedCapture(capture);

      setSkinAnalysis(null);
      setFaceGeometry(null);
      setVisibleSkinAnalysis(null);
      setRecommendationResult(null);
      setAnalysisError(null);

      if (!capture) {
        setIsAnalyzing(false);
        return;
      }

      setIsAnalyzing(true);

      try {
        const geometryResult =
          analyzeFaceGeometry(capture);

        const [
          skinResult,
          concernResult,
        ] = await Promise.all([
          analyzeSkin(capture),
          analyzeVisibleSkin(capture),
        ]);

        const recommendations =
          createBeautyRecommendations({
            skin: skinResult,
            face: geometryResult,
            visibleSkin:
              concernResult,
          });

        setFaceGeometry(
          geometryResult
        );

        setSkinAnalysis(
          skinResult
        );

        setVisibleSkinAnalysis(
          concernResult
        );

        setRecommendationResult(
          recommendations
        );
      } catch (error) {
        console.error(
          "Analysis failed:",
          error
        );

        setAnalysisError(
          error instanceof Error
            ? error.message
            : "Analysis failed."
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    []
  );

  return (
    <main className="mirror-app">

      <header className="mirror-header">
        <div>
          <h1>AI Mirror</h1>
          <span>Beauty Intelligence</span>
        </div>
      </header>

      <section className="mirror-container">

        <div className="makeup-mode-control">
          <label>
            <input
              type="checkbox"
              checked={makeupEnabled}
              onChange={(event) =>
                setMakeupEnabled(
                  event.target.checked
                )
              }
            />

            Enable makeup preview
          </label>
        </div>

        <Camera
          onVideoReady={handleVideoReady}
          landmarks={landmarks}
          lipstickColor={lipstickColor}
          blushColor={blushColor}
          blushIntensity={blushIntensity}
          makeupEnabled={makeupEnabled}
          onCaptureConfirmed={handleCaptureConfirmed}         
        />

        <FaceLandmarker
          video={videoElement}
          onLandmarksDetected={handleLandmarksDetected}
          onStatusChange={handleStatusChange}
          onError={handleTrackingError}
        />

        <div className={`tracking-status tracking-status--${trackingStatus}`} role="status">
          {trackingMessages[trackingStatus]}
        </div>

        {trackingError && (
          <p className="tracking-error">
            The face model could not load. Check your connection or add the model at
            {" "}<code>public/models/face_landmarker.task</code>. {trackingError}
          </p>
        )}

      </section>

      {confirmedCapture && (
        <p className="capture-confirmation" role="status">
          Analysis photo saved in this session at {new Date(confirmedCapture.capturedAt).toLocaleTimeString()}.
        </p>
      )}

      {isAnalyzing && <p role="status">Analyzing your photo...</p>}

      {analysisError && <p role="alert">{analysisError}</p>}

      {skinAnalysis && (
        <section className="analysis-section">
          <h2>Skin Tone</h2>
          <p>Complexion: {skinAnalysis.toneCategory}</p>
          <p>Undertone: {skinAnalysis.undertone}</p>
          <p>Sample color: {skinAnalysis.hexColor}</p>
        </section>
      )}

      {faceGeometry && (
        <section className="analysis-section">
          <h2>Face Shape</h2>
          <p>Estimated shape: {faceGeometry.estimatedShape}</p>
          <ul>
            {faceGeometry.recommendations.map((recommendation) => (
              <li key={recommendation}>{recommendation}</li>
            ))}
          </ul>
        </section>
      )}

      {visibleSkinAnalysis && (
        <section className="analysis-section">
          <h2>Visible Skin</h2>
          <ul>
            {visibleSkinAnalysis.concerns.map((concern) => (
              <li key={concern.concern}>
                {concern.concern}: {concern.level} ({concern.observation})
              </li>
            ))}
          </ul>
        </section>
      )}

      {recommendationResult && (
        <section className="analysis-section">
          <h2>Recommendations</h2>
          <ul>
            {recommendationResult.recommendations.map((recommendation) => (
              <li key={recommendation.id}>
                <strong>{recommendation.title}</strong>: {recommendation.reason}
              </li>
            ))}
          </ul>
          <p>{recommendationResult.disclaimer}</p>
        </section>
      )}

      <section className="blush-panel">
        <h2>Choose Blush</h2>

        <div className="blush-colors">
          {["#ef6f8f", "#e88973", "#c85b78", "#d98c82", "#b95d61"].map(
            (color) => (
              <button
                key={color}
                className={`blush-color ${blushColor === color ? "selected" : ""}`}
                style={{ background: color }}
                onClick={() => setBlushColor(color)}
                aria-label={`Select blush ${color}`}
                aria-pressed={blushColor === color}
              />
            )
          )}
        </div>

        <label className="intensity-control">
          Blush intensity: {Math.round(blushIntensity * 100)}%
          <input
            type="range"
            min="0"
            max="0.8"
            step="0.05"
            value={blushIntensity}
            onChange={(event) => setBlushIntensity(Number(event.target.value))}
          />
        </label>
      </section>

      {/* LIPSTICK SELECTOR */}

      <section className="lipstick-panel">

        <h2>Choose Lip Color</h2>

        <div className="lipstick-colors">

          <button
            className="lipstick-color"
            style={{ background: "#C6284A" }}
            onClick={() =>
              setLipstickColor(
                "rgba(198, 40, 74, 0.75)"
              )
            }
            aria-label="Red"
          />

          <button
            className="lipstick-color"
            style={{ background: "#E91E63" }}
            onClick={() =>
              setLipstickColor(
                "rgba(233, 30, 99, 0.75)"
              )
            }
            aria-label="Pink"
          />

          <button
            className="lipstick-color"
            style={{ background: "#AD1457" }}
            onClick={() =>
              setLipstickColor(
                "rgba(173, 20, 87, 0.75)"
              )
            }
            aria-label="Dark Pink"
          />

          <button
            className="lipstick-color"
            style={{ background: "#8E244D" }}
            onClick={() =>
              setLipstickColor(
                "rgba(142, 36, 77, 0.75)"
              )
            }
            aria-label="Berry"
          />

          <button
            className="lipstick-color"
            style={{ background: "#7B1E3A" }}
            onClick={() =>
              setLipstickColor(
                "rgba(123, 30, 58, 0.75)"
              )
            }
            aria-label="Wine"
          />

          <button
            className="lipstick-color"
            style={{ background: "#9B4A3C" }}
            onClick={() =>
              setLipstickColor(
                "rgba(155, 74, 60, 0.75)"
              )
            }
            aria-label="Brown"
          />

          <button
            className="lipstick-color"
            style={{ background: "#C97B63" }}
            onClick={() =>
              setLipstickColor(
                "rgba(201, 123, 99, 0.75)"
              )
            }
            aria-label="Nude"
          />

        </div>

      </section>

    </main>
  );
}

export default App;

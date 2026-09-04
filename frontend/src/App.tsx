import { useCallback, useState } from "react";

import "./App.css";

import Camera, { type CameraCapture } from "./components/Camera";
import FaceLandmarker from "./components/FaceLandmarker";
import {
  analyzeFaceGeometry,
  type FaceGeometryResult,
} from "./api/faceGeometryAnalysis";

import {
  analyzeSkin,
  type SkinAnalysisResult,
} from "./api/skinAnalysis";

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
  
  const [skinAnalysis, setSkinAnalysis] =
  useState<SkinAnalysisResult | null>(null);

  const [faceGeometry, setFaceGeometry] =
    useState<FaceGeometryResult | null>(null);

  const [analysisError, setAnalysisError] =
    useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] =
  useState(false);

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

  const handleCaptureConfirmed = useCallback(
  async (capture: CameraCapture | null) => {
    setConfirmedCapture(capture);
    setSkinAnalysis(null);
    setFaceGeometry(null);
    setAnalysisError(null);

    if (!capture) {
      setIsAnalyzing(false);
      return;
    }

    setIsAnalyzing(true);

    try {
      const geometryResult =
        analyzeFaceGeometry(capture);

      setFaceGeometry(geometryResult);

      const skinResult =
        await analyzeSkin(capture);

      setSkinAnalysis(skinResult);
    } catch (error) {
      setAnalysisError(
        error instanceof Error
          ? error.message
          : "Face analysis failed."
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

        <Camera
          onVideoReady={handleVideoReady}
          landmarks={landmarks}
          lipstickColor={lipstickColor}
          blushColor={blushColor}
          blushIntensity={blushIntensity}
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

{/* *-------------------------------- * ----------------------------------------- */}

      {isAnalyzing && (
        <p
          className="analysis-status"
          role="status"
        >
          Analyzing skin and facial proportions…
        </p>
      )}

      {analysisError && (
        <p
          className="analysis-error"
          role="alert"
        >
          {analysisError}
        </p>
      )}

      {skinAnalysis && (
        <section className="skin-analysis-result">
          <h2>Skin Analysis</h2>

          <div className="skin-tone-summary">
            <span
              className="skin-color-swatch"
              style={{
                backgroundColor:
                  skinAnalysis.hexColor,
              }}
              aria-label={
                `Estimated skin color ` +
                skinAnalysis.hexColor
              }
            />

      <div>
        <strong>
          {skinAnalysis.retakeRecommended
            ? "Tone unavailable"
            : `${skinAnalysis.toneCategory} tone`}
        </strong>

        <p>
          {skinAnalysis.retakeRecommended
            ? "Retake in even frontal lighting"
            : `${skinAnalysis.undertone} undertone · ${skinAnalysis.confidence}% confidence`}
        </p>
      </div>
    </div>

    <div className="analysis-metrics">
      <span>
        Average RGB{" "}
        <strong>
          {skinAnalysis.averageRgb.r},{" "}
          {skinAnalysis.averageRgb.g},{" "}
          {skinAnalysis.averageRgb.b}
        </strong>
      </span>

      <span>
        Brightness{" "}
        <strong>
          {skinAnalysis.brightness}%
        </strong>
      </span>

      <span>
        Pixels sampled{" "}
        <strong>
          {skinAnalysis.sampledPixelCount}
        </strong>
      </span>

      <span>
        Sample consistency{" "}
        <strong>
          {skinAnalysis.sampleConsistency}%
        </strong>
      </span>

      <span>
        Lighting reliability{" "}
        <strong>
          {skinAnalysis.lightingReliability}
        </strong>
      </span>
    </div>

    {skinAnalysis.retakeRecommended && (
      <p
        className="skin-retake-warning"
        role="alert"
      >
        Retake recommended: this tone estimate
        is not reliable enough for product
        matching.
      </p>
    )}

    {skinAnalysis.warnings.map(
      (warning) => (
        <p key={warning}>
          {warning}
        </p>
      )
    )}

    <small>
      Computer-vision estimate affected by
      lighting, camera white balance and makeup.
    </small>
  </section>
)}

{faceGeometry && (
  <section className="analysis-result">
    <h2>
      Face Shape &amp; Proportions
    </h2>

    <p className="face-shape-name">
      <strong>
        {faceGeometry.estimatedShape} face
      </strong>

      {" · "}
      {faceGeometry.confidence}% confidence
    </p>

    <div className="analysis-metrics">
      <span>
        Length ÷ width{" "}
        <strong>
          {faceGeometry.faceLengthToWidth}
        </strong>
      </span>

      <span>
        Forehead ÷ cheekbone{" "}
        <strong>
          {faceGeometry.foreheadToCheekbone}
        </strong>
      </span>

      <span>
        Jaw ÷ cheekbone{" "}
        <strong>
          {faceGeometry.jawToCheekbone}
        </strong>
      </span>

      <span>
        Symmetry balance{" "}
        <strong>
          {faceGeometry.symmetryBalance}%
        </strong>
      </span>

      <span>
        Pose quality{" "}
        <strong>
          {faceGeometry.poseQuality}
        </strong>
      </span>
    </div>

    {faceGeometry.recommendations.map(
      (recommendation) => (
        <p key={recommendation}>
          {recommendation}
        </p>
      )
    )}

    {faceGeometry.warnings.map(
      (warning) => (
        <p
          className="quality-warning"
          key={warning}
        >
          {warning}
        </p>
      )
    )}

    <small>
      Cosmetic landmark-geometry estimate.
      This is not an identity measurement or
      medical assessment.
    </small>
  </section>
)}

{/* *----------------------------------- * ----------------------------------------- */}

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

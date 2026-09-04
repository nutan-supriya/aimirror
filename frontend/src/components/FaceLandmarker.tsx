import { useEffect } from "react";

import { createFaceLandmarker } from "../api/faceLandmarker";

interface FaceLandmarkerProps {
  video: HTMLVideoElement | null;

  onLandmarksDetected?: (
    landmarks: Array<{
      x: number;
      y: number;
      z: number;
    }> | null
  ) => void;

  onStatusChange?: (
    status: "idle" | "loading" | "ready" | "tracking" | "no-face" | "error"
  ) => void;

  onError?: (message: string | null) => void;
}

function FaceLandmarker({
  video,
  onLandmarksDetected,
  onStatusChange,
  onError,
}: FaceLandmarkerProps) {
  useEffect(() => {
    if (!video) {
      onStatusChange?.("idle");
      onLandmarksDetected?.(null);

      return;
    }

    let cancelled = false;
    let animationFrameId: number | null = null;

    const initialize = async () => {
      try {
        onStatusChange?.("loading");
        onError?.(null);

        const landmarker =
          await createFaceLandmarker();

        if (cancelled) {
          return;
        }

        onStatusChange?.("ready");

        let lastVideoTime = -1;
        let lastFaceState: "tracking" | "no-face" | null = null;

        const detectFrame = () => {
          if (cancelled) {
            return;
          }

          if (
            video.readyState >= 2 &&
            video.currentTime !== lastVideoTime
          ) {
            const timestamp = performance.now();

            const result =
              landmarker.detectForVideo(
                video,
                timestamp
              );

            lastVideoTime = video.currentTime;

            if (
              result.faceLandmarks.length > 0
            ) {
              const detectedLandmarks =
                result.faceLandmarks[0];

              onLandmarksDetected?.(detectedLandmarks);

              if (lastFaceState !== "tracking") {
                onStatusChange?.("tracking");
                lastFaceState = "tracking";
              }
            } else {
              onLandmarksDetected?.(null);

              if (lastFaceState !== "no-face") {
                onStatusChange?.("no-face");
                lastFaceState = "no-face";
              }
            }
          }

          animationFrameId = requestAnimationFrame(detectFrame);
        };

        detectFrame();

      } catch (error) {
        if (cancelled) {
          return;
        }

        const message = error instanceof Error
          ? error.message
          : "Unable to initialize face tracking.";

        console.error("FaceLandmarker initialization failed:", error);
        onLandmarksDetected?.(null);
        onStatusChange?.("error");
        onError?.(message);
      }
    };

    initialize();

    return () => {
      cancelled = true;

      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }

      onLandmarksDetected?.(null);
    };

  }, [video, onError, onLandmarksDetected, onStatusChange]);

  return null;
}

export default FaceLandmarker;

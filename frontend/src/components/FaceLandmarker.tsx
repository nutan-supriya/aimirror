import { useEffect } from "react";

import { createFaceLandmarker } from "../ai/faceLandmarker";

interface FaceLandmarkerProps {
  video: HTMLVideoElement | null;

  onLandmarksDetected?: (
    landmarks: Array<{
      x: number;
      y: number;
      z: number;
    }>
  ) => void;
}

function FaceLandmarker({
  video,
  onLandmarksDetected,
}: FaceLandmarkerProps) {
  useEffect(() => {
    if (!video) {
      console.log("FaceLandmarker: waiting for video...");
      return;
    }

    let cancelled = false;
    let hasLoggedLandmarks = false;

    const initialize = async () => {
      try {
        console.log("FaceLandmarker: initializing...");

        const landmarker = await createFaceLandmarker();

        if (cancelled) {
          return;
        }

        console.log("FaceLandmarker: ready!");

        let lastVideoTime = -1;

        const detectFrame = () => {
          if (cancelled) {
            return;
          }

          if (
            video.readyState >= 2 &&
            video.currentTime !== lastVideoTime
          ) {
            const timestamp = performance.now();

            const result = landmarker.detectForVideo(
              video,
              timestamp
            );

            lastVideoTime = video.currentTime;

            if (result.faceLandmarks.length > 0) {
              const landmarks = result.faceLandmarks[0];

              onLandmarksDetected?.(landmarks);

              if (!hasLoggedLandmarks) {
                console.log(
                  "Face landmarks detected:",
                  landmarks.length
                );

                hasLoggedLandmarks = true;
              }
            }
          }

          requestAnimationFrame(detectFrame);
        };

        detectFrame();
      } catch (error) {
        console.error(
          "FaceLandmarker initialization failed:",
          error
        );
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [video, onLandmarksDetected]);

  return null;
}

export default FaceLandmarker;
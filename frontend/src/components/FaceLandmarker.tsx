import { useEffect } from "react";

import { createFaceLandmarker } from "../ai/faceLandmarker";

interface FaceLandmarkerProps {
  video: HTMLVideoElement | null;
}

function FaceLandmarker({ video }: FaceLandmarkerProps) {
  useEffect(() => {
    if (!video) {
      console.log("FaceLandmarker: waiting for video...");
      return;
    }

    let cancelled = false;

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

                console.log(
                    "FACE LANDMARKS DETECTED:",
                    landmarks.length
                );

                console.log(
                    "FIRST 5 LANDMARKS:",
                    landmarks.slice(0, 5)
                );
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
  }, [video]);

  return null;
}

export default FaceLandmarker;

import { useEffect } from "react";

import { createFaceDetector } from "../api/faceDetector";

interface FaceDetectorProps {
  video: HTMLVideoElement | null;
}

function FaceDetector({ video }: FaceDetectorProps) {
  useEffect(() => {
    if (!video) {
      console.log("FaceDetector: waiting for video...");
      return;
    }

    let cancelled = false;

    const initialize = async () => {
      try {
        console.log("FaceDetector: initializing...");

        const detector = await createFaceDetector();

        if (cancelled) {
          return;
        }

        console.log("FaceDetector: ready!");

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

            const result = detector.detectForVideo(
              video,
              timestamp
            );

            lastVideoTime = video.currentTime;

            if (result.detections.length > 0) {
              console.log(
                "FACE DETECTED:",
                result.detections
              );
            }
          }

          requestAnimationFrame(detectFrame);
        };

        detectFrame();
      } catch (error) {
        console.error(
          "FaceDetector initialization failed:",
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

export default FaceDetector;
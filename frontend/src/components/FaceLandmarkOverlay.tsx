import { useEffect, useRef } from "react";

interface FaceLandmark {
  x: number;
  y: number;
  z: number;
}

interface FaceLandmarkOverlayProps {
  video: HTMLVideoElement | null;
  landmarks: FaceLandmark[] | null;
}

let hasLoggedLandmarkGeometry = false;

function FaceLandmarkOverlay({
  video,
  landmarks,
}: FaceLandmarkOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas || !video || !landmarks) {
      return;
    }

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      return;
    }

    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;

    if (!videoWidth || !videoHeight) {
      return;
    }

    /*
     * ---------------------------------------------------------
     * 1. Get the actual displayed size of the camera frame
     * ---------------------------------------------------------
     */

    const videoRect = video.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();

    const displayWidth = videoRect.width;
    const displayHeight = videoRect.height;

    if (!displayWidth || !displayHeight) {
      return;
    }

    /*
     * ---------------------------------------------------------
     * 2. Canvas internal resolution
     *
     * We use the displayed canvas size so that the drawing
     * coordinates correspond directly to the visible overlay.
     * ---------------------------------------------------------
     */

    const pixelRatio = window.devicePixelRatio || 1;

    canvas.width = Math.round(
      displayWidth * pixelRatio
    );

    canvas.height = Math.round(
      displayHeight * pixelRatio
    );

    ctx.setTransform(
      pixelRatio,
      0,
      0,
      pixelRatio,
      0,
      0
    );

    ctx.clearRect(
      0,
      0,
      displayWidth,
      displayHeight
    );

    /*
     * ---------------------------------------------------------
     * 3. Calculate object-fit: cover geometry
     * ---------------------------------------------------------
     *
     * The camera is:
     *
     * 1280 × 720
     *
     * The displayed camera is approximately:
     *
     * 900 × 506
     *
     * If the aspect ratios differ, object-fit: cover crops
     * part of the original video.
     *
     * We calculate that crop here.
     */

    const videoAspect =
      videoWidth / videoHeight;

    const displayAspect =
      displayWidth / displayHeight;

    let renderedWidth: number;
    let renderedHeight: number;

    let cropX = 0;
    let cropY = 0;

    if (displayAspect > videoAspect) {
      /*
       * Display is wider than the source.
       * Video is scaled to display width.
       */

      renderedWidth = displayWidth;

      renderedHeight =
        displayWidth / videoAspect;

      cropY =
        (renderedHeight - displayHeight) / 2;
    } else {
      /*
       * Display is taller/narrower than source.
       * Video is scaled to display height.
       */

      renderedHeight = displayHeight;

      renderedWidth =
        displayHeight * videoAspect;

      cropX =
        (renderedWidth - displayWidth) / 2;
    }

    /*
     * ---------------------------------------------------------
     * 4. Draw every MediaPipe landmark
     * ---------------------------------------------------------
     */

    for (const landmark of landmarks) {
      /*
       * MediaPipe normalized coordinates.
       *
       * x:
       * 0 -> left side of source image
       * 1 -> right side of source image
       *
       * y:
       * 0 -> top
       * 1 -> bottom
       */

      let x =
        landmark.x * renderedWidth;

      let y =
        landmark.y * renderedHeight;

      /*
       * Apply object-fit: cover crop.
       */

      x -= cropX;
      y -= cropY;

      /*
       * -------------------------------------------------------
       * 5. Mirror horizontally
       * -------------------------------------------------------
       *
       * The camera video uses:
       *
       * transform: scaleX(-1)
       *
       * Therefore the landmark must also be mirrored.
       */

      x = displayWidth - x;

      /*
       * -------------------------------------------------------
       * 6. Canvas/video positional difference
       * -------------------------------------------------------
       *
       * Normally these should both be 0.
       *
       * This makes the code robust if they differ slightly.
       */

      x += videoRect.left - canvasRect.left;
      y += videoRect.top - canvasRect.top;

      /*
       * -------------------------------------------------------
       * 7. Draw landmark
       * -------------------------------------------------------
       */

      ctx.beginPath();

      ctx.arc(
        x,
        y,
        2,
        0,
        Math.PI * 2
      );

      ctx.fillStyle = "white";

      ctx.fill();
    }

    /*
     * ---------------------------------------------------------
     * Debug information
     * ---------------------------------------------------------
     */

    if (import.meta.env.DEV && !hasLoggedLandmarkGeometry) {
      hasLoggedLandmarkGeometry = true;

      console.log(
        "=== FINAL LANDMARK GEOMETRY ==="
      );

      console.log("Video intrinsic:", {
        width: videoWidth,
        height: videoHeight,
      });

      console.log("Video displayed:", {
        width: displayWidth,
        height: displayHeight,
      });

      console.log("Canvas displayed:", {
        width: canvasRect.width,
        height: canvasRect.height,
      });

      console.log("Video rect:", {
        left: videoRect.left,
        top: videoRect.top,
        width: videoRect.width,
        height: videoRect.height,
      });

      console.log("Canvas rect:", {
        left: canvasRect.left,
        top: canvasRect.top,
        width: canvasRect.width,
        height: canvasRect.height,
      });

      console.log("Object-fit geometry:", {
        renderedWidth,
        renderedHeight,
        cropX,
        cropY,
      });
    }
  }, [video, landmarks]);

  return (
    <canvas
      ref={canvasRef}
      className="face-landmark-overlay"
    />
  );
}

export default FaceLandmarkOverlay;

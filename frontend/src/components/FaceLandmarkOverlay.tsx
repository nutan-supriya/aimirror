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
     * Canvas uses the same intrinsic resolution as the video.
     */
    canvas.width = videoWidth;
    canvas.height = videoHeight;

    /*
     * Clear previous frame.
     */
    ctx.clearRect(0, 0, videoWidth, videoHeight);

    /*
     * IMPORTANT:
     *
     * The video itself is mirrored using:
     *
     * transform: scaleX(-1)
     *
     * Therefore the canvas must also be mirrored.
     */
    ctx.save();

    ctx.translate(videoWidth, 0);
    ctx.scale(-1, 1);

    /*
     * Draw landmarks.
     */
    for (const landmark of landmarks) {
      const x = landmark.x * videoWidth;
      const y = landmark.y * videoHeight;

      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);

      ctx.fill();
    }

    ctx.restore();
  }, [video, landmarks]);

  return (
    <canvas
      ref={canvasRef}
      className="face-landmark-overlay"
    />
  );
}

export default FaceLandmarkOverlay;
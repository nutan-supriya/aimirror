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
    if (!canvas || !video || !landmarks) return;

    const ctx = canvas.getContext("2d");
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    const videoRect = video.getBoundingClientRect();
    
    if (!ctx || !videoWidth || !videoHeight || !videoRect.width || !videoRect.height) return;

    const pixelRatio = window.devicePixelRatio || 1;

    canvas.width = Math.round(videoRect.width * pixelRatio);
    canvas.height = Math.round(videoRect.height * pixelRatio);

    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, videoRect.width, videoRect.height);

    const videoAspect = videoWidth / videoHeight;
    const displayAspect = videoRect.width / videoRect.height;

    let renderedWidth = videoRect.width;
    let renderedHeight = videoRect.height;

    if (displayAspect > videoAspect) {
      renderedHeight = videoRect.width / videoAspect;
    } else {
      renderedWidth = videoRect.height * videoAspect;
    }

    const cropX = (renderedWidth - videoRect.width) / 2;
    const cropY = (renderedHeight - videoRect.height) / 2;

    for (const landmark of landmarks) {
      // Direct coordinate calculation (CSS scaleX(-1) handles the mirror)
      const x = landmark.x * renderedWidth - cropX;
      const y = landmark.y * renderedHeight - cropY;

      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fillStyle = "white";
      ctx.fill();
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
import { useEffect, useRef } from "react";

interface FaceLandmark { x: number; y: number; z: number; }

interface MakeupOverlayProps {
  video: HTMLVideoElement | null;
  landmarks: FaceLandmark[] | null;
  lipstickColor?: string;
  lipstickIntensity?: number;
}

function MakeupOverlay({ video, landmarks, lipstickColor = "rgb(220, 40, 80)", lipstickIntensity = 75 }: MakeupOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !video || !landmarks) return;
    
    const context = canvas.getContext("2d");
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    const videoRect = video.getBoundingClientRect();
    
    if (!context || !videoWidth || !videoHeight || !videoRect.width || !videoRect.height) return;

    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(videoRect.width * pixelRatio);
    canvas.height = Math.round(videoRect.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, videoRect.width, videoRect.height);

    // Calculate actual drawn size matching CSS object-fit: cover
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

    const getPoint = (index: number) => {
      const landmark = landmarks[index];
      if (!landmark) return null;
      // Removed manual mirroring. CSS handles scaleX(-1).
      return {
        x: landmark.x * renderedWidth - cropX,
        y: landmark.y * renderedHeight - cropY,
      };
    };

    const lipIndices = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
    context.beginPath();
    lipIndices.forEach((index, pointIndex) => {
      const point = getPoint(index);
      if (!point) return;
      if (pointIndex === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    
    context.closePath();
    context.fillStyle = lipstickColor;
    context.globalAlpha = Math.max(0, Math.min(100, lipstickIntensity)) / 100;
    context.shadowColor = lipstickColor;
    context.shadowBlur = 1;
    context.fill();
  }, [video, landmarks, lipstickColor, lipstickIntensity]);

  return <canvas ref={canvasRef} className="makeup-overlay" />;
}

export default MakeupOverlay;
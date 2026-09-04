import { useEffect, useRef } from "react";

interface FaceLandmark { x: number; y: number; z: number; }

interface BlushOverlayProps {
  video: HTMLVideoElement | null;
  landmarks: FaceLandmark[] | null;
  blushColor?: string;
  blushIntensity?: number;
}

function BlushOverlay({ video, landmarks, blushColor = "rgba(238, 92, 113, 0.55)", blushIntensity = 50 }: BlushOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !video || !landmarks) return;
    const context = canvas.getContext("2d");
    const width = video.videoWidth;
    const height = video.videoHeight;
    const rect = video.getBoundingClientRect();
    if (!context || !width || !height || !rect.width || !rect.height) return;

    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, rect.width, rect.height);

    const scale = Math.max(rect.width / width, rect.height / height);
    const renderedWidth = width * scale;
    const renderedHeight = height * scale;
    const offsetX = (renderedWidth - rect.width) / 2;
    const offsetY = (renderedHeight - rect.height) / 2;
    const point = (index: number) => {
      const landmark = landmarks[index];
      if (!landmark) return null;
      return { x: rect.width - landmark.x * renderedWidth - offsetX, y: landmark.y * renderedHeight - offsetY };
    };

    [[234, 93, 132], [454, 323, 361]].forEach(([outer, center, lower]) => {
      const outerPoint = point(outer);
      const centerPoint = point(center);
      const lowerPoint = point(lower);
      if (!outerPoint || !centerPoint || !lowerPoint) return;
      const radius = Math.max(24, Math.abs(lowerPoint.y - outerPoint.y) * 1.8);
      const gradient = context.createRadialGradient(centerPoint.x, centerPoint.y, 0, centerPoint.x, centerPoint.y, radius);
      gradient.addColorStop(0, blushColor);
      gradient.addColorStop(1, "rgba(238, 92, 113, 0)");
      context.globalAlpha = Math.max(0, Math.min(100, blushIntensity)) / 100;
      context.fillStyle = gradient;
      context.beginPath();
      context.ellipse(centerPoint.x, centerPoint.y, radius, radius * 0.6, 0, 0, Math.PI * 2);
      context.fill();
    });
  }, [video, landmarks, blushColor, blushIntensity]);

  return <canvas ref={canvasRef} className="blush-overlay" />;
}

export default BlushOverlay;
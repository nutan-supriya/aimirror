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
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    const videoRect = video.getBoundingClientRect();
    
    if (!context || !videoWidth || !videoHeight || !videoRect.width || !videoRect.height) return;

    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(videoRect.width * pixelRatio);
    canvas.height = Math.round(videoRect.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, videoRect.width, videoRect.height);

    // Standardized object-fit: cover logic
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

    const point = (index: number) => {
      const landmark = landmarks[index];
      if (!landmark) return null;
      // Direct coordinate calculation (CSS scaleX(-1) handles the mirror)
      return { 
        x: landmark.x * renderedWidth - cropX, 
        y: landmark.y * renderedHeight - cropY 
      };
    };
    // 116 & 345 are the true centers (apples of the cheeks)
    // 234 & 454 are the extreme outer edges used to dynamically scale the brush size
    
    [[234, 116], [454, 345]].forEach(([outer, center]) => {
      const outerPoint = point(outer);
      const centerPoint = point(center);
      
      if (!outerPoint || !centerPoint) return;
      
      // Calculate a softer, responsive radius based on the width of the face
      const radius = Math.max(15, Math.abs(centerPoint.x - outerPoint.x) * 0.75);
      
      const gradient = context.createRadialGradient(
        centerPoint.x, centerPoint.y, 0, 
        centerPoint.x, centerPoint.y, radius
      );
      
      gradient.addColorStop(0, blushColor);
      gradient.addColorStop(1, "rgba(238, 92, 113, 0)"); // Fades cleanly to transparent
      
      context.globalAlpha = Math.max(0, Math.min(100, blushIntensity)) / 100;
      context.fillStyle = gradient;
      context.beginPath();
      
      // Draw a perfect circle instead of a stretched ellipse for a natural flush
      context.arc(centerPoint.x, centerPoint.y, radius, 0, Math.PI * 2);
      context.fill();
    });

  }, [video, landmarks, blushColor, blushIntensity]);

  return <canvas ref={canvasRef} className="blush-overlay" />;
}

export default BlushOverlay;
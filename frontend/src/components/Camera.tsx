import { useEffect, useRef, useState } from "react";

interface CameraProps {
  onVideoReady?: (video: HTMLVideoElement) => void;
}

function Camera({ onVideoReady }: CameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startCamera = async () => {
    try {
      setError(null);

      console.log("1. Requesting camera...");

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      console.log("2. Camera stream received:", stream);

      streamRef.current = stream;
      setIsCameraActive(true);
    } catch (err) {
      console.error("Camera error:", err);

      if (err instanceof DOMException) {
        setError(`Camera error: ${err.name}`);
      } else {
        setError("Unable to access the camera.");
      }
    }
  };

  useEffect(() => {
    if (!isCameraActive) {
      return;
    }

    const video = videoRef.current;
    const stream = streamRef.current;

    if (!video || !stream) {
      console.error("Video element or stream is missing.");
      return;
    }

    console.log("3. Attaching stream to video...");

    video.srcObject = stream;

    const startPlayback = async () => {
      try {
        await video.play();

        console.log(
          "4. Video playing:",
          video.videoWidth,
          "x",
          video.videoHeight
        );

        onVideoReady?.(video);
      } catch (err) {
        console.error("Video playback failed:", err);
        setError("Camera opened but video playback failed.");
      }
    };

    startPlayback();
  }, [isCameraActive, onVideoReady]);

  const stopCamera = () => {
    console.log("Stopping camera...");

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });

      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          track.stop();
        });
      }
    };
  }, []);

  return (
    <div className="camera-container">
      <div className="camera-frame">

        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`camera-video ${
            isCameraActive ? "visible" : "hidden"
          }`}
        />

        {!isCameraActive && (
          <div className="camera-placeholder">
            <div className="camera-icon">◉</div>

            <h2>Ready for your analysis?</h2>

            <p>
              Position your face inside the frame and start your
              personalized beauty analysis.
            </p>

            <button onClick={startCamera}>
              Start Camera
            </button>
          </div>
        )}

      </div>

      {error && (
        <div className="camera-error">
          {error}
        </div>
      )}

      {isCameraActive && (
        <button
          className="stop-camera-button"
          onClick={stopCamera}
        >
          Stop Camera
        </button>
      )}
    </div>
  );
}

export default Camera;
import { useEffect, useRef, useState } from "react";

// import BlushOverlay from "./BlushOverlay";
// import FaceLandmarkOverlay from "./FaceLandmarkOverlay";
// import MakeupOverlay from "./MakeupOverlay";

interface CameraProps {
  onVideoReady?: (video: HTMLVideoElement | null) => void;
landmarks?: FaceLandmark[] | null;

  // lipstickColor?: string;

  // blushColor?: string;

  // blushIntensity?: number;

  // makeupEnabled?: boolean;

  onCaptureConfirmed?: (capture: CameraCapture | null) => void;
}

export interface CaptureQuality {
  brightness: number;
  sharpness: number;
  faceCoverage: number;
  acceptable: boolean;
  messages: string[];
}

export interface CameraCapture {
  dataUrl: string;
  width: number;
  height: number;
  capturedAt: string;
  quality: CaptureQuality;
  landmarks: FaceLandmark[];
}

export interface FaceLandmark {
  x: number;
  y: number;
  z: number;
}
function Camera({
  onVideoReady,
  landmarks,
  // lipstickColor,
  // blushColor,
  // blushIntensity,
  // makeupEnabled = false,
  onCaptureConfirmed,
}: CameraProps) {
  const videoRef =
    useRef<HTMLVideoElement | null>(null);

  const streamRef =
    useRef<MediaStream | null>(null);

  const [isCameraActive, setIsCameraActive] =
    useState(false);

  const [activeVideo, setActiveVideo] =
    useState<HTMLVideoElement | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const [capture, setCapture] =
    useState<CameraCapture | null>(null);

  const [isCaptureConfirmed, setIsCaptureConfirmed] =
    useState(false);

  /*
   * ---------------------------------------------------------
   * START CAMERA
   * ---------------------------------------------------------
   */

  const startCamera = async () => {
    try {
      setError(null);

      console.log(
        "1. Requesting camera..."
      );

      const stream =
        await navigator.mediaDevices.getUserMedia(
          {
            video: {
              facingMode: "user",

              width: {
                ideal: 1280,
              },

              height: {
                ideal: 720,
              },
            },

            audio: false,
          }
        );

      console.log(
        "2. Camera stream received:",
        stream
      );

      streamRef.current = stream;

      setIsCameraActive(true);

    } catch (err) {
      console.error(
        "Camera error:",
        err
      );

      if (err instanceof DOMException) {
        setError(
          `Camera error: ${err.name}`
        );
      } else {
        setError(
          "Unable to access the camera."
        );
      }
    }
  };

  /*
   * ---------------------------------------------------------
   * ATTACH STREAM TO VIDEO
   * ---------------------------------------------------------
   */

  useEffect(() => {
    if (!isCameraActive) {
      return;
    }

    const video =
      videoRef.current;

    const stream =
      streamRef.current;

    if (!video || !stream) {
      console.error(
        "Video element or stream is missing."
      );

      return;
    }

    console.log(
      "3. Attaching stream to video..."
    );

    video.srcObject = stream;

    const startPlayback =
      async () => {
        try {
          await video.play();

          console.log(
            "4. Video playing:",
            video.videoWidth,
            "x",
            video.videoHeight
          );

          onVideoReady?.(video);
          setActiveVideo(video);

        } catch (err) {
          console.error(
            "Video playback failed:",
            err
          );

          setError(
            "Camera opened but video playback failed."
          );
        }
      };

    startPlayback();

  }, [
    isCameraActive,
    onVideoReady,
  ]);

  /*
   * ---------------------------------------------------------
   * STOP CAMERA
   * ---------------------------------------------------------
   */

  const stopCamera = () => {
    console.log(
      "Stopping camera..."
    );

    if (streamRef.current) {
      streamRef.current
        .getTracks()
        .forEach((track) => {
          track.stop();
        });

      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setActiveVideo(null);
    setCapture(null);
    setIsCaptureConfirmed(false);
    onCaptureConfirmed?.(null);
    onVideoReady?.(null);
    setIsCameraActive(false);
  };

  /*
   * ---------------------------------------------------------
   * CLEANUP
   * ---------------------------------------------------------
   */

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current
          .getTracks()
          .forEach((track) => {
            track.stop();
          });
      }
    };
  }, []);

// ... existing state variables ...

  const saveImageToServer = async (clientId: string, base64String: string) => {
    try {
      const response = await fetch("http://localhost:8000/api/save-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: clientId,
          imageData: base64String 
        })
      });
      const result = await response.json();
      console.log("Saved Image Path:", result.path);
    } catch (err) {
      console.error("Failed to save image to server:", err);
    }
  };
//----------------------------------------------------------
const capturePhoto = () => {
    const video = activeVideo;

    if (!video || !video.videoWidth || !video.videoHeight) {
      setError("The camera is not ready to capture a photo.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d", { willReadFrequently: true });

    if (!context) {
      setError("Photo capture is unavailable in this browser.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    

   const nextCapture: CameraCapture = {
      dataUrl: canvas.toDataURL("image/jpeg", 0.92),
      width: canvas.width,
      height: canvas.height,
      capturedAt: new Date().toISOString(),
      quality: evaluateCaptureQuality(context, canvas, landmarks ?? null),
      landmarks: landmarks
        ? landmarks.map(({ x, y, z }) => ({ x, y, z }))
        : [],
    };
   saveImageToServer("Client_Nutan", nextCapture.dataUrl);
   
    video.pause();
    setCapture(nextCapture);
    setError(null);

    // FORCED AUTO-FORWARD: Bypass the quality check and instantly submit the photo
    setIsCaptureConfirmed(true);
    onCaptureConfirmed?.(nextCapture);
  };


  const retakePhoto = async () => {
    setCapture(null);
    setIsCaptureConfirmed(false);
    onCaptureConfirmed?.(null);

    try {
      await activeVideo?.play();
    } catch {
      setError("Unable to resume the camera for a retake.");
    }
  };

  const confirmPhoto = () => {
    if (!capture || !capture.quality.acceptable) {
      return;
    }

    setIsCaptureConfirmed(true);
    onCaptureConfirmed?.(capture);
  };

  /*
   * ---------------------------------------------------------
   * UI
   * ---------------------------------------------------------
   */

  return (
    <div className="camera-container">

      <div className="camera-frame">

        {/* ===============================================
            CAMERA VIDEO
            =============================================== */}

        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`camera-video ${
            isCameraActive
              ? "visible"
              : "hidden"
          }`}
        />

        {capture && (
          <img
            className="capture-preview"
            src={capture.dataUrl}
            alt="Captured face preview"
          />
        )}
 
        {/* ===============================================
            FACE + MAKEUP OVERLAYS
            IMPORTANT:
            These are OUTSIDE the <video> element.
            =============================================== */}
{/*
        {isCameraActive && !capture && (
          <>
            <FaceLandmarkOverlay
              video={activeVideo}
              landmarks={landmarks ?? null}
            />

            {makeupEnabled && (
            <>
            <BlushOverlay
              video={activeVideo}
              landmarks={landmarks ?? null}
              blushColor={blushColor}
              blushIntensity={blushIntensity}
            />

            <MakeupOverlay
              video={activeVideo}
              landmarks={landmarks ?? null}
              lipstickColor={lipstickColor}
            />
            </>
            )}
          </>
        )} 
        */}



        {/* ===============================================
            CAMERA PLACEHOLDER
            =============================================== */}

        {!isCameraActive && (
          <div className="camera-placeholder">

            <div className="camera-icon">
              ◉
            </div>

            <h2>
              Ready for your analysis?
            </h2>

            <p>
              Position your face inside
              the frame and start your
              personalized beauty analysis.
            </p>

            <button
              onClick={startCamera}
            >
              Start Camera
            </button>

          </div>
        )}

      </div>

      {isCameraActive && !capture && (
        <button className="capture-button" onClick={capturePhoto}>
          Capture Photo
        </button>
      )}

      {capture && (
        <section className="capture-review" aria-live="polite">
          <div className={`quality-summary ${capture.quality.acceptable ? "quality-good" : "quality-warning"}`}>
            <strong>
              {capture.quality.acceptable ? "Photo quality passed" : "Please retake this photo"}
            </strong>
            <span>
              Brightness {capture.quality.brightness}% · Sharpness {capture.quality.sharpness}% · Face size {capture.quality.faceCoverage}%
            </span>
          </div>

          {capture.quality.messages.length > 0 && (
            <ul className="quality-messages">
              {capture.quality.messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}

          <div className="capture-actions">
            <button onClick={retakePhoto}>Retake</button>
            <button
              className="confirm-capture-button"
              onClick={confirmPhoto}
              disabled={!capture.quality.acceptable || isCaptureConfirmed}
            >
              {isCaptureConfirmed ? "Photo Confirmed" : "Use This Photo"}
            </button>
          </div>
        </section>
      )}

      {/* ===============================================
          ERROR MESSAGE
          =============================================== */}

      {error && (
        <div className="camera-error">
          {error}
        </div>
      )}

      {/* ===============================================
          STOP CAMERA
          =============================================== */}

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

function evaluateCaptureQuality(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  landmarks: FaceLandmark[] | null
): CaptureQuality {
  const sampleWidth = Math.min(320, canvas.width);
  const sampleHeight = Math.max(1, Math.round(sampleWidth * canvas.height / canvas.width));
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = sampleWidth;
  sampleCanvas.height = sampleHeight;

  const sampleContext = sampleCanvas.getContext("2d", { willReadFrequently: true });

  if (!sampleContext) {
    return {
      brightness: 0,
      sharpness: 0,
      faceCoverage: 0,
      acceptable: false,
      messages: ["Image-quality analysis is unavailable in this browser."],
    };
  }

  sampleContext.drawImage(context.canvas, 0, 0, sampleWidth, sampleHeight);
  const pixels = sampleContext.getImageData(0, 0, sampleWidth, sampleHeight).data;
  const gray = new Float32Array(sampleWidth * sampleHeight);
  let brightnessSum = 0;

  for (let pixel = 0, index = 0; pixel < pixels.length; pixel += 4, index += 1) {
    const luminance = pixels[pixel] * 0.299 + pixels[pixel + 1] * 0.587 + pixels[pixel + 2] * 0.114;
    gray[index] = luminance;
    brightnessSum += luminance;
  }

  const brightnessRaw = brightnessSum / gray.length;
  let laplacianSum = 0;
  let laplacianSquaredSum = 0;
  let laplacianCount = 0;

  for (let y = 1; y < sampleHeight - 1; y += 1) {
    for (let x = 1; x < sampleWidth - 1; x += 1) {
      const index = y * sampleWidth + x;
      const value =
        gray[index - sampleWidth] + gray[index - 1] - 4 * gray[index] +
        gray[index + 1] + gray[index + sampleWidth];

      laplacianSum += value;
      laplacianSquaredSum += value * value;
      laplacianCount += 1;
    }
  }

  const laplacianMean = laplacianSum / Math.max(1, laplacianCount);
  const sharpnessRaw = laplacianSquaredSum / Math.max(1, laplacianCount) - laplacianMean ** 2;
  const brightness = Math.round(brightnessRaw / 2.55);
  const sharpness = Math.min(100, Math.round(sharpnessRaw / 5));
  const messages: string[] = [];

  if (brightness < 25) messages.push("The lighting is too dark. Face a soft light source.");
  if (brightness > 88) messages.push("The image is overexposed. Move away from direct light.");
  if (sharpness < 18) messages.push("The photo appears blurry. Hold still and clean the camera lens.");

  let faceCoverage = 0;

  if (!landmarks?.length) {
    messages.push("No face was detected. Keep your full face visible.");
  } else {
    const xs = landmarks.map((point) => point.x);
    const ys = landmarks.map((point) => point.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const width = maxX - minX;
    const height = maxY - minY;
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    faceCoverage = Math.round(width * height * 100);

    if (faceCoverage < 12) messages.push("Move closer to the camera.");
    if (faceCoverage > 55) messages.push("Move slightly farther from the camera.");
    if (Math.abs(centerX - 0.5) > 0.13 || Math.abs(centerY - 0.5) > 0.16) {
      messages.push("Center your face inside the camera frame.");
    }
  }

  return {
    brightness,
    sharpness,
    faceCoverage,
    acceptable: messages.length === 0,
    messages,
  };
}

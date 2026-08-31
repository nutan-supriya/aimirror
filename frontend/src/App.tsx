import { useState } from "react";

import "./App.css";
import Camera from "./components/Camera";
import FaceDetector from "./components/FaceDetector";
import FaceLandmarker from "./components/FaceLandmarker";
import FaceLandmarkOverlay from "./components/FaceLandmarkOverlay";

function App() {
  const [videoElement, setVideoElement] =
    useState<HTMLVideoElement | null>(null);

  const [landmarks, setLandmarks] = useState<
    Array<{
      x: number;
      y: number;
      z: number;
    }> | null
  >(null);

  return (
    <main className="mirror-app">
      <header className="mirror-header">
        <div>
          <h1>AI Mirror</h1>
          <span>Beauty Intelligence</span>
        </div>
      </header>

      <section className="mirror-container">
        <Camera onVideoReady={setVideoElement} />

        <FaceDetector video={videoElement} />

        <FaceLandmarker
          video={videoElement}
          onLandmarksDetected={setLandmarks}
        />

        <FaceLandmarkOverlay
          video={videoElement}
          landmarks={landmarks}
        />
      </section>
    </main>
  );
}

export default App;
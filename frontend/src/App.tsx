import { useState } from "react";

import "./App.css";
import Camera from "./components/Camera";
import FaceDetector from "./components/FaceDetector";

function App() {
  const [videoElement, setVideoElement] =
    useState<HTMLVideoElement | null>(null);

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
      </section>
    </main>
  );
}

export default App;
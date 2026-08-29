import {
  FaceDetector,
  FilesetResolver,
} from "@mediapipe/tasks-vision";

const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";

const MODEL_URL = "/models/face_detector.tflite";

let faceDetector: FaceDetector | null = null;

export async function createFaceDetector() {
  if (faceDetector) {
    return faceDetector;
  }

  console.log("Loading MediaPipe...");

  const vision = await FilesetResolver.forVisionTasks(WASM_URL);

  faceDetector = await FaceDetector.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: MODEL_URL,
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    minDetectionConfidence: 0.5,
  });

  console.log("MediaPipe FaceDetector initialized");

  return faceDetector;
}
import {
  FaceLandmarker,
  FilesetResolver,
} from "@mediapipe/tasks-vision";

const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";

const MODEL_URL = "/models/face_landmarker.task";

let faceLandmarker: FaceLandmarker | null = null;

export async function createFaceLandmarker() {
  if (faceLandmarker) {
    return faceLandmarker;
  }

  console.log("Loading Face Landmarker...");

  const vision = await FilesetResolver.forVisionTasks(WASM_URL);

  faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: MODEL_URL,
      delegate: "GPU",
    },

    runningMode: "VIDEO",

    numFaces: 1,

    minFaceDetectionConfidence: 0.5,

    minFacePresenceConfidence: 0.5,

    minTrackingConfidence: 0.5,

    outputFaceBlendshapes: true,

    outputFacialTransformationMatrixes: true,
  });

  console.log("Face Landmarker initialized");

  return faceLandmarker;
}
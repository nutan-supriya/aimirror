import {
  FaceLandmarker,
  FilesetResolver,
} from "@mediapipe/tasks-vision";

let faceLandmarker:
  | FaceLandmarker
  | null = null;

const MEDIAPIPE_VERSION = "1.0.1";
const LOCAL_MODEL_PATH = "/models/face_landmarker.task";
const OFFICIAL_MODEL_PATH =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

async function modelExists(path: string) {
  try {
    const response = await fetch(path, { method: "HEAD" });
    return response.ok;
  } catch {
    return false;
  }
}

export async function createFaceLandmarker() {
  if (faceLandmarker) {
    return faceLandmarker;
  }

  console.log(
    "Loading Face Landmarker..."
  );

  const vision =
    await FilesetResolver.forVisionTasks(
      `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`
    );

  const modelAssetPath = await modelExists(LOCAL_MODEL_PATH)
    ? LOCAL_MODEL_PATH
    : OFFICIAL_MODEL_PATH;

  faceLandmarker =
    await FaceLandmarker.createFromOptions(
      vision,
      {
        baseOptions: {
          modelAssetPath:
            modelAssetPath,
        },

        runningMode: "VIDEO",

        numFaces: 1,

        outputFaceBlendshapes: true,

        outputFacialTransformationMatrixes:
          true,
      }
    );

  console.log(
    "Face Landmarker initialized"
  );

  return faceLandmarker;
}

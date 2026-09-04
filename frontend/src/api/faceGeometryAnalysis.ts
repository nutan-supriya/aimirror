import type {
  CameraCapture,
} from "../components/Camera";

type Landmark =
  CameraCapture["landmarks"][number];

export interface FaceGeometryResult {
  estimatedShape:
    | "oval"
    | "round"
    | "square"
    | "heart"
    | "oblong";

  confidence: number;

  faceLengthToWidth: number;

  foreheadToCheekbone: number;

  jawToCheekbone: number;

  symmetryBalance: number;

  poseQuality:
    | "good"
    | "adjust-pose";

  recommendations: string[];

  warnings: string[];

  method:
    "landmark-geometry-heuristic";
}

export function analyzeFaceGeometry(
  capture: CameraCapture
): FaceGeometryResult {
  const landmarks =
    capture.landmarks;

  /*
   * MediaPipe face geometry uses landmark
   * indexes up to 454 in this analysis.
   */

  if (landmarks.length < 455) {
    throw new Error(
      "Face-shape analysis requires a complete landmark capture."
    );
  }

  /*
   * Convert normalized MediaPipe coordinates
   * into pixel distances.
   *
   * This is important because the camera image
   * normally uses a rectangular aspect ratio
   * such as 1280 × 720.
   */

  const measure = (
    first: Landmark,
    second: Landmark
  ) =>
    pixelDistance(
      first,
      second,
      capture.width,
      capture.height
    );

  /*
   * Main facial dimensions.
   *
   * 10  → upper forehead
   * 152 → chin
   *
   * 127 / 356 → forehead width
   * 234 / 454 → cheekbone width
   * 172 / 397 → jaw width
   */

  const faceLength =
    measure(
      landmarks[10],
      landmarks[152]
    );

  const foreheadWidth =
    measure(
      landmarks[127],
      landmarks[356]
    );

  const cheekboneWidth =
    measure(
      landmarks[234],
      landmarks[454]
    );

  const jawWidth =
    measure(
      landmarks[172],
      landmarks[397]
    );

  if (
    Math.min(
      faceLength,
      foreheadWidth,
      cheekboneWidth,
      jawWidth
    ) <= 0
  ) {
    throw new Error(
      "Facial proportions could not be measured from this photograph."
    );
  }

  /*
   * Facial ratios.
   */

  const faceLengthToWidth =
    faceLength / cheekboneWidth;

  const foreheadToCheekbone =
    foreheadWidth / cheekboneWidth;

  const jawToCheekbone =
    jawWidth / cheekboneWidth;

  /*
   * Approximate horizontal symmetry.
   *
   * Landmark 1 represents the central
   * nose region.
   */

  const leftNoseDistance =
    measure(
      landmarks[1],
      landmarks[234]
    );

  const rightNoseDistance =
    measure(
      landmarks[1],
      landmarks[454]
    );

  const sideTotal =
    leftNoseDistance +
    rightNoseDistance;

  const symmetryBalance =
    sideTotal === 0
      ? 100
      : Math.round(
          100 *
            (
              1 -
              Math.abs(
                leftNoseDistance -
                  rightNoseDistance
              ) /
                sideTotal
            )
        );

  /*
   * Estimate head roll using eye landmarks.
   *
   * 33  → one outer eye corner
   * 263 → opposite outer eye corner
   */

  const eyeRoll =
    Math.abs(
      (
        Math.atan2(
          (
            landmarks[263].y -
            landmarks[33].y
          ) *
            capture.height,

          (
            landmarks[263].x -
            landmarks[33].x
          ) *
            capture.width
        ) *
        180
      ) /
        Math.PI
    );

  /*
   * A strongly rotated or off-centre face
   * produces less reliable proportions.
   */

  const poseQuality:
    FaceGeometryResult["poseQuality"] =
      eyeRoll <= 7 &&
      symmetryBalance >= 82
        ? "good"
        : "adjust-pose";

  const {
    shape,
    baseConfidence,
  } = classifyShape(
    faceLengthToWidth,
    foreheadToCheekbone,
    jawToCheekbone
  );

  /*
   * Reduce confidence when the head pose
   * is unsuitable for frontal analysis.
   */

  const confidence =
    Math.max(
      35,
      baseConfidence -
        (
          poseQuality === "good"
            ? 0
            : 18
        )
    );

  const warnings: string[] = [];

  if (
    poseQuality === "adjust-pose"
  ) {
    warnings.push(
      "Face the camera directly and keep your head level for a more reliable shape estimate."
    );
  }

  return {
    estimatedShape: shape,

    confidence,

    faceLengthToWidth:
      roundRatio(
        faceLengthToWidth
      ),

    foreheadToCheekbone:
      roundRatio(
        foreheadToCheekbone
      ),

    jawToCheekbone:
      roundRatio(
        jawToCheekbone
      ),

    symmetryBalance:
      Math.max(
        0,
        Math.min(
          100,
          symmetryBalance
        )
      ),

    poseQuality,

    recommendations:
      recommendationsFor(shape),

    warnings,

    method:
      "landmark-geometry-heuristic",
  };
}

/*
 * Estimate a salon-friendly face-shape
 * category using facial proportions.
 *
 * These are initial heuristic thresholds
 * and should later be calibrated using
 * consented test data.
 */

function classifyShape(
  lengthRatio: number,
  foreheadRatio: number,
  jawRatio: number
): {
  shape:
    FaceGeometryResult["estimatedShape"];

  baseConfidence: number;
} {
  /*
   * Oblong:
   * Face is noticeably longer than its
   * cheekbone width.
   */

  if (lengthRatio >= 1.55) {
    return {
      shape: "oblong",
      baseConfidence: 80,
    };
  }

  /*
   * Heart:
   * Forehead is noticeably wider than
   * the jaw.
   */

  if (
    foreheadRatio >=
    jawRatio * 1.1
  ) {
    return {
      shape: "heart",
      baseConfidence: 76,
    };
  }

  /*
   * Square:
   * Jaw and cheekbone widths are similar,
   * while facial length is relatively short.
   */

  if (
    jawRatio >= 0.9 &&
    lengthRatio <= 1.38
  ) {
    return {
      shape: "square",
      baseConfidence: 74,
    };
  }

  /*
   * Round:
   * Facial length is close to facial width,
   * without a strongly broad jaw.
   */

  if (lengthRatio <= 1.32) {
    return {
      shape: "round",
      baseConfidence: 72,
    };
  }

  /*
   * Oval:
   * Balanced proportions that do not meet
   * the stronger conditions above.
   */

  return {
    shape: "oval",
    baseConfidence: 70,
  };
}

/*
 * Salon-friendly recommendations.
 */

function recommendationsFor(
  shape:
    FaceGeometryResult["estimatedShape"]
): string[] {
  const recommendations: Record<
    FaceGeometryResult["estimatedShape"],
    string[]
  > = {
    oval: [
      "Soft layers and balanced makeup placement usually complement these proportions.",
    ],

    round: [
      "Vertical volume and softly angled contour placement can create visual length.",
    ],

    square: [
      "Soft layers, rounded styling and diffused contour can balance angular proportions.",
    ],

    heart: [
      "Chin-length volume and softly balanced cheek colour can complement a wider forehead.",
    ],

    oblong: [
      "Side volume, curtain fringe and horizontal blush placement can add visual balance.",
    ],
  };

  return recommendations[shape];
}

/*
 * Calculate a distance using actual image
 * dimensions instead of comparing normalized
 * x and y coordinates directly.
 */

function pixelDistance(
  first: Landmark,
  second: Landmark,
  width: number,
  height: number
): number {
  const differenceX =
    (
      second.x -
      first.x
    ) *
    width;

  const differenceY =
    (
      second.y -
      first.y
    ) *
    height;

  return Math.hypot(
    differenceX,
    differenceY
  );
}

/*
 * Keep ratios readable in the interface.
 */

function roundRatio(
  value: number
): number {
  return (
    Math.round(
      value * 1000
    ) / 1000
  );
}
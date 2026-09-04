from math import atan2, degrees, hypot

from app.schemas.analysis import FaceGeometry


Landmark = dict[str, float]


def analyze_face_geometry(landmarks: list[Landmark]) -> tuple[FaceGeometry | None, list[str]]:
    required_index = 454

    if len(landmarks) <= required_index:
        return None, ["Facial proportions were unavailable because landmark data was incomplete."]

    try:
        face_length = _distance(landmarks[10], landmarks[152])
        forehead_width = _distance(landmarks[127], landmarks[356])
        cheekbone_width = _distance(landmarks[234], landmarks[454])
        jaw_width = _distance(landmarks[172], landmarks[397])
        left_nose_distance = _distance(landmarks[1], landmarks[234])
        right_nose_distance = _distance(landmarks[1], landmarks[454])
        eye_roll = abs(
            degrees(
                atan2(
                    landmarks[263]["y"] - landmarks[33]["y"],
                    landmarks[263]["x"] - landmarks[33]["x"],
                )
            )
        )
    except (KeyError, TypeError, ValueError):
        return None, ["Facial proportions were unavailable because landmark data was invalid."]

    if min(face_length, forehead_width, cheekbone_width, jaw_width) <= 0:
        return None, ["Facial proportions could not be calculated from this pose."]

    length_ratio = face_length / cheekbone_width
    forehead_ratio = forehead_width / cheekbone_width
    jaw_ratio = jaw_width / cheekbone_width
    side_total = left_nose_distance + right_nose_distance
    symmetry = 100 if side_total == 0 else round(100 * (1 - abs(left_nose_distance - right_nose_distance) / side_total))
    pose_quality = "good" if eye_roll <= 7 and symmetry >= 82 else "adjust_pose"
    shape, confidence = _classify_shape(length_ratio, forehead_ratio, jaw_ratio, pose_quality)

    observations = [f"Estimated face shape: {shape} ({confidence}% geometric confidence)."]

    if pose_quality == "adjust_pose":
        observations.append("For more reliable proportions, face the camera directly and keep your head level.")

    return (
        FaceGeometry(
            estimated_shape=shape,
            confidence=confidence,
            face_length_to_width=round(length_ratio, 3),
            forehead_to_cheekbone=round(forehead_ratio, 3),
            jaw_to_cheekbone=round(jaw_ratio, 3),
            symmetry_balance=max(0, min(100, symmetry)),
            pose_quality=pose_quality,
        ),
        observations,
    )


def _distance(first: Landmark, second: Landmark) -> float:
    return hypot(second["x"] - first["x"], second["y"] - first["y"])


def _classify_shape(
    length_ratio: float,
    forehead_ratio: float,
    jaw_ratio: float,
    pose_quality: str,
) -> tuple[str, int]:
    if pose_quality != "good":
        confidence_penalty = 15
    else:
        confidence_penalty = 0

    if length_ratio >= 1.55:
        return "oblong", 80 - confidence_penalty
    if forehead_ratio >= jaw_ratio * 1.1:
        return "heart", 76 - confidence_penalty
    if jaw_ratio >= 0.9 and length_ratio <= 1.38:
        return "square", 74 - confidence_penalty
    if length_ratio <= 1.32:
        return "round", 72 - confidence_penalty
    return "oval", 70 - confidence_penalty

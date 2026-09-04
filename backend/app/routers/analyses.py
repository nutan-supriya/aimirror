from datetime import UTC, datetime
from io import BytesIO
from uuid import uuid4

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from PIL import Image, ImageFilter, ImageStat, UnidentifiedImageError

from app.schemas.analysis import AnalysisResponse, ImageMetrics


router = APIRouter(prefix="/analyses", tags=["analyses"])

MAX_IMAGE_BYTES = 10 * 1024 * 1024
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
MIN_DIMENSION = 480


@router.post("", response_model=AnalysisResponse, status_code=status.HTTP_201_CREATED)
async def create_analysis(image: UploadFile = File(...)) -> AnalysisResponse:
    if image.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Upload a JPEG, PNG, or WebP image.",
        )

    image_bytes = await image.read(MAX_IMAGE_BYTES + 1)

    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="The image must be 10 MB or smaller.",
        )

    try:
        source = Image.open(BytesIO(image_bytes))
        source.verify()
        source = Image.open(BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The uploaded file is not a valid image.",
        ) from None

    width, height = source.size

    if min(width, height) < MIN_DIMENSION:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"The shortest image side must be at least {MIN_DIMENSION}px.",
        )

    metrics, observations = _technical_quality(source)

    return AnalysisResponse(
        analysis_id=str(uuid4()),
        status="quality_passed" if metrics.acceptable else "retake_recommended",
        created_at=datetime.now(UTC),
        image=metrics,
        observations=observations,
        disclaimer=(
            "These are technical capture-quality observations, not medical or "
            "dermatological findings. No diagnostic skin model has been applied."
        ),
    )


def _technical_quality(image: Image.Image) -> tuple[ImageMetrics, list[str]]:
    sample = image.copy()
    sample.thumbnail((512, 512))
    grayscale = sample.convert("L")
    brightness_raw = ImageStat.Stat(grayscale).mean[0]
    sharpness_raw = ImageStat.Stat(grayscale.filter(ImageFilter.FIND_EDGES)).var[0]
    brightness = round(brightness_raw / 2.55)
    sharpness = min(100, round(sharpness_raw / 8))
    observations: list[str] = []

    if brightness < 25:
        observations.append("The photo is too dark for reliable analysis.")
    elif brightness > 88:
        observations.append("The photo is overexposed for reliable analysis.")

    if sharpness < 12:
        observations.append("The photo may be blurred or lacking facial detail.")

    acceptable = not observations

    if acceptable:
        observations.append("The photograph passed preliminary technical quality checks.")

    return (
        ImageMetrics(
            width=image.width,
            height=image.height,
            brightness=brightness,
            sharpness=sharpness,
            acceptable=acceptable,
        ),
        observations,
    )

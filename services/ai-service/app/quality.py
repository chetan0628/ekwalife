from io import BytesIO
import numpy as np
from PIL import Image


def check_image_quality(raw_bytes: bytes) -> dict:
    """
    Checks basic image usability without ML:
    - Minimum dimensions (>= 100x100)
    - Brightness (mean luma between 30 and 235)
    - Sharpness via variance of a 3x3 Laplacian filter (>= 25.0)
    """
    reasons: list[str] = []

    try:
        img = Image.open(BytesIO(raw_bytes)).convert("L")
    except Exception:
        return {"usable": False, "reasons": ["invalid_image"]}

    width, height = img.size
    if width < 100 or height < 100:
        reasons.append("resolution_too_small")

    arr = np.asarray(img, dtype=np.float32)
    mean_brightness = float(np.mean(arr))
    if mean_brightness < 30.0:
        reasons.append("too_dark")
    elif mean_brightness > 235.0:
        reasons.append("overexposed")

    if width >= 3 and height >= 3:
        center = arr[1:-1, 1:-1]
        laplacian = (
            arr[:-2, 1:-1]
            + arr[2:, 1:-1]
            + arr[1:-1, :-2]
            + arr[1:-1, 2:]
            - 4.0 * center
        )
        variance = float(np.var(laplacian))
        if variance < 25.0:
            reasons.append("too_blurry")

    return {"usable": len(reasons) == 0, "reasons": reasons}

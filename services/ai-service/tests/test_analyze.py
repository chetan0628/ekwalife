from io import BytesIO
import numpy as np
from fastapi.testclient import TestClient
from PIL import Image
from app.main import app

client = TestClient(app)


def _make_png(arr: np.ndarray) -> bytes:
    buf = BytesIO()
    Image.fromarray(arr.astype(np.uint8), mode="L").save(buf, format="PNG")
    return buf.getvalue()


def test_health() -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["advisory_only"] is True


def test_analyze_usable_image_returns_none_species_with_honest_note() -> None:
    # Checkerboard pattern (sharp edges + mid-range brightness)
    grid = np.indices((128, 128)).sum(axis=0) % 2 * 180 + 35
    res = client.post(
        "/v1/analyze",
        files={"file": ("test.png", _make_png(grid), "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["image_quality"]["usable"] is True
    assert body["species_guess"] is None
    assert body["model_version"] == "none"
    assert "No ML model loaded" in body["notes"]


def test_analyze_rejects_tiny_dark_blurry_image_as_unusable() -> None:
    dark_tiny = np.full((32, 32), 5, dtype=np.uint8)
    res = client.post(
        "/v1/analyze",
        files={"file": ("tiny.png", _make_png(dark_tiny), "image/png")},
    )
    assert res.status_code == 200
    quality = res.json()["image_quality"]
    assert quality["usable"] is False
    assert "resolution_too_small" in quality["reasons"]
    assert "too_dark" in quality["reasons"]

import os
from fastapi import FastAPI, File, UploadFile
from app.classifier import get_classifier
from app.quality import check_image_quality

app = FastAPI(title="Ekwalife Advisory AI Service", version="0.1.0")
classifier = get_classifier(os.getenv("AI_MODEL_BACKEND"))


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "ekwalife-ai-service", "advisory_only": True}


@app.post("/v1/analyze")
async def analyze(file: UploadFile = File(...)) -> dict:
    raw_bytes = await file.read()
    quality = check_image_quality(raw_bytes)
    prediction = classifier.classify(raw_bytes)

    return {
        "image_quality": quality,
        "species_guess": prediction["species_guess"],
        "category_guess": prediction["category_guess"],
        "model_version": prediction["model_version"],
        "notes": prediction["notes"],
    }

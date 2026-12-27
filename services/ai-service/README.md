# Ekwalife Advisory AI Service (`services/ai-service`)

Separate Python + FastAPI process for **advisory-only** image quality checks and optional species hints.
Low confidence, unusable image quality, or service downtime **never** block a citizen's emergency report or dispatch.

## Files
- `requirements.txt` — Python dependencies (`fastapi`, `uvicorn`, `pillow`, `numpy`, `pytest`, `httpx`).
- `Dockerfile` — Container definition for running the FastAPI server on port `8000`.
- `app/quality.py` — Non-ML image quality checks (resolution, brightness, Laplacian blur variance).
- `app/classifier.py` — Pluggable `SpeciesClassifier` interface with safe `NoModelClassifier` default.
- `app/main.py` — FastAPI endpoints (`GET /health`, `POST /v1/analyze`).
- `tests/test_analyze.py` — Pytest suite verifying health, quality checks, and honest `null` species output.

## Run Locally (PowerShell)
```powershell
cd "C:\Projects\ekwalife\services\ai-service"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest
uvicorn app.main:app --port 8000
```

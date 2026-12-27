from abc import ABC, abstractmethod
from typing import Optional


class SpeciesClassifier(ABC):
    """Pluggable interface for advisory species classification."""

    @abstractmethod
    def classify(self, raw_bytes: bytes) -> dict:
        raise NotImplementedError


class NoModelClassifier(SpeciesClassifier):
    """Default safe backend when no ML model weights are loaded."""

    def classify(self, raw_bytes: bytes) -> dict:  # noqa: ARG002
        return {
            "species_guess": None,
            "category_guess": None,
            "model_version": "none",
            "notes": "No ML model loaded; advisory image quality check only.",
        }


class OptionalTorchvisionClassifier(SpeciesClassifier):
    """
    Documented optional backend (e.g., MobileNetV3 / EfficientNet) for future local/GPU use.
    Not enabled by default so no model weights are downloaded automatically.
    To enable later: install torch + torchvision and load weights explicitly.
    """

    def __init__(self, model_version: str = "torchvision-unloaded") -> None:
        self.model_version = model_version

    def classify(self, raw_bytes: bytes) -> dict:  # noqa: ARG002
        return {
            "species_guess": None,
            "category_guess": None,
            "model_version": self.model_version,
            "notes": "Optional torchvision backend is a stub; configure local weights to enable.",
        }


def get_classifier(backend: Optional[str] = None) -> SpeciesClassifier:
    if backend == "torchvision":
        return OptionalTorchvisionClassifier()
    return NoModelClassifier()

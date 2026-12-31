import logging
import re
from threading import Lock
import numpy as np
from django.conf import settings
from sklearn.feature_extraction.text import HashingVectorizer

logger = logging.getLogger("apps.ai_matching.embeddings")

_MODEL_LOCK = Lock()
_EMBEDDER = None
_EMBEDDER_NAME = None


def sanitize_text_for_matching(
    text: str,
    candidate_name: str = "",
    candidate_email: str = "",
    candidate_phone: str = "",
) -> str:
    """
    Remove personal identifiers and protected-attribute cues before embedding
    so AI matching evaluates only job-relevant skills, experience, and qualifications.
    """
    cleaned = text or ""
    if candidate_email:
        cleaned = cleaned.replace(candidate_email, " ")
    if candidate_phone:
        cleaned = cleaned.replace(candidate_phone, " ")
    if candidate_name:
        for part in candidate_name.split():
            if len(part) >= 2:
                cleaned = re.sub(rf"\b{re.escape(part)}\b", " ", cleaned, flags=re.IGNORECASE)

    # Strip emails, phones, and URLs
    cleaned = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", " ", cleaned)
    cleaned = re.sub(r"\+?\d[\d\s().-]{6,}\d", " ", cleaned)
    cleaned = re.sub(r"https?://\S+", " ", cleaned)

    # Strip explicit demographic/protected attribute tokens
    protected_pattern = (
        r"\b(male|female|man|woman|he/him|she/her|they/them|married|single|"
        r"date of birth|dob|age\s*:\s*\d+|religion|caste|nationality|race|ethnicity)\b"
    )
    cleaned = re.sub(protected_pattern, " ", cleaned, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", cleaned).strip()


def _get_embedder():
    global _EMBEDDER, _EMBEDDER_NAME
    if _EMBEDDER is not None:
        return _EMBEDDER, _EMBEDDER_NAME

    with _MODEL_LOCK:
        if _EMBEDDER is not None:
            return _EMBEDDER, _EMBEDDER_NAME
        model_name = settings.AI_EMBEDDING_MODEL
        try:
            from sentence_transformers import SentenceTransformer

            try:
                _EMBEDDER = SentenceTransformer(
                    model_name,
                    cache_folder=str(settings.AI_MODEL_CACHE_DIR),
                    local_files_only=True,
                )
            except Exception:
                _EMBEDDER = SentenceTransformer(
                    model_name,
                    cache_folder=str(settings.AI_MODEL_CACHE_DIR),
                )
            _EMBEDDER_NAME = model_name
            logger.info("Loaded SentenceTransformer model: %s", model_name)
        except Exception as exc:
            logger.warning(
                "SentenceTransformer unavailable (%s); using sklearn HashingVectorizer fallback.",
                exc,
            )
            _EMBEDDER = HashingVectorizer(
                n_features=384,
                ngram_range=(1, 2),
                alternate_sign=False,
                norm="l2",
            )
            _EMBEDDER_NAME = "sklearn-hashing-384-fallback"
    return _EMBEDDER, _EMBEDDER_NAME


def compute_embedding(text: str) -> tuple[list[float], str]:
    """Compute a normalized dense embedding vector for text."""
    clean = (text or "").strip()
    if not clean:
        return [0.0] * 384, "empty"

    embedder, model_label = _get_embedder()
    if hasattr(embedder, "encode"):
        vec = embedder.encode(clean, normalize_embeddings=True)
        return [float(x) for x in vec.tolist()], model_label

    # sklearn HashingVectorizer fallback
    sparse_vec = embedder.transform([clean]).toarray()[0]
    norm = float(np.linalg.norm(sparse_vec))
    if norm > 0:
        sparse_vec = sparse_vec / norm
    return [float(x) for x in sparse_vec.tolist()], model_label


def cosine_similarity(vec_a: list[float] | None, vec_b: list[float] | None) -> float:
    """Compute cosine similarity clamped to [0.0, 1.0]."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    a = np.asarray(vec_a, dtype=np.float32)
    b = np.asarray(vec_b, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0.0:
        return 0.0
    sim = float(np.dot(a, b) / denom)
    return max(0.0, min(1.0, sim))

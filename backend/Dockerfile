FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# System dependencies for PostgreSQL client, PyMuPDF, Tesseract OCR, pdf2image
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    tesseract-ocr \
    poppler-utils \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements/ /app/requirements/

RUN pip install --upgrade pip && \
    pip install torch==2.5.1+cpu --index-url https://download.pytorch.org/whl/cpu && \
    pip install -c /app/requirements/constraints.txt -r /app/requirements/prod.txt && \
    python -m spacy download en_core_web_sm

COPY . /app/

RUN mkdir -p /app/private_media /app/model_cache /app/staticfiles

EXPOSE 8000

CMD ["sh", "-c", "python manage.py collectstatic --noinput && daphne -b 0.0.0.0 -p ${PORT:-8000} config.asgi:application"]

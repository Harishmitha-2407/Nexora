# Production Deployment Guide

## 1. Environment Variables
Create a `.env` file from `.env.example` and configure:
- `DJANGO_SETTINGS_MODULE=config.settings.prod`
- `SECRET_KEY` (strong 50+ char random key)
- `DEBUG=False`
- `ALLOWED_HOSTS` & `CORS_ALLOWED_ORIGINS` (your production domains)
- `DATABASE_URL` (managed PostgreSQL 16 TLS connection)
- `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`
- `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` (real SMTP / SendGrid / SES credentials)

## 2. Backend Command
```bash
python manage.py collectstatic --noinput
python manage.py migrate --noinput
gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 4
```

## 3. Workers & Beat
```bash
celery -A config worker -l INFO --concurrency=4
celery -A config beat -l INFO --scheduler django_celery_beat.schedulers:DatabaseScheduler
```

## 4. Frontend Build
```bash
cd frontend
npm ci
npm run build
# Serve frontend/dist behind Nginx / CDN with SPA fallback to index.html
```

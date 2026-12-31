import os
import sys
from .base import *  # noqa: F401, F403

DEBUG = True
CORS_ALLOWED_ORIGINS = list(
    {
        *CORS_ALLOWED_ORIGINS,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    }
)
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

if os.environ.get("USE_POSTGRES_FOR_TESTS", "1") == "1":
    DATABASES = {
        "default": env.db(
            "DATABASE_URL",
            default=f"postgresql://{env('POSTGRES_USER', default='ats_user')}:{env('POSTGRES_PASSWORD', default='ats_secure_password_change_me')}@{env('POSTGRES_HOST', default='localhost')}:{env('POSTGRES_PORT', default='5432')}/{env('POSTGRES_DB', default='smart_ats_db')}",
        )
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": os.environ.get("TEST_SQLITE_PATH", ":memory:"),
            "OPTIONS": {
                "timeout": 30,
                "transaction_mode": "IMMEDIATE",
            },
        }
    }

    from django.db.backends.signals import connection_created

    def _configure_sqlite(sender, connection, **kwargs):
        if connection.vendor == "sqlite":
            with connection.cursor() as cursor:
                cursor.execute("PRAGMA journal_mode=WAL;")
                cursor.execute("PRAGMA synchronous=NORMAL;")
                cursor.execute("PRAGMA busy_timeout=30000;")

    connection_created.connect(_configure_sqlite)

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "smart-ats-test-cache",
    }
}

REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_THROTTLE_CLASSES": (),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "1000/min",
        "user": "1000/min",
        "login": "1000/min",
        "register": "1000/min",
        "password_reset": "1000/min",
    },
}

if "pytest" in sys.modules:
    LLM_PROVIDER = "none"
    LLM_API_KEY = ""
    LLM_MODEL = ""

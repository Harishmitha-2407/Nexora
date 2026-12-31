from django.conf import settings
from django.db import connections
from django.db.utils import OperationalError
import redis
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthCheckView(APIView):
    """Health check endpoint verifying PostgreSQL and Redis connectivity."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        db_ok = False
        redis_ok = False
        try:
            with connections["default"].cursor() as cursor:
                cursor.execute("SELECT 1;")
                db_ok = True
        except OperationalError:
            db_ok = False

        try:
            client = redis.from_url(settings.REDIS_URL, socket_connect_timeout=1)
            redis_ok = bool(client.ping())
        except Exception:
            redis_ok = False

        overall_ok = db_ok
        status_code = 200 if overall_ok else 503
        return Response(
            {
                "status": "healthy" if overall_ok else "unhealthy",
                "database": "connected" if db_ok else "disconnected",
                "redis": "connected" if redis_ok else "unavailable",
            },
            status=status_code,
        )

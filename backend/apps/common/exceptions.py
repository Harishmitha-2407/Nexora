import logging
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import exception_handler

from apps.common.middleware import get_current_correlation_id

logger = logging.getLogger("apps.exceptions")


class BusinessLogicError(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "A business rule prevented this operation."
    default_code = "business_logic_error"


class InvalidStateTransitionError(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Invalid state transition requested."
    default_code = "invalid_state_transition"


class ConflictError(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "The request conflicts with an existing resource."
    default_code = "conflict"


def custom_exception_handler(exc, context):
    """Return consistent, safe JSON error envelopes with correlation IDs."""
    correlation_id = get_current_correlation_id()

    if isinstance(exc, DjangoValidationError):
        detail = exc.message_dict if hasattr(exc, "message_dict") else exc.messages
        return Response(
            {
                "error": {
                    "code": "validation_error",
                    "message": "Validation failed.",
                    "details": detail,
                    "correlation_id": correlation_id,
                }
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    if isinstance(exc, IntegrityError):
        logger.warning("Database integrity error correlation_id=%s err=%s", correlation_id, str(exc))
        return Response(
            {
                "error": {
                    "code": "integrity_error",
                    "message": "The operation conflicts with existing data constraints.",
                    "details": None,
                    "correlation_id": correlation_id,
                }
            },
            status=status.HTTP_409_CONFLICT,
        )

    response = exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled server exception correlation_id=%s", correlation_id)
        return Response(
            {
                "error": {
                    "code": "internal_server_error",
                    "message": "An unexpected internal error occurred.",
                    "details": None,
                    "correlation_id": correlation_id,
                }
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    raw_data = response.data
    message = "Request failed."
    if isinstance(raw_data, dict):
        if "detail" in raw_data:
            message = str(raw_data["detail"])
        elif raw_data:
            first_key = next(iter(raw_data))
            first_val = raw_data[first_key]
            if isinstance(first_val, list) and first_val:
                message = f"{first_key}: {first_val[0]}"
            else:
                message = f"{first_key}: {first_val}"
    elif isinstance(raw_data, list) and raw_data:
        message = str(raw_data[0])

    code = getattr(exc, "default_code", "api_error")
    response.data = {
        "error": {
            "code": str(code),
            "message": message,
            "details": raw_data,
            "correlation_id": correlation_id,
        }
    }
    return response

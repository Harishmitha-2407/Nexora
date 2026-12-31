import django_filters
from rest_framework import viewsets
from apps.accounts.permissions import IsCompanyAdminOrSuperAdmin, get_user_company_id
from apps.audit.models import AuditLog
from apps.audit.serializers import AuditLogSerializer


class AuditLogFilter(django_filters.FilterSet):
    module = django_filters.CharFilter(lookup_expr="iexact")
    action = django_filters.CharFilter(lookup_expr="icontains")
    record_id = django_filters.CharFilter(lookup_expr="exact")
    date_from = django_filters.DateTimeFilter(field_name="created_at", lookup_expr="gte")
    date_to = django_filters.DateTimeFilter(field_name="created_at", lookup_expr="lte")

    class Meta:
        model = AuditLog
        fields = ["module", "action", "record_id", "user", "date_from", "date_to"]


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AuditLogSerializer
    permission_classes = [IsCompanyAdminOrSuperAdmin]
    filterset_class = AuditLogFilter
    search_fields = ["action", "module", "user_email", "record_id", "correlation_id"]
    ordering_fields = ["created_at", "module", "action"]

    def get_queryset(self):
        user = self.request.user
        if user.is_super_admin():
            return AuditLog.objects.all()
        company_id = get_user_company_id(user)
        if not company_id:
            return AuditLog.objects.none()
        return AuditLog.objects.filter(company_id=company_id)

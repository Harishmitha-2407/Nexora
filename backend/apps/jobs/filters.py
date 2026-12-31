import django_filters
from django.db.models import Q
from apps.jobs.models import Job


class JobFilter(django_filters.FilterSet):
    status = django_filters.CharFilter(lookup_expr="iexact")
    employment_type = django_filters.CharFilter(lookup_expr="iexact")
    work_mode = django_filters.CharFilter(lookup_expr="iexact")
    department = django_filters.UUIDFilter(field_name="department_id")
    recruiter = django_filters.UUIDFilter(field_name="recruiter_id")
    location = django_filters.CharFilter(lookup_expr="icontains")
    category = django_filters.CharFilter(lookup_expr="icontains")
    industry = django_filters.CharFilter(lookup_expr="icontains")
    experience_level = django_filters.CharFilter(lookup_expr="iexact")
    company_slug = django_filters.CharFilter(field_name="company__slug", lookup_expr="iexact")
    skill = django_filters.CharFilter(method="filter_by_skill")
    min_exp = django_filters.NumberFilter(field_name="min_experience", lookup_expr="gte")
    max_exp = django_filters.NumberFilter(field_name="max_experience", lookup_expr="lte")
    salary_min = django_filters.NumberFilter(field_name="salary_max", lookup_expr="gte")
    posted_within_days = django_filters.NumberFilter(method="filter_posted_days")

    class Meta:
        model = Job
        fields = [
            "status",
            "employment_type",
            "work_mode",
            "experience_level",
            "category",
            "industry",
            "department",
            "recruiter",
            "location",
        ]

    def filter_by_skill(self, queryset, name, value):
        return queryset.filter(
            Q(skills__canonical_name__icontains=value) | Q(skills__name__icontains=value)
        ).distinct()

    def filter_posted_days(self, queryset, name, value):
        from datetime import timedelta
        from django.utils import timezone

        cutoff = timezone.now() - timedelta(days=int(value))
        return queryset.filter(published_at__gte=cutoff)

import django_filters
from django.db.models import Q
from apps.candidates.models import CandidateProfile


class CandidateFilter(django_filters.FilterSet):
    skill = django_filters.CharFilter(method="filter_skill")
    location = django_filters.CharFilter(lookup_expr="icontains")
    min_exp = django_filters.NumberFilter(field_name="total_experience_years", lookup_expr="gte")
    max_exp = django_filters.NumberFilter(field_name="total_experience_years", lookup_expr="lte")
    education = django_filters.CharFilter(method="filter_education")
    application_status = django_filters.CharFilter(method="filter_application_status")

    class Meta:
        model = CandidateProfile
        fields = ["location", "preferred_employment_type"]

    def filter_skill(self, queryset, name, value):
        from apps.ai_matching.engine.taxonomy import normalize_skill_name

        skills = [s.strip() for s in value.split(",") if s.strip()]
        for sk in skills:
            norm = normalize_skill_name(sk)
            q = Q(skills__canonical_name__icontains=sk) | Q(skills__name__icontains=sk)
            if norm:
                q |= Q(skills__canonical_name__iexact=norm)
            queryset = queryset.filter(q)
        return queryset.distinct()

    def filter_education(self, queryset, name, value):
        return queryset.filter(
            Q(education_entries__degree__icontains=value)
            | Q(education_entries__field_of_study__icontains=value)
            | Q(education_entries__institution__icontains=value)
        ).distinct()

    def filter_application_status(self, queryset, name, value):
        return queryset.filter(applications__status__iexact=value).distinct()

from rest_framework import serializers
from apps.offers.models import Offer


class OfferSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="application.candidate.full_name", read_only=True)
    candidate_email = serializers.EmailField(source="application.candidate.email", read_only=True)
    job_title = serializers.CharField(source="application.job.title", read_only=True)
    company_name = serializers.CharField(source="application.job.company.name", read_only=True)
    approved_by_name = serializers.CharField(
        source="approved_by.full_name", read_only=True, default=""
    )
    has_document = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = [
            "id",
            "application",
            "candidate_name",
            "candidate_email",
            "job_title",
            "company_name",
            "created_by",
            "approved_by",
            "approved_by_name",
            "salary_amount",
            "currency",
            "employment_type",
            "joining_date",
            "expiry_date",
            "terms_and_conditions",
            "status",
            "joining_status",
            "has_document",
            "approved_at",
            "sent_at",
            "responded_at",
            "candidate_response_note",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_by",
            "approved_by",
            "status",
            "approved_at",
            "sent_at",
            "responded_at",
            "candidate_response_note",
            "created_at",
            "updated_at",
        ]

    def get_has_document(self, obj) -> bool:
        return bool(obj.offer_pdf_path)

    def validate(self, attrs):
        joining_date = attrs.get("joining_date", getattr(self.instance, "joining_date", None))
        expiry_date = attrs.get("expiry_date", getattr(self.instance, "expiry_date", None))
        if joining_date and expiry_date and expiry_date > joining_date:
            raise serializers.ValidationError(
                {"expiry_date": "Offer expiry date should not be after joining date."}
            )
        return attrs

from rest_framework import serializers
from apps.resumes.models import Resume, ResumeParseResult, ResumeProcessingLog, ResumeStudioDocument


class ResumeProcessingLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResumeProcessingLog
        fields = ["id", "stage", "status", "message", "duration_ms", "created_at"]


class ResumeParseResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResumeParseResult
        fields = [
            "id",
            "raw_text",
            "extracted_name",
            "extracted_email",
            "extracted_phone",
            "extracted_skills",
            "extracted_education",
            "extracted_experience",
            "extracted_companies",
            "extracted_job_titles",
            "extracted_certifications",
            "extracted_projects",
            "inferred_experience_years",
            "extracted_links",
            "parser_engine",
            "ocr_used",
            "is_manually_verified",
            "updated_at",
        ]
        read_only_fields = ["id", "raw_text", "parser_engine", "ocr_used", "updated_at"]


class ResumeSerializer(serializers.ModelSerializer):
    parse_result = ResumeParseResultSerializer(read_only=True)
    processing_logs = ResumeProcessingLogSerializer(many=True, read_only=True)

    class Meta:
        model = Resume
        fields = [
            "id",
            "candidate",
            "version_number",
            "original_filename",
            "file_extension",
            "file_size_bytes",
            "file_sha256",
            "is_primary",
            "parsing_status",
            "parsing_error",
            "parse_result",
            "processing_logs",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class ResumeStudioDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResumeStudioDocument
        fields = [
            "id",
            "title",
            "template_name",
            "target_role",
            "content_json",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

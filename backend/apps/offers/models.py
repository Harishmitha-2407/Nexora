from django.conf import settings
from django.db import models
from apps.applications.models import Application
from apps.common.models import SoftDeleteModel
from apps.jobs.models import Job


class Offer(SoftDeleteModel):
    class StatusChoices(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PENDING_APPROVAL = "PENDING_APPROVAL", "Pending Approval"
        APPROVED = "APPROVED", "Approved"
        SENT = "SENT", "Sent"
        ACCEPTED = "ACCEPTED", "Accepted"
        REJECTED = "REJECTED", "Rejected"
        EXPIRED = "EXPIRED", "Expired"
        WITHDRAWN = "WITHDRAWN", "Withdrawn"

    class JoiningStatusChoices(models.TextChoices):
        PENDING = "PENDING", "Pending Joining"
        JOINED = "JOINED", "Joined"
        NO_SHOW = "NO_SHOW", "No Show"

    application = models.OneToOneField(
        Application, on_delete=models.CASCADE, related_name="offer"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="created_offers"
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approved_offers",
    )
    salary_amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=10, default="USD")
    employment_type = models.CharField(
        max_length=20, choices=Job.EmploymentTypeChoices.choices, default=Job.EmploymentTypeChoices.FULL_TIME
    )
    joining_date = models.DateField()
    expiry_date = models.DateField()
    terms_and_conditions = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=24, choices=StatusChoices.choices, default=StatusChoices.DRAFT, db_index=True
    )
    joining_status = models.CharField(
        max_length=20, choices=JoiningStatusChoices.choices, default=JoiningStatusChoices.PENDING
    )
    offer_pdf_path = models.CharField(max_length=512, blank=True, default="")
    approved_at = models.DateTimeField(null=True, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    responded_at = models.DateTimeField(null=True, blank=True)
    candidate_response_note = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Offer({self.application.candidate.full_name} - {self.application.job.title} - {self.status})"

from django.conf import settings
from django.db import models
from apps.candidates.models import CandidateSkill
from apps.common.models import TimeStampedModel
from apps.companies.models import Company


class Connection(TimeStampedModel):
    class StatusChoices(models.TextChoices):
        PENDING = "PENDING", "Pending"
        ACCEPTED = "ACCEPTED", "Accepted"
        REJECTED = "REJECTED", "Rejected"

    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sent_connections"
    )
    receiver = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="received_connections"
    )
    status = models.CharField(
        max_length=16, choices=StatusChoices.choices, default=StatusChoices.PENDING, db_index=True
    )
    message = models.CharField(max_length=300, blank=True, default="")

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["requester", "receiver"], name="uniq_connection_pair")
        ]


class Follow(TimeStampedModel):
    follower = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="following_links"
    )
    following_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="user_followers",
    )
    following_company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="company_followers",
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["follower", "following_user"],
                condition=models.Q(following_user__isnull=False),
                name="uniq_follow_user",
            ),
            models.UniqueConstraint(
                fields=["follower", "following_company"],
                condition=models.Q(following_company__isnull=False),
                name="uniq_follow_company",
            ),
        ]


class SkillEndorsement(TimeStampedModel):
    endorser = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="given_endorsements"
    )
    skill = models.ForeignKey(
        CandidateSkill, on_delete=models.CASCADE, related_name="endorsements"
    )
    note = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["endorser", "skill"], name="uniq_skill_endorsement")
        ]


class UserBlock(TimeStampedModel):
    blocker = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="blocked_users"
    )
    blocked = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="blocked_by_users"
    )
    reason = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["blocker", "blocked"], name="uniq_user_block")
        ]
